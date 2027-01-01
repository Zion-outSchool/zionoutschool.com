-- Private mentoring, shared guided studies and the ungraded entry decision.
-- Install after the class enrollment, study plan and WWK assessment pacing migrations.
begin;
set local lock_timeout='3s';

create schema if not exists mentoring;
revoke all on schema mentoring from public,anon,authenticated;
grant usage on schema mentoring to authenticated;

-- One current teaching commitment per enrollment. An empty row keeps its revision
-- so a stale tab can never resurrect an old request after the teacher closes it.
create table if not exists mentoring.commitments(
  enrollment uuid primary key, course uuid not null,
  revision bigint not null default 0, request text check(request in ('help','show','interest')),
  asked date, intent text check(intent in ('support','encourage','extend','independence','explore')),
  observed text check(length(observed)<=300), step text check(length(step)<=240), due date, author uuid,
  foreign key(enrollment,course) references public.gradebook_enrollments(id,course_id) on delete cascade
);
alter table mentoring.commitments add column if not exists question text check(length(question)<=240);
create index if not exists mentor_class on mentoring.commitments(course);
create table if not exists mentoring.direct_start(
  enrollment uuid primary key references public.gradebook_enrollments on delete cascade,
  decided_by uuid not null, decided_at timestamptz not null default now()
);
-- A guide is immutable. Reuse the same material with a different class link each term.
create table if not exists mentoring.guides(
  id uuid primary key default gen_random_uuid(), author uuid not null,
  title text not null check(length(title) between 1 and 100),
  opening text not null check(length(opening) between 1 and 360),
  directions text not null check(length(directions) between 1 and 3000),
  evidence text not null check(length(evidence) between 1 and 360),
  unique(author,title)
);
create table if not exists mentoring.assignments(
  course uuid primary key references public.gradebook_courses on delete cascade,
  guide uuid references mentoring.guides, version bigint not null default 0,
  link text check(length(link)<=512)
);
create index if not exists mentor_guide on mentoring.assignments(guide);
alter table mentoring.commitments enable row level security;
alter table mentoring.direct_start enable row level security;
alter table mentoring.guides enable row level security;
alter table mentoring.assignments enable row level security;
revoke all on all tables in schema mentoring from public,anon,authenticated;

-- Protected forms remain server-side. Keep the original quiz validation and projections.
create table if not exists wwk.form_sets(
  id uuid primary key default gen_random_uuid(), body jsonb not null check(octet_length(body::text)<=100000)
);
alter table wwk.form_sets enable row level security;
revoke all on wwk.form_sets from public,anon,authenticated;
alter table wwk.classes add column if not exists form_set uuid references wwk.form_sets;
create index if not exists wwk_class_forms on wwk.classes(form_set);
-- Normalize previously imported banks once, preserving the full forms and all releases.
do $existing$
declare item jsonb; ref uuid;
begin
  for item in select distinct bank from wwk.classes where bank is not null loop
    select id into ref from wwk.form_sets where body=item limit 1;
    if ref is null then insert into wwk.form_sets(body) values(item) returning id into ref;end if;
    update wwk.classes set form_set=ref,bank=null where bank=item and form_set is null;
  end loop;
  if exists(select from wwk.classes where bank is not null) then raise exception 'Check existing WWK form sets.';end if;
end $existing$;

-- A class must opt in to WWK assessments. Existing learners keep their place.
-- Opening Today cannot create lesson work or satisfy this decision.
create or replace function mentoring.entry(e uuid) returns text
language sql stable security invoker set search_path='' as $entry$
  select case
    when r.doc->>'state' in ('open','revise') then r.doc->>'state'
    when r.code is null and d.enrollment is null
      and not exists(select from zion_study.work x where x.scope=en.id)
      and not exists(select from wwk.work w where w.enrollment=en.id)
    then 'decide' end
  from public.gradebook_enrollments en join wwk.classes k on k.course=en.course_id
    join zion_study.releases rel on rel.course=k.course and rel.through_part>0
    left join wwk.work r on r.enrollment=en.id and r.code='R'
    left join mentoring.direct_start d on d.enrollment=en.id
  where en.id=e and not exists(select from public.gradebook_final_courses f where f.enrollment_id=e)
