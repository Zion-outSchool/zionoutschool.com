-- WWK. Allow concise explanations through for teacher review. No changes to records,
-- mark calculations, access controls, page keys or the release limit.
begin;
do $check$
begin
  -- The release may already have passed the production check before Git integration runs.
  if not exists (select 1 from pg_proc where oid='zion_study.validate_part(integer,jsonb)'::regprocedure
     and md5(prosrc) in ('3fb55a18f574f4d920438c417fefcd40','35cf409e6b9f5f39d10419cb088dddd9')) then
    raise exception 'Unexpected validator version. Check the installed function before applying.';
  end if;
end $check$;

create or replace function zion_study.validate_part(n int,b jsonb) returns void language plpgsql set search_path='' as $$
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
          or a !~ '[[:alnum:]א-תΑ-Ωα-ω]'
          or (k='makeword' and a!~'^bilingual[.!]?$')
          or (k='alt' and a=lower(btrim(f->>'start'))) or (k='line2' and a=lower(btrim(f->>'line1'))) then
          raise exception 'Give a response to each prompt and check for repeated characters.' using errcode='22023';end if;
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
commit;
