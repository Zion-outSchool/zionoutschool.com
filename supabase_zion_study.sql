-- ZION learning, release 1. Run once after the family portal and gradebook.
-- No changes to existing classroom, account or grade records.
begin;
set local lock_timeout = '3s';
create schema zion_study;
revoke all on schema zion_study from public, anon, authenticated;
create table zion_study.logins (
  account uuid primary key references auth.users(id) on delete cascade,
  student uuid not null unique references public.students(id) on delete cascade,
  approved_email text not null unique check(approved_email=lower(btrim(approved_email))),
  enabled boolean not null default true,
  linked_by uuid references auth.users(id) on delete set null,
  linked_at timestamptz not null default now()
);
create table zion_study.releases (
  course uuid primary key references public.gradebook_courses(id) on delete cascade,
  through_part int not null check (through_part between 0 and 8),
  changed_at timestamptz not null default now()
);
-- For real coursework the key is an enrollment. For the separate staff rehearsal it is the teacher's own ID.
create table zion_study.work (
  scope uuid not null, part int not null check (part between 1 and 8),
  enrollment uuid references public.gradebook_enrollments(id) on delete cascade,
  pupil uuid references public.students(id) on delete cascade,
  course uuid references public.gradebook_courses(id) on delete cascade,
  trial uuid references auth.users(id) on delete cascade,
  constraint identity_scope check ((trial is not null and scope=trial and enrollment is null and pupil is null and course is null)
    or (trial is null and enrollment is not null and scope=enrollment and pupil is not null and course is not null)),
  revision integer not null default 1, body jsonb not null, updated timestamptz not null default now(),
  primary key(scope,part)
);
create table zion_study.notebook (
  scope uuid not null, part int not null, author uuid references auth.users(id) on delete cascade,
  entry text not null check (length(entry)<=5000), primary key(scope,part,author),
  foreign key(scope,part) references zion_study.work(scope,part) on delete cascade
);
create table zion_study.reviews (
  scope uuid not null, part int not null, revision integer not null, reviewer uuid references auth.users(id) on delete set null,
  decision jsonb not null, reviewed_at timestamptz not null default now(),
  primary key(scope,part,revision), foreign key(scope,part) references zion_study.work(scope,part) on delete cascade
);
alter table zion_study.logins enable row level security;
alter table zion_study.releases enable row level security;
alter table zion_study.work enable row level security;
alter table zion_study.notebook enable row level security;
alter table zion_study.reviews enable row level security;
revoke all on all tables in schema zion_study from public, anon, authenticated;
create function public.zion_study_invitation(actor uuid, pupil uuid, address text, account_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  account_row auth.users;
  old_link zion_study.logins;
  email_key text := lower(btrim(address));
begin
  if not exists(select 1 from public.portal_users p join auth.users a on a.id=p.id
    where p.id=actor and p.role='admin' and p.active and a.email_confirmed_at is not null)
    then raise exception 'Verified administrator required.' using errcode='42501'; end if;
  if email_key is null or email_key !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or length(email_key)>254
    then raise exception 'Check the student email.' using errcode='22023'; end if;
  perform 1 from public.students where id=pupil for update;
  if not found then raise exception 'Choose a current student.' using errcode='22023'; end if;
  select * into account_row from auth.users where lower(email)=email_key for update;
  if exists(select from public.portal_users where id=account_row.id) then
    raise exception 'An adult account uses this email.' using errcode='22023'; end if;
  select * into old_link from zion_study.logins where student=pupil;
  if (old_link.student is not null and (old_link.approved_email<>email_key or not old_link.enabled
       or old_link.account is distinct from account_row.id))
     or exists(select 1 from zion_study.logins where (account=account_row.id or approved_email=email_key) and student<>pupil)
    then raise exception 'Check the existing student link before inviting.' using errcode='22023'; end if;
  if account_id is not null then
    if account_row.id is distinct from account_id or (account_row.email_confirmed_at is not null and old_link.account is null) then raise exception 'Invitation changed.' using errcode='22023'; end if;
    insert into zion_study.logins(account,student,approved_email,linked_by)
      values (account_id,pupil,email_key,actor) on conflict (account) do nothing;
    if not exists(select from zion_study.logins where student=pupil and account=account_id and enabled
       and approved_email=email_key) then raise exception 'Student link changed.' using errcode='22023'; end if;
  end if;
  return jsonb_build_object('account',account_row.id,'confirmed',account_row.email_confirmed_at is not null,
                           'linked',old_link.account is not null);
end $$;
revoke all on function public.zion_study_invitation(uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.zion_study_invitation(uuid,uuid,text,uuid) to service_role;

-- Generated from student/explore.js. Tasks have [id, required word count] or [id, answer, choice count].
create function zion_study.pages(n integer) returns jsonb language sql immutable set search_path='' as $$
  select '[[{"need":[],"tasks":[["start",4],["alt",3]]},{"need":[],"tasks":[["observe",1,3]]},{"need":[["cabins",["pine","cedar"]]],"tasks":[["keys",2,3]]},{"need":[],"tasks":[["picture",1,3]]},{"need":[],"tasks":[["sign",2,3]]},{"need":[],"tasks":[["memo",10]]}],[{"need":[],"tasks":[["image",3]]},{"need":[],"tasks":[["switch",0,3]]},{"need":[],"tasks":[["isolate",1,3]]},{"need":[],"tasks":[["line1",4],["line2",4]]}],[{"need":[["wave",["moved"]]],"tasks":[["particle",1,3]]},{"need":[],"tasks":[["buzz",null,3]]},{"need":[["mouth",["hum","close","open"]]],"tasks":[["route",1,3]]},{"need":[],"tasks":[["frame",2,3],["engineer",12]]}],[{"need":[],"tasks":[["outsider",2,4]]},{"need":[["parts",["two","lip","al"]]],"tasks":[["bilabial",1,3]]},{"need":[],"tasks":[["voicing",2,3]]},{"need":[],"tasks":[["biology",0,3]]},{"need":[],"tasks":[["makeword",1],["tongue",0,3]]},{"need":[],"tasks":[["biped",1,3],["field",10]]}],[{"need":[],"tasks":[["pair",1,2]]},{"need":[],"tasks":[["might",0,3]]},{"need":[],"tasks":[["ship",1,3],["sail",1,2]]},{"need":[["build",["valid"]]],"tasks":[["proof",12]]}],[{"need":[],"tasks":[["phon",1,3]]},{"need":[["greek",["0","1","2","3"]]],"tasks":[["meaning",2,3]]},{"need":[],"tasks":[["machine",1,2]]},{"need":[],"tasks":[["find",1,3]]},{"need":[],"tasks":[["flute",1,3]]},{"need":[],"tasks":[["voice",13]]}],[{"need":[],"tasks":[["hum",1,3]]},{"need":[["hebrew",["0","1","2"]]],"tasks":[["final",0,3]]},{"need":[],"tasks":[["history",1,3]]},{"need":[],"tasks":[["ripple",1,3]]},{"need":[],"tasks":[["king",1,3],["firstg",1,3],["firsth",2,3],["twowords",9]]}],[{"need":[],"tasks":[["boundary",1,3]]},{"need":[["code",["valid"]]],"tasks":[["fix",9]]},{"need":[],"tasks":[["transfer",1,3],["test",5]]},{"need":[],"tasks":[["finalsignal",12],["finalair",15],["finalidea",12]]}]]'::jsonb -> (n-1)
$$;

-- Teachers can see checked responses and evidence, never unchecked text or the separate notebook.
create function zion_study.visible(b jsonb) returns jsonb language sql immutable set search_path='' as $$
  select (b - 'fields' - 'returned') || jsonb_build_object('fields',coalesce(
    (select jsonb_object_agg(k,case when b->'evidence'->k ? 'last' then b->'evidence'->k->'last' else 'null'::jsonb end)
       from jsonb_object_keys(b->'fields') k),'{}'::jsonb))
$$;

-- A submission must contain each response, every required activity and a complete check for every page.
create function zion_study.validate_part(n int,b jsonb) returns void language plpgsql set search_path='' as $$
declare
  p jsonb; t jsonb; r jsonb; k text; v jsonb; f jsonb:=b->'fields'; m jsonb:=b->'models';
  i int:=0; a text; j int; d jsonb;
begin
  for p in select jsonb_array_elements(zion_study.pages(n)) loop
    if (b->'checks'->(i::text)) is distinct from 'true'::jsonb then raise exception 'Finish checking every page.' using errcode='22023';end if;
    i:=i+1;
    for t in select jsonb_array_elements(p->'tasks') loop
      k:=t->>0; v:=f->k;
      if v is null or v='null'::jsonb or b->'evidence'->k->'last' is distinct from v
        or b->'evidence'->k->'accepted' is distinct from 'true'::jsonb then
        raise exception 'Check your responses before turning in.' using errcode='22023';end if;
      if jsonb_array_length(t)=3 then
        if jsonb_typeof(v)<>'number' or (f->>k)!~'^[0-9]+$' or (f->>k)::integer >= (t->>2)::integer or (t->>1 is not null and v<>t->1)
          then raise exception 'Recheck your choices.' using errcode='22023';end if;
      else
        a:=lower(btrim(f->>k));
        if jsonb_typeof(v)<>'string' or length(a)>2600 or a='' or a ~ '([[:graph:]])\1{7}'
          or (select count(*) from regexp_matches(a,'[[:alnum:]]+','g')) < (t->>1)::int
          or (k='makeword' and a!~'^bilingual[.!]?$')
          or (k='alt' and a=lower(btrim(f->>'start'))) or (k='line2' and a=lower(btrim(f->>'line1'))) then
          raise exception 'Check the length and wording of each explanation.' using errcode='22023';end if;
      end if;
    end loop;
    for r in select jsonb_array_elements(p->'need') loop
      if (m->(r->>0)->'seen' @> (r->1)) is not true then raise exception 'Complete the activity first.' using errcode='22023'; end if;
    end loop;
  end loop;
  if n=5 then
    d:=m->'build';
    if (d->>'one' in ('b','p','s','t') and d->>'two' in ('b','p','s','t') and d->>'one'<>d->>'two' and d->>'end' in ('in','it','ill')) is not true then
      raise exception 'Check the pair you built.' using errcode='22023';end if;
  elsif n=8 then
    d:=m->'code';
    if (d->>'key' in ('come','wait') and d->>'seq' in ('112','212','121','211') and jsonb_array_length(d->'picks')=3) is not true then
      raise exception 'Complete the bridge test.' using errcode='22023';end if;
    for j in 0..2 loop
      if d->'picks'->>j is distinct from (case when (substr(d->>'seq',j+1,1)='1')=(d->>'key'='come') then 'Come' else 'Wait' end) then
        raise exception 'Check your bridge test.' using errcode='22023';end if;
    end loop;
  end if;
end $$;
revoke all on all functions in schema zion_study from public, anon, authenticated;

create function public.zion_study(op text,args jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid(); pupil_id uuid; actor_role text; person text; is_staff boolean;
  c uuid:=(args->>'course')::uuid; e uuid:=(args->>'enrollment')::uuid;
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
      return jsonb_build_array(jsonb_build_object('id',actor,'name','My practice','term','Staff only','through',8,
        'parts',coalesce((select jsonb_object_agg(part,body||jsonb_build_object('version',revision,'journal',coalesce(z.entry,'')))
        from zion_study.work x left join zion_study.notebook z using(scope,part)
        where x.trial=actor and (z.author=actor or z.author is null)),'{}')));
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('id',en.id,'name',gc.name,'term',gc.term,'through',coalesce(rel.through_part,0),
      'parts',coalesce((select jsonb_object_agg(x.part,x.body||jsonb_build_object('version',x.revision,'journal',coalesce(z.entry,'')))
        from zion_study.work x left join zion_study.notebook z on x.scope=z.scope and x.part=z.part and z.author=actor
        where x.enrollment=en.id and x.pupil=pupil_id and x.course=en.course_id and x.part<=rel.through_part),'{}'))
      order by gc.term desc,gc.name),'[]') into output
      from public.gradebook_enrollments en join public.gradebook_courses gc on en.course_id=gc.id
      left join zion_study.releases rel on rel.course=gc.id where en.student_id=pupil_id;
    return output;
  end if;
  if is_staff and op='courses' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',gc.id,'name',gc.name,'term',gc.term,'through',coalesce(r.through_part,0),
      'linked',r.course is not null) order by gc.term desc,gc.name)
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
  if op in ('release','reports','review') and is_staff then
    test:=coalesce(c=actor,false);
    if not test and (public.gradebook_can_manage(c) is not true or not exists(select from public.gradebook_courses where id=c))
      then raise exception 'Check course access.' using errcode='42501';end if;
    if op='release' and not test and args->>'program'='words-worth-keeping-2027' then
      h:=(args->>'through')::int;
      if h between 0 and 8 then
        insert into zion_study.releases(course,through_part) values(c,h)
        on conflict (course) do update set through_part=excluded.through_part,changed_at=now();
        return 'true';
      end if;
    end if;
    if test then h:=8;else select through_part into h from zion_study.releases where course=c for share;end if;
    if op='reports' then
      if test then return jsonb_build_array(jsonb_build_object('id',actor,'name',person,'through',8,
        'parts',coalesce((select jsonb_object_agg(part,zion_study.visible(body)||jsonb_build_object('version',revision))
          from zion_study.work where trial=actor),'{}')));end if;
      if coalesce(h,0)=0 then return '[]';end if;
      select coalesce(jsonb_agg(jsonb_build_object('id',en.id,'name',concat_ws(' ',coalesce(nullif(s.preferred_name,''),s.first_name),s.last_name),'through',h,
        'parts',coalesce((select jsonb_object_agg(x.part,zion_study.visible(x.body)||jsonb_build_object('version',x.revision))
        from zion_study.work x where x.enrollment=en.id and x.course=c and x.pupil=en.student_id and x.part<=h),'{}'))
        order by s.last_name,s.first_name),'[]') into output
        from public.gradebook_enrollments en join public.students s on en.student_id=s.id where en.course_id=c;
      return output;
    end if;
    if op='review' then
      if test and e=actor then sid:=null;cid:=null;
      elsif not test then
        select en.student_id,en.course_id into sid,cid from public.gradebook_enrollments en where en.id=e and en.course_id=c;
        if not found then raise exception 'Check enrollment.' using errcode='42501';end if;
      else raise exception 'Check enrollment.' using errcode='42501';end if;
    end if;
  elsif op in ('save','recall') then
    test:=is_staff;
    if test and e=actor then h:=8;
    elsif not test then
      select en.student_id,en.course_id,r.through_part into sid,cid,h from public.gradebook_enrollments en
        join zion_study.releases r on r.course=en.course_id where en.student_id=pupil_id and en.id=e for share of r;
    end if;
    if (n between 1 and 8 and n<=h) is not true then raise exception 'Part unavailable.' using errcode='42501';end if;
    if op='save' and n>1 and exists(select 1 from generate_series(1,n-1) t(kp) where not exists(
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
end $$;
revoke all on function public.zion_study(text,jsonb) from public, anon, authenticated;
grant execute on function public.zion_study(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;

