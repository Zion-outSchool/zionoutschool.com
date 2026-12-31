-- Optional Words Worth Keeping pilot. No activation, grade, assignment or student data on installation.
begin;
set local lock_timeout='3s';
create schema wwk;
revoke all on schema wwk from public,anon,authenticated;
create table wwk.classes(
 course uuid primary key references public.gradebook_courses(id) on delete cascade,
 bank jsonb, connected boolean not null default false, enabled_by uuid not null, added timestamptz not null default now()
);
create table wwk.tasks(
 code text primary key, unit int not null, title text not null, category text, points int, follows text
);
insert into wwk.tasks values ('R',0,'First reading',null,null,null),
 ('E1',4,'Investigation 1 · The trumpet','Scripture investigations',10,'Q2'),
 ('E2',8,'Investigation 2 · The tablets','Scripture investigations',10,'Q4'),
 ('C1',8,'Conversation 1','Conversations',10,'E2');
insert into wwk.tasks select 'P'||n,n,'Unit '||n||' · Corrected work','Corrected practice',2,null from generate_series(1,11)n
 union all select 'T'||n,n,'Unit '||n||' · Participation','Participation',10,null from generate_series(1,11)n
 union all select 'Q'||n,2*n,'Quiz '||n,'Quizzes',10,null from generate_series(1,5)n;
create table wwk.links(
 course uuid not null references wwk.classes on delete cascade, code text not null references wwk.tasks,
 assignment uuid not null unique, primary key(course,code),
 foreign key(assignment,course) references public.gradebook_assignments(id,course_id) on delete cascade
);
create table wwk.work(
 enrollment uuid not null, course uuid not null references wwk.classes on delete cascade,
 code text not null references wwk.tasks, version int not null, doc jsonb not null,
 changed timestamptz not null default now(), mark_time timestamptz,
 primary key(enrollment,code),
 foreign key(enrollment,course) references public.gradebook_enrollments(id,course_id) on delete cascade
);
create index wwk_work_course on wwk.work(course);
create table wwk.history(
 enrollment uuid not null, code text not null, version int not null,
 actor uuid not null, action text not null, stamp timestamptz not null default now(), snapshot jsonb not null,
 primary key(enrollment,code,version), foreign key(enrollment,code) references wwk.work on delete cascade
);
create table wwk.observations(
 enrollment uuid not null, course uuid not null references wwk.classes on delete cascade,
 skill text not null, seq integer not null, teacher uuid not null,
 observed date not null, evidence text not null, sample text not null, tool text not null,
 level integer check(level between 0 and 3), anchor date, due date, step text not null,
 primary key (enrollment,skill,seq),
 foreign key(enrollment,course) references public.gradebook_enrollments(id,course_id) on delete cascade
);
create index wwk_observe_course on wwk.observations(course);
alter table wwk.classes enable row level security;
alter table wwk.tasks enable row level security;
alter table wwk.links enable row level security;
alter table wwk.work enable row level security;
alter table wwk.history enable row level security;
alter table wwk.observations enable row level security;
revoke all on all tables in schema wwk from public,anon,authenticated;

create function wwk.weights() returns jsonb language sql immutable set search_path='' as $$
 select '{"Corrected practice":20,"Quizzes":20,"Scripture investigations":35,"Conversations":15,"Participation":10}'::jsonb
$$;
create function wwk.ready(c uuid) returns boolean language sql stable set search_path='' as $$
 select coalesce((select k.connected and g.categories=wwk.weights() and g.weighting='weighted' and not g.missing_is_zero
   and (select count(*) from public.gradebook_assignments where course_id=c)=30
   and (select count(*) from wwk.links l join wwk.tasks t using(code)
        join public.gradebook_assignments a on a.id=l.assignment
        where l.course=c and a.title=t.title and a.category=t.category and a.points=t.points and a.rubric='{}')=30
   from public.gradebook_courses g join wwk.classes k on k.course=g.id where g.id=c),false)
$$;
create function wwk.minpart(u int) returns int language sql immutable set search_path='' as $$
 select case when u=0 then 1 else least(44,4*u+4) end
