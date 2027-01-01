-- One roster for Gradebook and Student Portal. Additive only, no seed data.
begin;
set local lock_timeout = '4s';
create schema if not exists portal_rosters;
revoke all on schema portal_rosters from public, anon, authenticated;
grant usage on schema portal_rosters to authenticated;

-- Keep names private while a teacher waits for an administrator to identify a student.
create table if not exists portal_rosters.requests (
  id uuid primary key default gen_random_uuid(),
  course uuid not null references public.gradebook_courses(id) on delete cascade,
  requester uuid not null references public.portal_users(id) on delete cascade,
  label text not null check(length(label) between 2 and 120),
  created_at timestamptz not null default now()
);
create unique index if not exists one_open_roster_request
  on portal_rosters.requests(course,requester,lower(label));
alter table portal_rosters.requests enable row level security;
revoke all on portal_rosters.requests from public, anon, authenticated;

-- The helper is private even to signed-in users. Only manage() can call it.
create or replace function portal_rosters.overview(actor uuid, is_admin boolean)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare limits jsonb := '{}';
begin
  -- Classes can use the same API before or after individual pacing is enabled.
  if to_regclass('zion_study.individual_releases') is not null then
    select coalesce(jsonb_object_agg(i.enrollment::text,i.through_part),'{}') into limits
    from zion_study.individual_releases i where public.gradebook_can_manage(i.course);
  end if;
  return jsonb_build_object(
    'admin',is_admin,'actor',actor,
    'teachers',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.display_name)
      order by p.display_name,p.id) from public.portal_users p
      where p.active and p.role in ('teacher','admin') and (is_admin or p.id=actor)),'[]'),
    'students',coalesce((select jsonb_agg(jsonb_build_object(
      'id',s.id,'name',concat_ws(' ',coalesce(nullif(s.preferred_name,''),s.first_name),s.last_name),
      'grade',s.grade_level,'login',case when l.account is null then 'none' when not l.enabled then 'paused'
        when a.email_confirmed_at is not null and lower(a.email)=l.approved_email then 'active' else 'pending' end)
      order by s.last_name,s.first_name,s.id) from public.students s
      left join zion_study.logins l on l.student=s.id left join auth.users a on a.id=l.account
      where is_admin or public.communication_staff_can_access(s.id)),'[]'),
    'courses',coalesce((select jsonb_agg(jsonb_build_object(
      'id',c.id,'name',c.name,'term',c.term,'teacher',c.teacher_id,'teacherName',t.display_name,
      'linked',r.course is not null,'through',coalesce(r.through_part,0),
      'closed',not t.active or t.role not in ('teacher','admin') or
        exists(select from public.gradebook_final_courses f where f.course_id=c.id),
      'roster',coalesce((select jsonb_agg(jsonb_build_object('student',e.student_id,
        'through',case when r.through_part>0 then coalesce((limits->>e.id::text)::int,r.through_part) else 0 end)
        order by e.student_id) from public.gradebook_enrollments e where e.course_id=c.id),'[]'))
      order by c.term desc,c.name,c.id) from public.gradebook_courses c
      join public.portal_users t on t.id=c.teacher_id
      left join zion_study.releases r on r.course=c.id where public.gradebook_can_manage(c.id)),'[]'),
    'requests',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'course',q.course,'label',q.label,
      'requester',q.requester,'by',p.display_name,'current',p.active and p.id=c.teacher_id)
      order by q.created_at) from portal_rosters.requests q join public.gradebook_courses c on c.id=q.course
      join public.portal_users p on p.id=q.requester where is_admin or (q.requester=actor and c.teacher_id=actor)),'[]')
  );
end $$;
revoke all on function portal_rosters.overview(uuid,boolean) from public,anon,authenticated;

