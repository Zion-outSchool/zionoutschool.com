-- Additive preparation only: no provider credentials, message queue or sending path.
begin;
create table public.weather_sms_preferences (
 family_id uuid primary key references public.portal_users(id),
 phone text not null check(phone ~ '^\+1[2-9][0-9]{2}[2-9][0-9]{6}$'),
 consented boolean not null,
 version integer not null,
 updated_at timestamptz not null default clock_timestamp(),
 verified_at timestamptz -- deliberately unset until a future verified activation flow
);
create table public.weather_sms_consent_events (
 id bigint generated always as identity primary key,
 family_id uuid not null references public.portal_users(id),
 phone text not null,
 action text not null check(action in ('consent','withdraw','replace')),
 consent_version text not null,
 consent_text text not null,
 terms_path text not null default '/weather-text-terms',
 source text not null default 'family-portal',
 created_at timestamptz not null default clock_timestamp()
);
alter table public.weather_sms_preferences enable row level security;
alter table public.weather_sms_consent_events enable row level security;
revoke all on public.weather_sms_preferences,public.weather_sms_consent_events from public,anon,authenticated;
create function public.weather_sms_wording() returns text language sql immutable set search_path='' as $$select 'I agree to receive recurring automated SMS/MMS from ZION outSchool about weather alerts, school closures, delays and reopening at the mobile number I provide. I am authorized to use this number. Message frequency varies. Message and data rates may apply. Consent is optional and is not a condition of enrollment. I can withdraw permission in the Family Portal at any time. Once messaging launches, I can reply STOP to unsubscribe or HELP for help. I have read the Weather Text Terms & Privacy.'::text$$;
revoke all on function public.weather_sms_wording() from public,anon,authenticated;
create function public.weather_sms_preference() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if public.current_portal_role() is distinct from 'family' then raise exception 'Active family account required' using errcode='42501'; end if;
 return jsonb_build_object('sending_enabled',false,'consent_version','2026-12-21-v1','consent_text',public.weather_sms_wording(),'preference',
 (select to_jsonb(p)-'family_id' from public.weather_sms_preferences p where p.family_id=auth.uid()));
end;$$;
create function public.weather_sms_save(mobile text,agree boolean,wording_version text,expected_version integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare old public.weather_sms_preferences; normalized text;
begin
 -- Serialize changes per account, including the first insert.
 perform 1 from public.portal_users where id=auth.uid() and active and role='family' for update;
 if not found then raise exception 'Active family account required' using errcode='42501'; end if;
 select * into old from public.weather_sms_preferences where family_id=auth.uid();
 if expected_version is distinct from coalesce(old.version,0) then raise exception 'Preference changed. Reload and review before saving.' using errcode='40001'; end if;
 if agree is null then raise exception 'Choose consent or withdrawal'; end if;
 if agree then
  if wording_version is distinct from '2026-12-21-v1' then raise exception 'Consent wording changed. Reload and review.'; end if;
  if mobile is null or mobile !~ '^[+0-9 () .-]{10,32}$' then raise exception 'Enter a US mobile number'; end if;
  normalized:=regexp_replace(mobile,'[^0-9]','','g');
  if length(normalized)=10 then normalized:='1'||normalized; end if;
  normalized:='+'||normalized;
  if normalized !~ '^\+1[2-9][0-9]{2}[2-9][0-9]{6}$' then raise exception 'Enter a valid US mobile number'; end if;
  if old.consented and old.phone=normalized then return public.weather_sms_preference(); end if;
  if old.consented and old.phone<>normalized then
   insert into public.weather_sms_consent_events(family_id,phone,action,consent_version,consent_text) values(auth.uid(),old.phone,'replace','2026-12-21-v1',public.weather_sms_wording());
  end if;
  insert into public.weather_sms_consent_events(family_id,phone,action,consent_version,consent_text) values(auth.uid(),normalized,'consent','2026-12-21-v1',public.weather_sms_wording());
  insert into public.weather_sms_preferences(family_id,phone,consented,version) values(auth.uid(),normalized,true,1)
  on conflict(family_id) do update set phone=excluded.phone,consented=true,version=weather_sms_preferences.version+1,verified_at=null,updated_at=clock_timestamp();
 else
  if old.family_id is null or not old.consented then return public.weather_sms_preference(); end if;
  insert into public.weather_sms_consent_events(family_id,phone,action,consent_version,consent_text) values(auth.uid(),old.phone,'withdraw','2026-12-21-v1',public.weather_sms_wording());
  update public.weather_sms_preferences set consented=false,version=version+1,verified_at=null,updated_at=clock_timestamp() where family_id=auth.uid();
 end if;
 return public.weather_sms_preference();
end;$$;
create function public.weather_sms_coverage() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if public.current_portal_role() is distinct from 'admin' then raise exception 'Administrator required' using errcode='42501'; end if;
 return (select jsonb_build_object('sending_enabled',false,'families',count(*),'permission_saved',count(*) filter(where p.consented),
 'not_opted_in',count(*) filter(where not coalesce(p.consented,false)), 'send_ready',0)
 from public.portal_users u left join public.weather_sms_preferences p on p.family_id=u.id where u.active and u.role='family');
end;$$;
revoke all on function public.weather_sms_preference(),public.weather_sms_save(text,boolean,text,integer),public.weather_sms_coverage() from public,anon;
grant execute on function public.weather_sms_preference(),public.weather_sms_save(text,boolean,text,integer),public.weather_sms_coverage() to authenticated;
notify pgrst,'reload schema';
commit;
