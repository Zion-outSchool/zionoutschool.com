-- Personal vocabulary, independent of lesson state. Requires supabase_zion_study.sql.
begin;
set local lock_timeout = '3s';
create table zion_study.word_journal (
  author uuid not null references auth.users(id) on delete cascade,
  term text not null check (term ~ '^[a-z][a-z0-9-]{0,59}$'),
  note text not null default '' check (char_length(note)<=600),
  added timestamptz not null default clock_timestamp(),
  version uuid not null default gen_random_uuid(),
  primary key (author,term)
);
alter table zion_study.word_journal enable row level security;
revoke all on zion_study.word_journal from public,anon,authenticated;
-- The existing session check also blocks paused students and unverified sign-ins.
-- Neither an account identifier nor the school roster is accepted from a client.
create function public.zion_word_journal(op text,args jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  profile jsonb;
  k text := args->>'term';
  value text := args->>'note';
  item zion_study.word_journal%rowtype;
begin
  profile := public.zion_study('session');
  if actor is null or (profile->>'id')::uuid is distinct from actor then
    raise exception 'Sign in to the student portal.' using errcode='42501';
  end if;
  if op='list' then
    return coalesce((select jsonb_agg(to_jsonb(t)-'author' order by t.added desc,t.term)
      from zion_study.word_journal t where t.author=actor),'[]'::jsonb);
  end if;
  if jsonb_typeof(args->'term') is distinct from 'string' or k !~ '^[a-z][a-z0-9-]{0,59}$' then
    raise exception 'Choose a marked word.' using errcode='22023';
  end if;
  if op='keep' then
    perform pg_advisory_xact_lock(hashtext('zion.study.words'),hashtext(actor::text));
    select * into item from zion_study.word_journal where author=actor and term=k;
    if not found then
      if (select count(*) from zion_study.word_journal where author=actor) >= 5000 then
        raise exception 'Ask ZION for more journal space.' using errcode='22023';
      end if;
      insert into zion_study.word_journal(author,term) values(actor,k) returning * into item;
    end if;
  elsif op='edit' then
    if jsonb_typeof(args->'note') is distinct from 'string' or char_length(value)>600 then
      raise exception 'Use up to 600 characters.' using errcode='22023';
    end if;
    update zion_study.word_journal set note=value,version=gen_random_uuid()
      where author=actor and term=k and version::text=args->>'version' returning * into item;
  elsif op='remove' then
    delete from zion_study.word_journal
      where author=actor and term=k and version::text=args->>'version' returning * into item;
  else
    raise exception 'Choose a journal action.' using errcode='22023';
  end if;
  if item.author is null then
    raise exception 'This entry changed elsewhere. Copy your wording and reopen the journal.' using errcode='40001';
  end if;
  return to_jsonb(item)-'author';
end;
$$;
revoke all on function public.zion_word_journal(text,jsonb) from public,anon,authenticated;
grant execute on function public.zion_word_journal(text,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
