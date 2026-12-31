-- One installed Words Worth Keeping course, many classes, independent lesson limits.
-- Apply after the 44-part release. No lesson content or work is copied.
begin;
set local lock_timeout='3s';

-- Do not overwrite unrelated changes to the shared login / save / review procedure.
-- Accept an exact replay from the Git integration after a supervised release.
do $pre$
begin
  if not exists(select from pg_proc where oid='public.zion_study(text,jsonb)'::regprocedure
     and md5(prosrc) in ('d8184897fc0f6aa4c87e6c6ffb157bc8','842b854777f48c0db8a76c82ce211803')
     and prosecdef and has_function_privilege('authenticated',oid,'execute')
     and not has_function_privilege('anon',oid,'execute'))
     or zion_study.pages(44) is null or zion_study.pages(45) is not null then
    raise exception 'Check the installed 44-part study release before proceeding.';
  end if;
end $pre$;

alter table zion_study.releases add column if not exists pace_version bigint not null default 0;
create table if not exists zion_study.individual_releases (
  enrollment uuid primary key,
  course uuid not null references zion_study.releases(course) on delete cascade,
  through_part integer not null check (through_part between 1 and 44),
  foreign key (enrollment,course) references public.gradebook_enrollments(id,course_id) on delete cascade
);
create index if not exists individual_releases_course_idx on zion_study.individual_releases(course);
-- Keep the cross-class review count small. No grade, writing or draft is in this index.
create index if not exists study_submitted_by_course_idx on zion_study.work(course,enrollment,part)
  where course is not null and body->>'state'='submitted';
alter table zion_study.individual_releases enable row level security;
revoke all on zion_study.individual_releases from public,anon,authenticated;
-- No direct client policies. Only the existing, authenticated school procedure accesses this table.
create or replace function zion_study.open_parts(class_limit integer, personal_limit integer)
returns integer language sql immutable set search_path='' as $$
  select case when class_limit>0 then coalesce(personal_limit,class_limit) else 0 end
$$;
revoke all on function zion_study.open_parts(integer,integer) from public,anon,authenticated;

