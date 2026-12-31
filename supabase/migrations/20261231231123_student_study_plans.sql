-- Private student plans. Apply after individual pacing. No backfill or course copies.
begin;
set local lock_timeout='3s';

create table if not exists zion_study.study_plans (
  pupil uuid primary key references public.students(id) on delete cascade,
  revision bigint not null default 0 check (revision>=0),
  focus jsonb check (focus is null or (jsonb_typeof(focus)='object' and octet_length(focus::text)<=4096)),
  questions jsonb not null default '[]' check (jsonb_array_length(questions)<=20 and octet_length(questions::text)<=32768),
  recent jsonb not null default '[]' check (jsonb_array_length(recent)<=5 and octet_length(recent::text)<=20480)
);
alter table zion_study.study_plans enable row level security;
revoke all on zion_study.study_plans from public,anon,authenticated;

-- Only the existing school's authenticated procedure can call this function.
-- It supplies the pupil from the approved login, never from a request field.
create or replace function zion_study.study_plan(p uuid, a jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $plan$
declare
  r zion_study.study_plans%rowtype;
  action text:=a->>'action';
  day date:=(current_timestamp at time zone 'America/Chicago')::date;
  q jsonb; idx integer; source jsonb; en uuid; n int;
  wording text:=btrim(a->>'text'); goal text:=btrim(a->>'goal'); step text:=btrim(a->>'step');
  note text:=btrim(a->>'note'); decision text:=a->>'decision'; moment text:=a->>'when';
begin
  if p is null then raise exception 'Student access required.' using errcode='42501';end if;
  if (jsonb_typeof(a)='object' and octet_length(a::text)<=8192
      and action in ('read','ask','edit','remove','set','reflect','clearRecent')) is not true then
    raise exception 'Check the study plan request.' using errcode='22023';
  end if;
  if action='read' then
    select * into r from zion_study.study_plans where pupil=p;
  else
    -- Serialize first saves as well as edits. Failed writes roll back the insert.
    insert into zion_study.study_plans(pupil) values(p) on conflict(pupil) do nothing;
    select * into r from zion_study.study_plans where pupil=p for update;
    if a->'version' is distinct from to_jsonb(r.revision) then
      raise exception 'Your notebook has changed. Copy any new writing, then close this window and reopen your notebook.' using errcode='40001';
    end if;

    if action in ('edit','remove') or (action='set' and a->>'question' is not null) then
      select item,(pos-1)::int into q,idx from jsonb_array_elements(r.questions) with ordinality as x(item,pos)
        where item->>'id'=a->>'question';
      if not found then raise exception 'Choose a saved question.' using errcode='22023';end if;
    end if;
    -- A new reference must be a current, reachable part in this student's class.
    -- Older questions survive a pause. A reference never authorizes a lesson read or save.
    if action in ('ask','set') and (a->>'enrollment' is not null or a->>'number' is not null) then
      begin
        en:=(a->>'enrollment')::uuid; n:=(a->>'number')::int;
      exception when invalid_text_representation or numeric_value_out_of_range then
        raise exception 'Choose an open lesson.' using errcode='22023';
      end;
      if q is not null or not exists(
        select from public.gradebook_enrollments e
        join zion_study.releases rel on rel.course=e.course_id
        left join zion_study.individual_releases ir on ir.course=e.course_id and ir.enrollment=e.id
        where e.student_id=p and e.id=en and n between 1 and zion_study.open_parts(rel.through_part,ir.through_part)
          and not exists(select from generate_series(1,n-1) t(k) where not exists(
            select from zion_study.work w where w.scope=en and w.part=t.k and w.pupil=p and w.course=e.course_id
              and w.body->>'state' in ('submitted','reviewed')))
      ) then raise exception 'Choose an open lesson.' using errcode='42501';end if;
      source:=jsonb_build_object('enrollment',en,'number',n);
    end if;

    if action in ('ask','edit') then
      if (jsonb_typeof(a->'text')='string' and length(wording) between 1 and 240 and wording ~ '[^[:space:]]') is not true then
        raise exception 'Write a question in 240 characters or fewer.' using errcode='22023';
      end if;
      if action='ask' then
        if jsonb_array_length(r.questions)>=20 then
          raise exception 'You have 20 questions. Keep a copy of one and remove it to make room.' using errcode='22023';
        end if;
        q:=jsonb_build_object('id',gen_random_uuid(),'text',wording,'date',day,'source',source);
        r.questions:=jsonb_build_array(q)||r.questions;
      else
        r.questions:=jsonb_set(r.questions,array[idx::text,'text'],to_jsonb(wording));
      end if;
    elsif action='remove' then
      if r.focus->>'question'=q->>'id' then
        raise exception 'This question is part of your plan. Finish or change the plan first.' using errcode='22023';
      end if;
      r.questions:=r.questions-idx;
    elsif action='set' then
      if (jsonb_typeof(a->'goal')='string' and length(goal) between 1 and 180 and goal ~ '[^[:space:]]'
          and jsonb_typeof(a->'step')='string' and length(step) between 1 and 180 and step ~ '[^[:space:]]'
          and moment in ('start','break','later')) is not true then
        raise exception 'Choose when to start and add a goal and a next step, up to 180 characters each.' using errcode='22023';
      end if;
      r.focus:=jsonb_build_object('goal',goal,'step',step,'when',moment,'date',day,'source',source,'question',q->'id');
    elsif action='reflect' then
      if r.focus is null or (decision in ('met','continue','change','pause')
          and jsonb_typeof(a->'note')='string' and length(note)<=240) is not true then
        raise exception 'Choose what to do with your plan. A short note is optional.' using errcode='22023';
      end if;
      r.recent:=jsonb_build_array(jsonb_build_object('goal',r.focus->'goal','step',r.focus->'step','started',r.focus->'date',
        'date',day,'decision',decision,'note',note)) || (r.recent-4);
      if decision in ('met','pause') then
        r.focus:=null;
      elsif decision='change' then
        if (jsonb_typeof(a->'step')='string' and length(step) between 1 and 180 and step ~ '[^[:space:]]') is not true then
          raise exception 'Add a new step in 180 characters or fewer.' using errcode='22023';
        end if;
        r.focus:=r.focus||jsonb_build_object('step',step,'date',day);
      end if;
    elsif action='clearRecent' then
      r.recent:='[]';
    end if;
    update zion_study.study_plans set focus=r.focus,questions=r.questions,recent=r.recent,revision=r.revision+1
      where pupil=p returning * into r;
  end if;
  return jsonb_build_object('version',coalesce(r.revision,0),'focus',r.focus,
    'questions',coalesce(r.questions,'[]'),'recent',coalesce(r.recent,'[]'));
end $plan$;
revoke all on function zion_study.study_plan(uuid,jsonb) from public,anon,authenticated;

-- Change only the session capability and dispatch, after existing identity checks.
-- Abort for any other installed RPC body. Preserve all grants, defaults and search path.
do $install$
declare
  def text; body text; prior text := $before$  if op='session' then return jsonb_build_object('staff',is_staff,'name',person,'admin',actor_role='admin','id',actor);end if;$before$;
  replacement text := $after$  if op='session' then return jsonb_build_object('staff',is_staff,'name',person,'admin',actor_role='admin','id',actor,'studyPlan',pupil_id is not null and not is_staff);end if;
  if op='studyPlan' then
    if is_staff or pupil_id is null then raise exception 'Student access required.' using errcode='42501';end if;
    return zion_study.study_plan(pupil_id,args);
  end if;$after$;
begin
  select pg_get_functiondef(oid),prosrc into def,body from pg_proc
    where oid='public.zion_study(text,jsonb)'::regprocedure and prosecdef
    and has_function_privilege('authenticated',oid,'execute') and not has_function_privilege('anon',oid,'execute');
  if body is null or md5(replace(body,replacement,prior))<>'842b854777f48c0db8a76c82ce211803' then
    raise exception 'Check the installed individual pacing release before proceeding.';
  end if;
  if position(replacement in body)>0 then return;end if;
  if position(prior in body)=0 then raise exception 'Cannot find the expected school session.';end if;
  execute replace(def,prior,replacement);
end $install$;
commit;