$$;
-- The task list is derived from current records. No read receipts or notifications for every lesson page.
create function wwk.inbox(c uuid) returns table(learner uuid,item text,action text,since date)
language sql stable set search_path='' as $$
 with roster as (
  select e.id, r.through_part from public.gradebook_enrollments e join wwk.classes k on k.course=e.course_id
  join zion_study.releases r on r.course=k.course where e.course_id=c and r.through_part>0
   and not exists(select from public.gradebook_final_courses f where f.enrollment_id=e.id)
 ), latest as (
  select distinct on(o.enrollment,o.skill) o.* from wwk.observations o join roster e on e.id=o.enrollment
  where o.course=c order by o.enrollment,o.skill,o.seq desc
 ), jobs as (
  select e.id,t.code,
    case when w.doc->>'request'='help' then 'Help'
      when w.doc->>'state'='submitted' then 'Review'
      when w.doc->>'state'='approved' and t.code<>'R' and not (w.doc ? 'filed') then 'Post'
      when w.doc->>'state'='hold' then 'Arrange another opportunity'
      when w.doc->>'state'='live' then 'Meet'
      when w.doc->>'state'='posted' and not (w.doc ? 'filed') and (m.updated_at is distinct from w.mark_time or m.state is distinct from 'scored'
          or m.score is distinct from (w.doc->>'score')::numeric) then 'Check gradebook'
      when w.code is null and t.code='R'
        and not exists(select from zion_study.work already where already.scope=e.id)
        and not exists(select from wwk.work begun where begun.enrollment=e.id)
        and exists(select from public.gradebook_enrollments first_day join zion_study.logins l on l.student=first_day.student_id
                   join auth.users u on u.id=l.account where first_day.id=e.id and l.enabled and u.email_confirmed_at is not null)
        then 'Invite first reading'
      when w.code is null and t.code='P11' and exists(select from wwk.work q5 where q5.enrollment=e.id and q5.code='Q5' and q5.doc->>'state' in ('approved','posted')) then 'Release'
      when w.code is null and t.code='T11' and exists(select from wwk.work done11 where done11.enrollment=e.id and done11.code='P11' and done11.doc->>'state' in ('submitted','approved','posted')) then 'Confirm effort'
      when w.code is null and t.unit between 1 and 10 and (
        (t.follows is null and p.body->>'state' in ('submitted','reviewed'))
        or (t.follows is not null and before_it.doc->>'state' in ('approved','posted')))
        then case left(t.code,1) when 'P' then 'Choose work' when 'T' then 'Confirm effort' when 'C' then 'Meet' else 'Release' end
      end as why,
    (coalesce(w.changed,before_it.changed,p.updated) at time zone 'America/Chicago')::date as stamp
   from roster e join wwk.tasks t on wwk.minpart(t.unit)<=e.through_part
   left join wwk.work w on w.enrollment=e.id and w.code=t.code
   left join wwk.links l on l.course=c and l.code=t.code
   left join public.gradebook_marks m on m.enrollment_id=e.id and m.assignment_id=l.assignment
   left join wwk.work before_it on before_it.enrollment=e.id and before_it.code=t.follows
   left join zion_study.work p on p.scope=e.id and p.part=wwk.minpart(t.unit) and p.course=c
 )
 select id,code,why,stamp from jobs where why is not null
 union all select enrollment,skill,'Revisit',due from latest where due<=(now() at time zone 'America/Chicago')::date
$$;
-- Only this entry point may consult the private roster, task keys, and gradebook together.
create function wwk.request(op text,args jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); staff boolean; who uuid; e uuid; c uuid; part_limit int; g public.gradebook_courses;
 k wwk.classes; t wwk.tasks; a uuid; m public.gradebook_marks; w wwk.work; prev wwk.observations;
 code_in text:=args->>'code'; kind text:=left(code_in,1); d jsonb; scores jsonb; responses jsonb;
 form text; note text:=btrim(coalesce(args->>'note','')); st text; points numeric; total numeric; rowcount int;
 bank jsonb; q text; v int; answer jsonb; old_score numeric; active boolean;
 today date:=(now() at time zone 'America/Chicago')::date; obs date; anchor_day date; follow date;
 skill_name text; rating int; sample_in text; step_in text; help_in text; packet jsonb;