-- Preserve the existing authentication, ownership checks, private journal and grading rules.
create or replace function public.zion_study(op text,args jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $rpc$
declare
  actor uuid:=auth.uid(); pupil_id uuid; actor_role text; person text; is_staff boolean;
  c uuid:=(args->>'course')::uuid; e uuid:=(args->>'enrollment')::uuid;
  pv bigint; ids uuid[]; target int;
  n int:=(args->>'number')::int; h int; test boolean; cid uuid; sid uuid;
  output jsonb; w zion_study.work%rowtype; b jsonb; prev jsonb; data jsonb:=args->'work'; k text;
  ms bigint:=(extract(epoch from clock_timestamp())*1000)::bigint;
  stage text; version_num integer; i int; page_count int; last_page jsonb; revised jsonb;
begin
  if actor is null or not exists(select from auth.users where id=actor and email_confirmed_at is not null) then
    raise exception 'A confirmed school login is required.' using errcode='42501'; end if;
  select p.role,p.display_name into actor_role,person from public.portal_users p where p.id=actor and p.active;
  is_staff:=coalesce(actor_role in ('admin','teacher'),false);
  if exists(select from zion_study.logins l where l.account=actor) then
    if exists(select from public.portal_users where id=actor) then raise exception 'Check login type.' using errcode='42501';end if;
    select l.student,coalesce(nullif(s.preferred_name,''),s.first_name) into pupil_id,person
    from zion_study.logins l join auth.users a on a.id=l.account join public.students s on s.id=l.student
    where l.account=actor and l.enabled and lower(a.email)=l.approved_email for share of l;
  end if;
  if not is_staff and pupil_id is null then raise exception 'Student or teaching access required.' using errcode='42501';end if;
  if op='session' then return jsonb_build_object('staff',is_staff,'name',person,'admin',actor_role='admin','id',actor);end if;
  if op='home' then
    if is_staff then
      return jsonb_build_array(jsonb_build_object('id',actor,'name','My practice','term','Staff only','through',44,
        'parts',coalesce((select jsonb_object_agg(part,body||jsonb_build_object('version',revision,'journal',coalesce(z.entry,'')))
        from zion_study.work x left join zion_study.notebook z using(scope,part)
        where x.trial=actor and (z.author=actor or z.author is null)),'{}')));
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('id',en.id,'name',gc.name,'term',gc.term,'through',zion_study.open_parts(rel.through_part,ir.through_part),
      'parts',coalesce((select jsonb_object_agg(x.part,x.body||jsonb_build_object('version',x.revision,'journal',coalesce(z.entry,'')))
        from zion_study.work x left join zion_study.notebook z on x.scope=z.scope and x.part=z.part and z.author=actor
        where x.enrollment=en.id and x.pupil=pupil_id and x.course=en.course_id and x.part<=zion_study.open_parts(rel.through_part,ir.through_part)),'{}'))
      order by gc.term desc,gc.name),'[]') into output
      from public.gradebook_enrollments en join public.gradebook_courses gc on en.course_id=gc.id
      left join zion_study.releases rel on rel.course=gc.id
      left join zion_study.individual_releases ir on ir.enrollment=en.id and ir.course=gc.id
      where en.student_id=pupil_id;
    return output;
  end if;
  if is_staff and op='courses' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',gc.id,'name',gc.name,'term',gc.term,'through',coalesce(r.through_part,0),
      'linked',r.course is not null,'paceVersion',coalesce(r.pace_version,0),
      'individualCount',(select count(*) from zion_study.individual_releases ir where ir.course=gc.id),
      'pendingReviews',(select count(*) from zion_study.work x
        join public.gradebook_enrollments en on en.id=x.enrollment and en.course_id=x.course and en.student_id=x.pupil
        left join zion_study.individual_releases ir on ir.enrollment=en.id and ir.course=x.course
        where x.course=gc.id and x.body->>'state'='submitted'
          and x.part<=zion_study.open_parts(r.through_part,ir.through_part))) order by gc.term desc,gc.name)
      from public.gradebook_courses gc left join zion_study.releases r on r.course=gc.id
      where public.gradebook_can_manage(gc.id)),'[]');
  end if;
  if actor_role='admin' and op='roster' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',concat_ws(' ',coalesce(nullif(s.preferred_name,''),s.first_name),s.last_name),
      'grade',s.grade_level,'account',l.account,'email',l.approved_email,'enabled',l.enabled,'confirmed',a.email_confirmed_at is not null
      and lower(a.email)=l.approved_email) order by s.last_name,s.first_name) from public.students s
      left join zion_study.logins l on l.student=s.id left join auth.users a on a.id=l.account),'[]');
  end if;
  if actor_role='admin' and op='access' and jsonb_typeof(args->'enabled')='boolean' then
    update zion_study.logins set enabled=(args->>'enabled')::boolean where student=(args->>'student')::uuid and account=(args->>'account')::uuid;
    if not found then raise exception 'Refresh Student access and try again.' using errcode='22023';end if;
    return 'true';
  end if;
  if op in ('release','reports','review','pace') and is_staff then
    test:=coalesce(c=actor,false);
    if not test and (public.gradebook_can_manage(c) is not true or not exists(select from public.gradebook_courses where id=c))
      then raise exception 'Check course access.' using errcode='42501';end if;
    -- Class releases and personal limits share one revision and serialize on the class.
    -- An older client can still manage a class with no exceptions.
    if op in ('release','pace') then
      if test or args->>'program' is distinct from 'words-worth-keeping-2027' then
        raise exception 'Choose an assigned class and curriculum.' using errcode='42501';
      end if;
      if op='release' then
        insert into zion_study.releases(course,through_part) values(c,0) on conflict(course) do nothing;
      end if;
      select r.through_part,r.pace_version into h,pv from zion_study.releases r where r.course=c for update;
      if not found or (op='pace' and h=0) then
        raise exception 'Release the curriculum to this class first.' using errcode='22023';
      end if;
      if op='pace' or args ? 'paceVersion' or exists(select from zion_study.individual_releases i where i.course=c) then
        if (args->'paceVersion') is distinct from to_jsonb(pv) then
          raise exception 'The class plan has changed. Reload My classes before saving.' using errcode='40001';
        end if;
      end if;
      if op='pace' and args->'through'='null'::jsonb then
        target:=null;  -- Explicitly follow the class again.
      elsif jsonb_typeof(args->'through')='number' and (args->>'through') ~ '^[0-9]{1,2}$'
          and (args->>'through')::numeric between (case when op='pace' then 1 else 0 end) and 44 then
        target:=(args->>'through')::int;
      else
        raise exception 'Choose an available lesson limit.' using errcode='22023';
      end if;
      if op='pace' then
        if jsonb_typeof(args->'enrollments') is distinct from 'array' then
          raise exception 'Select students in this class.' using errcode='22023';
        end if;
        if jsonb_array_length(args->'enrollments') not between 1 and 500 then
          raise exception 'Select between 1 and 500 students.' using errcode='22023';
        end if;
        begin
          ids:=array(select jsonb_array_elements_text(args->'enrollments')::uuid);
        exception when invalid_text_representation then
          raise exception 'Check the student selection.' using errcode='22023';
        end;
        -- Check every ID before writing. Reject duplicates, nulls and mixed rosters together.
        if (select count(*) from public.gradebook_enrollments en
            where en.course_id=c and en.id=any(ids))<>cardinality(ids) then
          raise exception 'Check the selected class roster.' using errcode='42501';
        end if;
        if target is null then
          delete from zion_study.individual_releases i where i.course=c and i.enrollment=any(ids);
        else
          insert into zion_study.individual_releases(enrollment,course,through_part)
            select unnest(ids),c,target
          on conflict(enrollment) do update set through_part=excluded.through_part;
        end if;
      end if;
      update zion_study.releases set through_part=case when op='release' then target else h end,
        pace_version=pv+1,changed_at=clock_timestamp() where course=c;
      return 'true';
    end if;
    if test then h:=44;else
      select through_part,pace_version into h,pv from zion_study.releases where course=c for share;
    end if;
    if op='reports' then
      if test then return jsonb_build_array(jsonb_build_object('id',actor,'name',person,'through',44,
        'parts',coalesce((select jsonb_object_agg(part,zion_study.visible(body)||jsonb_build_object('version',revision))
          from zion_study.work where trial=actor),'{}')));end if;
      if args ? 'paceVersion' and (args->'paceVersion') is distinct from to_jsonb(coalesce(pv,0)) then
        raise exception 'The class plan has changed. Reload My classes.' using errcode='40001';
      end if;
      if coalesce(h,0)=0 then return '[]';end if;
      select coalesce(jsonb_agg(jsonb_build_object('id',en.id,'name',concat_ws(' ',coalesce(nullif(s.preferred_name,''),s.first_name),s.last_name),
        'through',zion_study.open_parts(h,ir.through_part),'individualThrough',ir.through_part,
        'parts',coalesce((select jsonb_object_agg(x.part,zion_study.visible(x.body)||jsonb_build_object('version',x.revision))
        from zion_study.work x where x.enrollment=en.id and x.course=c and x.pupil=en.student_id and x.part<=zion_study.open_parts(h,ir.through_part)),'{}'))
        order by s.last_name,s.first_name),'[]') into output
        from public.gradebook_enrollments en join public.students s on en.student_id=s.id
        left join zion_study.individual_releases ir on ir.enrollment=en.id and ir.course=c where en.course_id=c;
      return output;
    end if;
    if op='review' then
      if test and e=actor then sid:=null;cid:=null;
      elsif not test then
        select en.student_id,en.course_id into sid,cid from public.gradebook_enrollments en where en.id=e and en.course_id=c for share;
        if found then
          h:=zion_study.open_parts(h,(select ir.through_part from zion_study.individual_releases ir where ir.enrollment=e and ir.course=c));
        end if;
        if not found then raise exception 'Check enrollment.' using errcode='42501';end if;
      else raise exception 'Check enrollment.' using errcode='42501';end if;
    end if;
  elsif op in ('save','recall') then
    test:=is_staff;
    if test and e=actor then h:=44;
    elsif not test then
      select en.student_id,en.course_id,r.through_part into sid,cid,h from public.gradebook_enrollments en
        join zion_study.releases r on r.course=en.course_id where en.student_id=pupil_id and en.id=e for share of r,en;
      if found then
        h:=zion_study.open_parts(h,(select ir.through_part from zion_study.individual_releases ir where ir.enrollment=e and ir.course=cid));
      end if;
    end if;
    if (n between 1 and 44 and n<=h) is not true then raise exception 'Part unavailable.' using errcode='42501';end if;
    if op='save' and n>1 and (test is not true or n<=8) and exists(select 1 from generate_series(1,n-1) t(kp) where not exists(
      select from zion_study.work x where x.scope=e and x.part=t.kp and x.pupil is not distinct from sid and x.course is not distinct from cid
        and x.body->>'state' in ('submitted','reviewed','revise'))) then
      raise exception 'Finish the earlier parts first.' using errcode='42501';end if;
  end if;
  if (op in ('save','recall','review') and n between 1 and h and e is not null) is not true then
    raise exception 'Check access and released parts.' using errcode='42501';end if;
  select * into w from zion_study.work where scope=e and part=n for update;
  if found and (w.pupil is distinct from sid or w.course is distinct from cid or (test and w.trial is distinct from actor)) then
    raise exception 'Check enrollment.' using errcode='42501';end if;
  version_num:=coalesce(w.revision,0);
  if (args->>'version')::int is distinct from version_num then
    raise exception 'Another tab or a teacher has changed this work. Copy any new writing before reloading.' using errcode='40001';end if;
  prev:=coalesce(w.body,'{}'); stage:=coalesce(prev->>'state','new');
  page_count:=jsonb_array_length(zion_study.pages(n));
  last_page:=zion_study.pages(n)->-1;


  if op='save' and stage in ('new','started','revise') then
    if (jsonb_typeof(data)='object' and octet_length(data::text)<=180000 and data->>'state' in ('started','revise','submitted')
       and (data->>'step')::integer between 0 and page_count+1
       and (data->>'furthest')::integer between 0 and page_count) is not true then
      raise exception 'Review this part before saving.' using errcode='22023';end if;
    b:=prev;
    foreach k in array array['fields','evidence','checks','tries','models'] loop
      if jsonb_typeof(data->k) is distinct from 'object' then raise exception 'Invalid response.' using errcode='22023';end if;
      b:=jsonb_set(b,array[k],data->k);
    end loop;
    -- Preserve the recorded first check and its correction history across edits.
    for k in select jsonb_object_keys(prev->'tries') loop
      b:=jsonb_set(b,array['tries',k],prev->'tries'->k);
    end loop;
    for k in select jsonb_object_keys(prev->'evidence') loop
      if not (b->'evidence' ? k) then b:=jsonb_set(b,array['evidence',k],prev->'evidence'->k);end if;
      if prev->'evidence'->k ? 'first' then b:=jsonb_set(b,array['evidence',k,'first'],prev->'evidence'->k->'first');end if;
      if prev->'evidence'->k->>'help'='true' then b:=jsonb_set(b,array['evidence',k,'help'],'true');end if;
    end loop;
    b:=b||jsonb_build_object('state',case when stage='revise' then 'revise' else 'started' end,
      'step',(data->>'step')::int,'furthest',(data->>'furthest')::int,'quiet',coalesce((data->>'quiet')::bigint,0));
    if data->>'state'='submitted' then
      perform zion_study.validate_part(n,b);
      if stage='revise' then
        select jsonb_object_agg(t->>0,(prev->>'returned')::jsonb->(t->>0)) into revised
        from jsonb_array_elements(last_page->'tasks') t where jsonb_array_length(t)=2;
        if not exists(select from jsonb_each_text(revised) f where lower(btrim(f.value))<>lower(btrim(b->'fields'->>f.key))) then
          raise exception 'Revise your response before submitting again.' using errcode='22023';end if;
        b:=b||jsonb_build_object('revised',coalesce((prev->>'revised')::int,0)+1,'beforeRevision',revised);
      end if;
      b:=(b-'returned')||jsonb_build_object('state','submitted','step',page_count+1,'submittedAt',ms);
    end if;
  elsif op='review' and is_staff and stage='submitted' and args->>'state' in ('reviewed','revise') then
    b:=prev||jsonb_build_object('state',args->>'state','feedback',left(coalesce(args->>'feedback',''),5000));
    if args->>'state'='reviewed' then
      if (jsonb_typeof(args->'percent')='number' and (args->>'percent')::int between 0 and 100 and
          (args->>'participation' is null or (args->>'participation')::int between 0 and 100)
          and jsonb_typeof(args->'ratings')='object' and octet_length((args->'ratings')::text)<1500) is not true
          or exists(select from jsonb_each(args->'ratings') where value not in ('0'::jsonb,'50'::jsonb,'100'::jsonb)) then
        raise exception 'Check the score and ratings.' using errcode='22023';end if;
      b:=b||jsonb_build_object('percent',(args->>'percent')::int,'participation',(args->>'participation')::int,'ratings',args->'ratings');
    else
      if btrim(b->>'feedback')='' then raise exception 'Include a revision note.' using errcode='22023';end if;
      b:=b||jsonb_build_object('step',page_count-1,'furthest',page_count-1,'checks',(prev->'checks')-((page_count-1)::text),
        'returned',(prev->'fields')::text);
    end if;
    insert into zion_study.reviews(scope,part,revision,reviewer,decision) values(e,n,version_num+1,actor,b);
  elsif op='recall' and stage in ('submitted','reviewed') and not (prev ? 'recall')
    and (args->>'index')::int between 0 and 2 and ms-(prev->>'submittedAt')::bigint>=86400000 then
    b:=prev||jsonb_build_object('recall',jsonb_build_object('index',(args->>'index')::int,'at',ms,'anchor',prev->'submittedAt'));
  else raise exception 'This part is not open for that change. Refresh to see the latest review.' using errcode='42501';end if;
  if version_num=0 then
    insert into zion_study.work(scope,part,enrollment,pupil,course,trial,body)
    values(e,n,case when not test then e end,sid,cid,case when test then actor end,b);
  else
    update zion_study.work set revision=version_num+1,body=b,updated=now() where scope=e and part=n;
  end if;
  if op='save' then
    insert into zion_study.notebook(scope,part,author,entry) values(e,n,actor,coalesce(data->>'journal',''))
      on conflict(scope,part,author) do update set entry=excluded.entry;
  end if;
  return jsonb_build_object('version',version_num+1,'state',b->>'state','submittedAt',b->'submittedAt','recall',b->'recall');
end $rpc$;
revoke all on function public.zion_study(text,jsonb) from public,anon;
grant execute on function public.zion_study(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