$entry$;

create or replace function mentoring.home(items jsonb,pupil uuid) returns jsonb
language sql stable security invoker set search_path='' as $home$
  select coalesce(jsonb_agg(x.item||jsonb_build_object('entry',pending.stage,
    'coach',case when f.enrollment is not null then jsonb_build_object('version',f.revision,'request',f.request,'question',f.question,'step',f.step) end,
    'active',not exists(select from public.gradebook_final_courses final where final.enrollment_id=en.id),
    'study',case when g.id is not null and rel.course is null then
      jsonb_build_object('id',g.id,'title',g.title,'opening',g.opening,'directions',g.directions,'evidence',g.evidence,'link',a.link) end)
    ||case when pending.stage is not null and x.item->'parts'='{}'::jsonb
        then jsonb_build_object('through',0) else '{}'::jsonb end order by x.pos),'[]')
  from jsonb_array_elements(items) with ordinality as x(item,pos)
  join public.gradebook_enrollments en on en.id=(x.item->>'id')::uuid and en.student_id=pupil
  cross join lateral (select mentoring.entry(en.id) as stage offset 0) pending
  left join zion_study.releases rel on rel.course=en.course_id
  left join mentoring.commitments f on f.enrollment=en.id
  left join mentoring.assignments a on a.course=en.course_id
  left join mentoring.guides g on g.id=a.guide
$home$;

-- Each row is an enrollment, including ordinary classes with no WWK content.
-- No pupil notebook, answer text, quiz key, private journal, or speculative score.
create or replace function mentoring.roster() returns jsonb
language sql stable security invoker set search_path='' as $board$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',e.id,'course',c.id,'name',concat_ws(' ',coalesce(nullif(s.preferred_name,''),s.first_name),s.last_name),
    'className',c.name,'term',c.term,'through',lim.n,'wwk',wc.course is not null and lim.n>0,
    'entry',mentoring.entry(e.id),'guide',case when r.course is null then g.title end,
    'request',m.request,'question',m.question,'asked',m.asked,'intent',m.intent,'step',m.step,'observed',m.observed,'due',m.due,'version',coalesce(m.revision,0),
    'part',(select min(x.part) from zion_study.work x where x.scope=e.id and x.pupil=s.id and x.course=c.id
      and x.part<=lim.n and x.body->>'state'='submitted'),
    'skills',case when lim.n>0 then (select coalesce(jsonb_agg(to_jsonb(v) order by v.observed desc,v.skill),'[]') from (
      select distinct on (o.skill) o.skill,o.level,o.observed,o.due,o.step,o.sample,o.tool,o.evidence
      from wwk.observations o where o.enrollment=e.id and o.course=c.id order by o.skill,o.seq desc
    ) v) else '[]'::jsonb end
    ) order by s.last_name,s.first_name,c.name,c.term,e.id),'[]')
  from public.gradebook_courses c join public.gradebook_enrollments e on c.id=e.course_id
  join public.students s on s.id=e.student_id
  left join mentoring.commitments m on m.enrollment=e.id
  left join mentoring.assignments a on a.course=c.id
  left join mentoring.guides g on g.id=a.guide
  left join wwk.classes wc on wc.course=c.id
  left join zion_study.releases r on r.course=c.id
  left join zion_study.individual_releases ir on ir.enrollment=e.id and ir.course=c.id
  cross join lateral (select zion_study.open_parts(r.through_part,ir.through_part) n) lim
  where public.gradebook_can_manage(c.id) and not exists(select from public.gradebook_final_courses f where f.enrollment_id=e.id)
$board$;