begin
 if actor is null then raise exception 'Sign in first.' using errcode='42501';end if;
 staff:=(public.zion_study('session','{}')->>'staff')::boolean;
 if staff is not true then
   select student into who from zion_study.logins where account=actor and enabled;
   if who is null then raise exception 'No access.' using errcode='42501';end if;
 end if;
 if op in ('inbox','count') and staff then
   select case when op='count' then to_jsonb(count(*)) else
     coalesce(jsonb_agg(jsonb_build_object('course',k1.course,'id',b.learner,'name',concat_ws(' ',coalesce(nullif(s.preferred_name,''),s.first_name),s.last_name),
      'code',b.item,'action',b.action,'since',b.since) order by case b.action when 'Help' then 0 when 'Review' then 1 when 'Revisit' then 2 else 3 end,b.since,s.last_name,b.item),'[]') end
   into answer from wwk.classes k1 cross join lateral wwk.inbox(k1.course) b
    join public.gradebook_enrollments en on en.id=b.learner join public.students s on s.id=en.student_id
    where public.gradebook_can_manage(k1.course);
   return answer;
 end if;
 if op='mine' and not staff then
   return coalesce((select jsonb_agg(jsonb_build_object('id',en.id,'course',en.course_id,'name',gc.name,'term',gc.term,
     'open',(select count(*) from wwk.work x join wwk.tasks tt using(code) where x.enrollment=en.id
      and wwk.minpart(tt.unit)<=rl.through_part and x.doc->>'state' in ('open','revise','live'))))
     from public.gradebook_enrollments en join wwk.classes cl on cl.course=en.course_id
     join public.gradebook_courses gc on gc.id=cl.course join zion_study.releases rl on rl.course=cl.course
     where en.student_id=who and rl.through_part>0),'[]');
 end if;
 c:=(args->>'course')::uuid; e:=(args->>'id')::uuid;
 if staff then
   if public.gradebook_can_manage(c) is not true then raise exception 'No access.' using errcode='42501';end if;
   if op in ('setup','post','enable','bank') then
     select * into g from public.gradebook_courses where id=c for update;
   else select * into g from public.gradebook_courses where id=c for share;end if;
   if g.id is null or public.gradebook_can_manage(c) is not true then raise exception 'No access.' using errcode='42501';end if;
 elsif op not in ('read','save','submit','help','start') or op is null then raise exception 'No access.' using errcode='42501';end if;
 select through_part into part_limit from zion_study.releases where course=c for share;
 if coalesce(part_limit,0)=0 then raise exception 'Release the course first.' using errcode='42501';end if;
 select * into k from wwk.classes where course=c;
 if op='class' and staff then
   return jsonb_build_object('enabled',k.course is not null,'digital',k.bank is not null,'connected',k.connected,'ready',wwk.ready(c),
    'empty',not exists (select from public.gradebook_assignments where course_id=c),'weights',wwk.weights(),
    'students',coalesce((select jsonb_agg(jsonb_build_object('id',en.id,'name',concat_ws(' ',coalesce(nullif(s.preferred_name,''),s.first_name),s.last_name),
       'closed',exists(select from public.gradebook_final_courses f where f.enrollment_id=en.id)) order by s.last_name,s.first_name)
      from public.gradebook_enrollments en join public.students s on s.id=en.student_id where en.course_id=c),'[]'));
 end if;
 if op='enable' and staff and args->'confirm'='true' then
   insert into wwk.classes(course,enabled_by) values(c,actor) on conflict do nothing;return 'true';
 end if;
 if k.course is null then raise exception 'Activate assessments for this class first.' using errcode='42501';end if;
 if op='bank' and staff then
   bank:=args->'bank';
   if jsonb_typeof(bank) is distinct from 'object' or octet_length(bank::text)>100000 or bank->>'edition' is distinct from 'WWK-11-1'
    then raise exception 'Use the WWK teacher import file.';end if;
   for q in select 'Q'||i||f from generate_series(1,5)i cross join unnest(array['A','B'])f loop
     packet:=bank->q;
     if jsonb_typeof(packet->'items') is distinct from 'array' or jsonb_typeof(packet->'key') is distinct from 'array'
        or jsonb_array_length(packet->'items')<>5 or jsonb_array_length(packet->'key')<>5
        or exists(select from jsonb_array_elements((packet->'items')||(packet->'key')) z
           where jsonb_typeof(z)<>'string' or length(btrim(z#>>'{}')) not between 1 and 1200)
       then raise exception 'A quiz form is incomplete.';end if;
   end loop;
   if k.bank is not null then raise exception 'This course already has its quiz forms.';end if;
   update wwk.classes set bank=args->'bank' where course=c;return 'true';
 end if;
 if op='setup' and staff and args->'confirm'='true' then
   if k.connected or exists(select from public.gradebook_assignments where course_id=c)
     or exists(select from public.gradebook_final_courses where course_id=c)
      then raise exception 'Use an empty, unfinalized WWK gradebook. Existing work was left alone.';end if;
   update public.gradebook_courses set weighting='weighted',categories=wwk.weights(),missing_is_zero=false where id=c;
   for t in select * from wwk.tasks tt where tt.points is not null order by unit,code loop
     insert into public.gradebook_assignments(course_id,title,category,points) values(c,t.title,t.category,t.points) returning id into a;
     insert into wwk.links values(c,t.code,a);
   end loop;
   update wwk.classes set connected=true where course=c;return 'true';
 end if;
 if staff and op<>'read' then
   select student_id into who from public.gradebook_enrollments where id=e and course_id=c for update;
 else
   select student_id into who from public.gradebook_enrollments where id=e and course_id=c and (staff or student_id=who) for share;
 end if;
 if who is null then raise exception 'No access.' using errcode='42501';end if;
 active:=not exists(select from public.gradebook_final_courses where enrollment_id=e);
 if op='read' then
   return jsonb_build_object('today',today,'active',active,'through',part_limit,
    'work',coalesce((select jsonb_object_agg(x.code,
      (case when staff and (x.doc->>'state' in ('open','revise','hold') or x.doc->'oral'='true'::jsonb)
        then x.doc-'responses'-'first' else x.doc end)
      ||jsonb_build_object('version',x.version,'changed',x.changed)
      ||case when staff and x.mark_time is not null then jsonb_build_object('conflict', not exists(
        select from wwk.links ll join public.gradebook_marks mm on mm.assignment_id=ll.assignment
        where ll.code=x.code and ll.course=c and mm.enrollment_id=e and mm.updated_at=x.mark_time
          and mm.state='scored' and mm.score=(x.doc->>'posted')::numeric)) else '{}'::jsonb end
      ||case when staff and left(x.code,1)='Q' then jsonb_build_object('key',k.bank->(x.code||(x.doc->>'form'))->'key') else '{}'::jsonb end)
      from wwk.work x join wwk.tasks tt using(code) where x.enrollment=e and wwk.minpart(tt.unit)<=part_limit),'{}'),
    'log',coalesce((select jsonb_agg(to_jsonb(o)-'teacher'-'enrollment'-'course' order by observed desc,seq desc) from wwk.observations o
      where o.enrollment=e and (staff or o.skill<>'Initiative')),'[]'));
 end if;
 if not active then raise exception 'This grade is finalized.';end if;
 if op='observe' and staff then
   skill_name:=btrim(args->>'skill'); sample_in:=btrim(args->>'sample');step_in:=btrim(args->>'step');
   help_in:=args->>'tool'; obs:=coalesce((args->>'date')::date,today); rating:=(args->>'level')::integer;
   select * into prev from wwk.observations where enrollment=e and skill=skill_name order by seq desc limit 1;
   if coalesce(prev.seq,0) is distinct from (args->>'seq')::int then raise exception 'Evidence changed. Reopen this skill.' using errcode='40001';end if;
   if coalesce(length(skill_name),0) not between 2 and 100 or obs>today or obs<prev.observed
     or coalesce(length(sample_in),0) not between 2 and 180 or length(note) not between 3 and 800
     or coalesce(length(step_in),0) not between 2 and 240 or coalesce(help_in,'') not in ('Student','Teacher','Together','None')
     or (skill_name<>'Initiative' and coalesce(rating,-1) not in (0,1,2))
     then raise exception 'Check date, skill, sample, first move, support and next step.';end if;
   if skill_name='Initiative' then rating:=null;
   elsif rating=2 then
     if args->'fresh' is distinct from 'true'::jsonb or exists(
       select from wwk.observations where enrollment=e and skill=skill_name and lower(sample)=lower(sample_in) and level>=2)
       then raise exception 'Use a fresh sample. Repeating an answer cannot establish independence.';end if;
     anchor_day:=coalesce(prev.anchor,obs);
     if obs>=anchor_day+7 and (prev.level=3 or args->'changed'='true'::jsonb) then rating:=3;end if;
     follow:=case when prev.anchor is null then obs+1 when obs<anchor_day+7 then anchor_day+7
       when rating<3 then obs+1 when obs<anchor_day+21 then anchor_day+21 when obs<anchor_day+56 then anchor_day+56 end;
   else follow:=obs+1;
   end if;
   insert into wwk.observations values(e,c,skill_name,coalesce(prev.seq,0)+1,actor,obs,note,sample_in,help_in,rating,anchor_day,follow,step_in);
   return jsonb_build_object('level',rating,'due',follow);
 end if;
 select * into t from wwk.tasks where code=code_in and wwk.minpart(unit)<=part_limit;
 if t.code is null then raise exception 'Check the task or released units.' using errcode='42501';end if;
 -- Serialize new and existing drafts. No blind update after a stale page or a second browser.
 perform pg_advisory_xact_lock(hashtextextended(e::text||code_in,0));
 select * into w from wwk.work where enrollment=e and code=code_in for update;
 v:=coalesce(w.version,0);
 if (args->>'version')::int is distinct from v then
   raise exception 'This work changed elsewhere. Copy any unsaved words and reopen it.' using errcode='40001';end if;
 d:=coalesce(w.doc,'{}');st:=coalesce(d->>'state','new');
 if length(note)>1200 then raise exception 'Keep the note within 1200 characters.';end if;
 if staff and op='release' and (kind in ('R','Q','E','C') or code_in='P11') and
    (st='new' or (kind='Q' and st in ('approved','posted','hold'))) then
   form:=case when kind='Q' then args->>'form' else 'A' end;
   if coalesce(form,'') not in ('A','B') then raise exception 'Choose one form.';end if;
   if kind='R' and length(note)<3 then raise exception 'Supply a short passage or reference.';end if;
   if st<>'new' then
     if d->>'form'=form or d ? 'prior' or d ? 'replaced' or length(note)<3
       then raise exception 'Document the repair and use the one remaining fresh form.';end if;
     if st<>'hold' then
       d:=jsonb_build_object('prior',d-'items'-'prior','previous',d->'score','posted',d->'posted');
     else d:=jsonb_build_object('replaced',d->>'form');end if;
   end if;
   d:=d||jsonb_build_object('state',case when kind='C' then 'live' else 'open' end,'form',form,
     'invitation',note,'released',today,'responses','[]'::jsonb,
     'items',case when kind='Q' then k.bank->(code_in||form)->'items' end);
 elsif not staff and op='help' and st in ('open','revise','live') then
   d:=d||jsonb_build_object('request','help');
 elsif staff and op='reply' and d->>'request'='help' and length(note)>0 then
   d:=(d-'request')||jsonb_build_object('reply',note);
 elsif not staff and op in ('start','save','submit') and st in ('open','revise') and (kind in ('R','Q','E') or code_in='P11') then
   responses:=args->'responses';rowcount:=case when kind='R' then 2 when code_in='P11' then 3 when kind='E' then 6 else 5 end;
   if jsonb_typeof(responses) is distinct from 'array' or jsonb_array_length(responses)<>rowcount
      or exists(select from jsonb_array_elements(responses) z where jsonb_typeof(z)<>'string' or length(z#>>'{}')>3000)
     then raise exception 'Check the response fields.';end if;
   if kind='E' and d ? 'first' then responses:=jsonb_set(responses,'{0}',d->'first');end if;
   if op='start' then
     if kind<>'E' or d ? 'first' or length(btrim(responses->>0))=0 then raise exception 'Keep your first idea first.';end if;
     d:=d||jsonb_build_object('first',responses->>0);
   end if;
   if op='submit' then
     if (kind='E' and not (d ? 'first')) or exists(select from jsonb_array_elements_text(responses) z where length(btrim(z))=0)
       then raise exception 'Finish each part or arrange to show your teacher another way.';end if;
     d:=(d-'request')||jsonb_build_object('state','submitted','submitted',today);
   end if;
   d:=d||jsonb_build_object('responses',responses);
 elsif staff and op='return' and st='submitted' and (kind in ('E','R') or code_in='P11') and length(note)>0 then
   d:=d||jsonb_build_object('state','revise','feedback',note);
 elsif staff and op='replace' and kind='Q' and st='hold' and d ? 'replaced' and length(note)>2 then
   d:=jsonb_build_object('replaced','Both','form','Paper','invitation',note,'state','open','released',today);
 elsif staff and op='hold' and st in ('submitted','open','revise') and kind='Q' and length(note)>0 then
   -- An inaccessible sitting is never scored. Preserve any valid first score.
   if d ? 'prior' then
     d:=(d->'prior')||jsonb_build_object('replaced',d->>'form','access',note);
   else d:=(d-'request')||jsonb_build_object('state','hold','access',note);end if;
 elsif staff and op='review' and (
   ((kind in ('R','Q','E') or code_in='P11') and (st='submitted' or (st in ('open','revise') and args->'oral'='true'::jsonb)))
   or (kind in ('P','T','C') and st in ('new','live','approved','posted'))) then
   if length(note)<3 then raise exception 'Add a specific observation or next step for this learner.';end if;
   if st in ('open','revise') then d:=(d-'first')||jsonb_build_object('responses','[]'::jsonb);end if;
   if kind='R' then
     d:=(d-'request')||jsonb_build_object('state','seen','feedback',note,'reviewed',today);
   else
     scores:=args->'ratings';
     if jsonb_typeof(scores) is distinct from 'array' or jsonb_array_length(scores)<>(case kind when 'P' then 2 when 'T' then 1 else 5 end)
       or exists(select from jsonb_array_elements_text(scores) z where z is null or z !~ (case kind when 'P' then '^[01]$' when 'T' then '^(0|5|10)$' else '^[012]$' end))
       then raise exception 'Complete each rubric decision. Leave missing work pending.';end if;
     select sum(z::int) into points from jsonb_array_elements_text(scores) z;
     if kind='T' and points<10 and (args->'followed' is distinct from 'true'::jsonb or length(note)<12)
       then raise exception 'Hear the learner and document the support and follow-up first.';end if;
     total:=case when kind='Q' and d ? 'previous' then (points+(d->>'previous')::numeric)/2 else points end;
     d:=(d-'request'-'filed')||jsonb_build_object('state','approved','feedback',note,'reviewed',today,
       'ratings',scores,'attempt',points,'score',total,'oral',args->'oral'='true'::jsonb);
   end if;
 elsif staff and op='file' and st in ('approved','posted') and args->'confirm'='true'::jsonb then
   d:=d||jsonb_build_object('filed',today);
 elsif staff and op='post' and st='approved' and t.points is not null and args->'confirm'='true'::jsonb then
   if not wwk.ready(c) or (args->>'score')::numeric is distinct from (d->>'score')::numeric
     then raise exception 'Check gradebook setup, categories, assignments and preview. No grade was sent.';end if;
   select assignment into a from wwk.links where course=c and code=code_in;
   select * into m from public.gradebook_marks where enrollment_id=e and assignment_id=a for update;
   if m.updated_at is distinct from w.mark_time or (m.updated_at is not null and
     (m.state<>'scored' or m.score is distinct from (d->>'posted')::numeric))
     then raise exception 'The gradebook changed independently. Review that score in Gradebook. No overwrite.';end if;
   perform public.gradebook_save_marks(c,jsonb_build_array(jsonb_build_object('assignment_id',a,
     'enrollment_id',e,'state','scored','score',d->'score','updated_at',w.mark_time,'rubric_scores','{}'::jsonb,
     'private_note',coalesce(m.private_note,''),'family_feedback',coalesce(m.family_feedback,''))));
   select updated_at into w.mark_time from public.gradebook_marks where enrollment_id=e and assignment_id=a;
   d:=(d-'filed')||jsonb_build_object('state','posted','posted',d->'score','postedOn',today);
 else raise exception 'Check permission, task stage and required feedback.' using errcode='42501';end if;
 insert into wwk.work(enrollment,course,code,version,doc,mark_time) values(e,c,code_in,v+1,d,w.mark_time)
   on conflict(enrollment,code) do update set doc=excluded.doc,version=excluded.version,changed=now(),mark_time=excluded.mark_time;
 if op<>'save' then insert into wwk.history values(e,code_in,v+1,actor,op,now(),d);end if;
 return jsonb_build_object('version',v+1,'state',d->'state','score',d->'score');
end $$;
revoke all on all functions in schema wwk from public,anon,authenticated;
grant usage on schema wwk to authenticated;
grant execute on function wwk.request(text,jsonb) to authenticated;
create function public.zion_wwk(op text,args jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$
  select wwk.request(op,args)
$$;
revoke all on function public.zion_wwk(text,jsonb) from public,anon;
grant execute on function public.zion_wwk(text,jsonb) to authenticated;
commit;