create or replace function portal_rosters.manage(op text,args jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  session_info jsonb := public.zion_study('session','{}');
  is_admin boolean := coalesce((session_info->>'admin')::boolean,false);
  owner_id uuid; cid uuid; sid uuid; made uuid;
  ids uuid[]; pupils uuid[]; class_name text; term_name text; open_through int;
  new_class jsonb := args->'create';
  wanted text; req portal_rosters.requests%rowtype;
  added int := 0; queued int := 0; n int; year_level text;
begin
  if actor is null or (session_info->>'staff')::boolean is not true then
    raise exception 'Sign in as an active teacher or administrator.' using errcode='42501';
  end if;
  if op='count' then
    return (select to_jsonb(count(*)) from portal_rosters.requests q
      join public.gradebook_courses c on c.id=q.course
      where is_admin or (q.requester=actor and c.teacher_id=actor));
  end if;
  if op='list' then return portal_rosters.overview(actor,is_admin); end if;
  if op='dismiss' then
    delete from portal_rosters.requests where id=(args->>'request')::uuid and (is_admin or requester=actor);
    if not found then raise exception 'Request unavailable. Refresh the list.' using errcode='42501'; end if;
    return jsonb_build_object('dismissed',true);
  end if;
  if op is distinct from 'save' or jsonb_typeof(args) is distinct from 'object' then
    raise exception 'Choose a roster action.' using errcode='22023';
  end if;
  select array(select distinct x::uuid from jsonb_array_elements_text(args->'courses') x order by 1) into ids;
  select array(select distinct x::uuid from jsonb_array_elements_text(args->'students') x order by 1) into pupils;
  if cardinality(ids)>100 or cardinality(pupils)>500 or coalesce(jsonb_array_length(args->'requests'),0)>100
    or array_position(ids,null) is not null or array_position(pupils,null) is not null then
    raise exception 'Review your selection or try a smaller group.' using errcode='22023';
  end if;
  if new_class is not null then
    class_name:=btrim(new_class->>'name'); term_name:=btrim(new_class->>'term');
    owner_id:=(new_class->>'teacher')::uuid;
    open_through:=coalesce((new_class->>'through')::int,0);
    if cardinality(ids)>0 or coalesce(length(class_name),0) not between 1 and 120
       or coalesce(length(term_name),0) not between 1 and 60 or open_through not between 0 and 44 then
      raise exception 'Check the class name, term and lessons.' using errcode='22023';
    end if;
    if (not is_admin and owner_id is distinct from actor) or not exists (
      select from public.portal_users p where p.id=owner_id and p.active and p.role in ('teacher','admin') for share) then
      raise exception 'Choose an active teacher.' using errcode='42501';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(owner_id::text||lower(class_name)||lower(term_name),0));
    if exists(select from public.gradebook_courses c where c.teacher_id=owner_id and
      lower(btrim(c.name))=lower(class_name) and lower(btrim(c.term))=lower(term_name)) then
      raise exception 'That class already exists for this term and teacher. Choose it from the class list.' using errcode='23505';
    end if;
    insert into public.gradebook_courses(teacher_id,name,term,weighting,missing_is_zero,categories,scale)
      values(owner_id,class_name,term_name,'points',false,'{"General":0}','{"A":90,"B":80,"C":70,"D":60,"F":0}')
      returning id into made;
    ids:=array[made];
    if open_through>0 then
      perform public.zion_study('release',jsonb_build_object('course',made,'program','words-worth-keeping-2027',
        'through',open_through,'paceVersion',0));
    end if;
  end if;
  if cardinality(ids)=0 or (made is null and cardinality(pupils)=0 and coalesce(jsonb_array_length(args->'requests'),0)=0)
     or (cardinality(ids)>1 and (not is_admin or cardinality(pupils)<>1 or args ? 'requests')) then
    raise exception 'Choose one class and its students, or one student and their classes.' using errcode='22023';
  end if;
  if args ? 'approve' then
    if not is_admin or made is not null or cardinality(ids)<>1 or cardinality(pupils)<>1 then
      raise exception 'Only administrators can match a request to one student.' using errcode='42501';
    end if;
    select * into req from portal_rosters.requests where id=(args->>'approve')::uuid and course=ids[1] for update;
    if not found then raise exception 'Request changed. Refresh the list.' using errcode='40001'; end if;
  end if;
  foreach cid in array ids loop
    select c.teacher_id into owner_id from public.gradebook_courses c join public.portal_users p on p.id=c.teacher_id
      where c.id=cid and p.active and p.role in ('teacher','admin') and (is_admin or c.teacher_id=actor)
      for update of c;
    if not found or public.gradebook_can_manage(cid) is not true then
      raise exception 'Check your teaching assignment.' using errcode='42501';
    end if;
    if made is null and ((args->'owners'->>cid::text)::uuid is distinct from owner_id
      or (req.id is not null and req.requester<>owner_id)) then
      raise exception 'The teacher changed. Close and reopen the roster.' using errcode='40001';
    end if;
    if exists(select from public.gradebook_final_courses where course_id=cid) then
      raise exception 'This class has finalized grades. Review it with an administrator.' using errcode='22023';
    end if;
    if args ? 'requests' then
      if is_admin then raise exception 'Select the student record directly.' using errcode='22023'; end if;
      for wanted in select distinct btrim(x) from jsonb_array_elements_text(args->'requests') x loop
        if coalesce(length(wanted),0) not between 2 and 120 or wanted ~ '[[:cntrl:]]' then
          raise exception 'Enter one full name per line.' using errcode='22023';
        end if;
        insert into portal_rosters.requests(course,requester,label) values(cid,actor,wanted) on conflict do nothing;
        get diagnostics n=row_count; queued:=queued+n;
      end loop;
    end if;
    foreach sid in array pupils loop
      if not is_admin then
        -- Lock the existing relationship so it cannot disappear between check and insert.
        perform 1 from public.gradebook_enrollments e join public.gradebook_courses g on g.id=e.course_id
          where e.student_id=sid and g.teacher_id=actor order by e.id limit 1 for share of e,g;
        if not found or public.communication_staff_can_access(sid) is not true then
          raise exception 'Request this student from an administrator.' using errcode='42501';
        end if;
      end if;
      if exists(select from public.gradebook_enrollments where course_id=cid and student_id=sid) then continue; end if;
      select s.grade_level into year_level from public.students s where s.id=sid for share;
      if not found or coalesce(year_level,'') !~ '^(K|[1-9]|1[0-2])$' then
        raise exception 'Check each selected student’s grade in their school record.' using errcode='22023';
      end if;
      insert into public.gradebook_enrollments(course_id,student_id,grade_level,credits)
        values(cid,sid,year_level,0) on conflict(course_id,student_id) do nothing;
      get diagnostics n=row_count; added:=added+n;
    end loop;
  end loop;
  if req.id is not null then delete from portal_rosters.requests where id=req.id; end if;
  return jsonb_build_object('added',added,'queued',queued,'created',made,'course',ids[1]);
end $$;
revoke all on function portal_rosters.manage(text,jsonb) from public,anon,authenticated;
grant execute on function portal_rosters.manage(text,jsonb) to authenticated;

create or replace function public.zion_enrollment(op text,args jsonb default '{}')
returns jsonb language sql security invoker set search_path = '' as $$
  select portal_rosters.manage(op,args);
$$;
revoke all on function public.zion_enrollment(text,jsonb) from public,anon,authenticated;
grant execute on function public.zion_enrollment(text,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