create or replace function mentoring.request(op text,args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $rpc$
declare
  actor uuid:=auth.uid(); profile jsonb; staff boolean; pupil uuid;
  e uuid:=(args->>'enrollment')::uuid; c uuid; g uuid;
  source uuid:=(args->>'source')::uuid; forms uuid;
  current_row mentoring.commitments; assignment mentoring.assignments; revisit date;
  today date:=(now() at time zone 'America/Chicago')::date;
  step_text text:=btrim(args->>'step'); evidence_text text:=btrim(args->>'observed');
  url text:=nullif(btrim(args->>'link'),'');
begin
  if actor is null then raise exception 'Sign in first.' using errcode='42501';end if;
  profile:=public.zion_study('session','{}');
  staff:=coalesce((profile->>'staff')::boolean,false);
  if not staff then
    if op is distinct from 'ask' then raise exception 'Staff access required.' using errcode='42501';end if;
    select student into pupil from zion_study.logins where account=actor and enabled;
  end if;
  if op='status' and staff then
    return (select jsonb_build_object('requests',count(*) filter(where m.request is not null),
             'due',count(*) filter(where m.due<=today))
      from mentoring.commitments m where public.gradebook_can_manage(m.course)
      and not exists(select from public.gradebook_final_courses f where f.enrollment_id=m.enrollment));
  end if;
  if op='board' and staff then
    return jsonb_build_object('today',today,'roster',mentoring.roster(),'jobs',wwk.request('inbox','{}'));
  end if;
  if op='library' and staff then
    return jsonb_build_object(
      'guides',coalesce((select jsonb_agg(to_jsonb(gd)-'author' order by gd.title)
        from mentoring.guides gd where gd.author=actor or (profile->>'admin')::boolean),'[]'),
      'courses',coalesce((select jsonb_agg(jsonb_build_object('id',gc.id,'name',gc.name,'term',gc.term,
        'guide',a.guide,'title',gd.title,'link',a.link,'version',coalesce(a.version,0),'program',r.course is not null,
        'bank',k.form_set is not null) order by gc.term desc,gc.name)
        from public.gradebook_courses gc
        left join mentoring.assignments a on a.course=gc.id left join mentoring.guides gd on gd.id=a.guide
        left join zion_study.releases r on r.course=gc.id left join wwk.classes k on k.course=gc.id
        where public.gradebook_can_manage(gc.id)
          and not exists(select from public.gradebook_final_courses f where f.course_id=gc.id)),'[]'));
  end if;
  if op='createGuide' and staff then
    if not (select bool_and(coalesce(jsonb_typeof(args->k)='string' and length(btrim(args->>k)) between 1 and n
      and (args->>k) ~ '[^[:space:]]',false)) from (values('title',100),('opening',360),('directions',3000),('evidence',360)) t(k,n))
      then raise exception 'Enter a title, opening, directions and evidence prompt within the limits.' using errcode='22023';end if;
    insert into mentoring.guides(author,title,opening,directions,evidence)
      values(actor,btrim(args->>'title'),btrim(args->>'opening'),btrim(args->>'directions'),btrim(args->>'evidence')) returning id into g;
    return to_jsonb(g);
  end if;
  if op in ('attach','reuseForms') and staff then
    c:=(args->>'course')::uuid;
    perform 1 from public.gradebook_courses gc where gc.id=c and public.gradebook_can_manage(gc.id) for update;
    if not found or exists(select from public.gradebook_final_courses f where f.course_id=c) then
      raise exception 'Check the course or finalized grades.' using errcode='42501';end if;
    if op='reuseForms' then
      if source=c or public.gradebook_can_manage(source) is not true then
        raise exception 'Choose a class you manage.' using errcode='42501';end if;
      select k.form_set into forms from wwk.classes k where k.course=source;
      if forms is null then raise exception 'Choose an existing form set.' using errcode='22023';end if;
      update wwk.classes k set form_set=forms where k.course=c and k.form_set is null and k.bank is null
        and exists(select from zion_study.releases rel where rel.course=c and rel.through_part>0);
      if not found then raise exception 'Reopen the class. Check for existing forms or paused lessons.' using errcode='40001';end if;
      return 'true';
    end if;
    g:=(args->>'guide')::uuid;
    if g is not null and (not exists(select from mentoring.guides gd where gd.id=g and (gd.author=actor or (profile->>'admin')::boolean))
      or exists(select from zion_study.releases r where r.course=c)) then
      raise exception 'Choose an available guide and a roster-only class.' using errcode='42501';end if;
    if url is not null and (length(url)>512 or url !~ '^https://classroom[.]google[.]com/[^[:space:][:cntrl:]]+$' or g is null)
      then raise exception 'Use a Google Classroom link for this class or leave it blank.' using errcode='22023';end if;
    insert into mentoring.assignments(course) values(c) on conflict do nothing;
    select * into assignment from mentoring.assignments where course=c for update;
    if args->'version' is distinct from to_jsonb(assignment.version) then
      raise exception 'The class material changed. Reopen the library.' using errcode='40001';end if;
    update mentoring.assignments set guide=g,link=url,version=version+1 where course=c;
    return 'true';
  end if;

  select en.course_id into c from public.gradebook_enrollments en
    where en.id=e and ((staff and public.gradebook_can_manage(en.course_id)) or (not staff and en.student_id=pupil)) for update;
  if not found or exists(select from public.gradebook_final_courses f where f.enrollment_id=e) then
    raise exception 'Check enrollment or finalized grades.' using errcode='42501';end if;
  if op='direct' and staff then
    if mentoring.entry(e) is distinct from 'decide' then
      raise exception 'The first reading changed. Reopen Mentoring.' using errcode='40001';end if;
    insert into mentoring.direct_start(enrollment,decided_by) values(e,actor);
    return 'true';
  end if;
  if ((staff and op in ('plan','close','resolve')) or (not staff and op='ask')) is not true then
    raise exception 'Check access.' using errcode='42501';end if;
  insert into mentoring.commitments(enrollment,course) values(e,c) on conflict do nothing;
  select * into current_row from mentoring.commitments where enrollment=e for update;
  if args->'version' is distinct from to_jsonb(current_row.revision) then
    raise exception 'The request or follow-up has changed. Copy your draft and refresh.' using errcode='40001';end if;
  if op='ask' then
    if current_row.request is not null or coalesce(args->>'reason','') not in ('help','show','interest') then
      raise exception 'Check your current request.' using errcode='22023';end if;
    if args ? 'question' and (jsonb_typeof(args->'question') is distinct from 'string' or length(args->>'question')>240)
      then raise exception 'Keep the question within 240 characters.' using errcode='22023';end if;
    update mentoring.commitments set request=args->>'reason',asked=today,question=nullif(btrim(args->>'question'),''),
      revision=revision+1 where enrollment=e;
  elsif op='resolve' then
    if current_row.request is null then raise exception 'No active request.' using errcode='22023';end if;
    update mentoring.commitments set request=null,question=null,asked=null,revision=revision+1 where enrollment=e;
  elsif op='plan' then
    begin revisit:=(args->>'due')::date;
    exception when invalid_datetime_format or datetime_field_overflow then
      raise exception 'Choose a follow-up date.' using errcode='22023';end;
    if (jsonb_typeof(args->'step')='string' and length(step_text) between 1 and 240 and step_text ~ '[^[:space:]]'
       and jsonb_typeof(args->'observed')='string' and length(evidence_text) between 1 and 300 and evidence_text ~ '[^[:space:]]'
       and args->>'intent' in ('support','encourage','extend','independence','explore')
       and revisit between today and today+366) is not true then
      raise exception 'Add an observation, a next step and a follow-up within the next year.' using errcode='22023';end if;
    update mentoring.commitments set request=null,asked=null,question=null,intent=args->>'intent',observed=evidence_text,
      step=step_text,due=revisit,author=actor,revision=revision+1 where enrollment=e;
  else
    if current_row.step is null then raise exception 'No follow-up to close.' using errcode='22023';end if;
    update mentoring.commitments set intent=null,observed=null,step=null,due=null,author=null,revision=revision+1 where enrollment=e;
  end if;
  return 'true';
end $rpc$;
revoke all on all functions in schema mentoring from public,anon,authenticated;
grant execute on function mentoring.request(text,jsonb) to authenticated;
create or replace function public.zion_mentoring(op text,args jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
  select mentoring.request(op,args)
$$;
revoke all on function public.zion_mentoring(text,jsonb) from public,anon;
grant execute on function public.zion_mentoring(text,jsonb) to authenticated;

-- Keep the tested identity, pacing and grading procedures. Change only these
-- exact fragments. Refuse a different installed procedure or a partial replay.
do $patch$
declare
  code text; definition text; original text; i int; r record;
begin
  for r in select * from (values
    ('public.zion_study(text,jsonb)','a91dd4832db91b61737982202d3aa35b',
      array[$a$'studyPlan',pupil_id is not null$a$,
            $a$where en.student_id=pupil_id;
    return output;$a$,
            $a$    if op='save' and n>1 and$a$,
            $a$      if op='release' then$a$,
            $a$'linked',r.course is not null,'paceVersion'$a$],
      array[$b$'mentoring',true,'studyPlan',pupil_id is not null$b$,
            $b$where en.student_id=pupil_id;
    return mentoring.home(output,pupil_id);$b$,
            $b$    if op='save' and not test and mentoring.entry(e) is not null
       and not exists(select from zion_study.work x where x.scope=e) then
      raise exception 'Check Today for your first reading before starting lessons.' using errcode='22023';
    end if;
    if op='save' and n>1 and$b$,
            $b$      if op='release' then
        perform 1 from public.gradebook_courses where id=c for update;
        if exists(select from mentoring.assignments where course=c and guide is not null) then
          raise exception 'Remove the active guided study before switching to Words Worth Keeping.' using errcode='22023';
        end if;$b$,
            $b$'studyTitle',(select g.title from mentoring.assignments a join mentoring.guides g on g.id=a.guide where a.course=gc.id),
      'linked',r.course is not null,'paceVersion'$b$]),
    ('portal_rosters.overview(uuid,boolean)','875c29947875abfc3b5ee734ef949986',
      array[$a$'linked',r.course is not null,'through'$a$],
      array[$b$'studyTitle',(select g.title from mentoring.assignments a join mentoring.guides g on g.id=a.guide where a.course=c.id),
      'linked',r.course is not null,'through'$b$]),
    ('wwk.inbox(uuid)','996341616a3f4c3462b314f5633e9222',
      array[$a$when w.code is null and t.code='R'$a$],
      array[$b$when w.code is null and t.code='R' and not exists(select from mentoring.direct_start d where d.enrollment=e.id)$b$]),
    ('wwk.request(text,jsonb)','00d46c8b1234918c322d7361c5eba4bd',
      array[$a$ select * into k from wwk.classes where course=c;$a$,
            $a$   update wwk.classes set bank=args->'bank' where course=c;return 'true';$a$,
            $a$ select * into t from wwk.tasks where code=code_in$a$],
      array[$b$ select * into k from wwk.classes where course=c;
 if k.form_set is not null then
   select b.body into k.bank from wwk.form_sets b where b.id=k.form_set;
 end if;$b$,
            $b$   with added as (insert into wwk.form_sets(body) values(bank) returning id)
   update wwk.classes set form_set=(select id from added) where course=c;return 'true';$b$,
            $b$ if code_in<>'R' and op in ('release','review','submit','start','save') and mentoring.entry(e) is not null then
   raise exception 'Complete the first reading decision in Mentoring before assigning other work.';
 end if;
 select * into t from wwk.tasks where code=code_in$b$])
  ) v(signature,expected,old_text,new_text) loop
    select prosrc,pg_get_functiondef(oid) into code,definition from pg_proc where oid=to_regprocedure(r.signature)
      and not has_function_privilege('anon',oid,'execute');
    if code is null then raise exception 'Check prerequisites for %',r.signature;end if;
    if md5(code)<>r.expected then
      original:=code;
      for i in 1..cardinality(r.old_text) loop
        if position(r.new_text[i] in code)=0 then raise exception 'Unrecognized procedure %',r.signature;end if;
        original:=replace(original,r.new_text[i],r.old_text[i]);
      end loop;
      if md5(original)<>r.expected then raise exception 'Check current version of %',r.signature;end if;
      continue;
    end if;
    for i in 1..cardinality(r.old_text) loop
      if (length(code)-length(replace(code,r.old_text[i],'')))<>length(r.old_text[i]) then
        raise exception 'Check fragment % of %',i,r.signature;
      end if;
      definition:=replace(definition,r.old_text[i],r.new_text[i]);
    end loop;
    execute definition;
  end loop;
end $patch$;
notify pgrst,'reload schema';
commit;
