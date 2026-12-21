-- Disposable database fixture tests; transaction always rolled back.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id) select ('92000000-0000-0000-0000-00000000000'||n)::uuid from generate_series(1,5)n;
insert into public.portal_users(id,display_name,role,active) values
('92000000-0000-0000-0000-000000000001','Family A','family',true),
('92000000-0000-0000-0000-000000000002','Family B','family',true),
('92000000-0000-0000-0000-000000000003','Admin','admin',true),
('92000000-0000-0000-0000-000000000004','Teacher','teacher',true),
('92000000-0000-0000-0000-000000000005','Inactive','family',false);
set local role authenticated;
select set_config('request.jwt.claim.sub','92000000-0000-0000-0000-000000000001',true);
select public.weather_sms_save('(202) 555-0101',true,'2026-12-21-v1',0);
do $$begin
 if (public.weather_sms_preference()->'preference'->>'phone')<>'+12025550101' then raise exception 'normalization failed';end if;
 if (public.weather_sms_preference()->>'sending_enabled')::boolean then raise exception 'sending enabled';end if;
 begin perform * from public.weather_sms_preferences;raise exception 'direct read allowed';exception when insufficient_privilege then null;end;
 begin perform public.weather_sms_coverage();raise exception 'family admin access';exception when insufficient_privilege then null;end;
 begin perform public.weather_sms_save('2025550102',true,'old-version',1);raise exception 'old wording accepted';exception when raise_exception then if sqlerrm='old wording accepted' then raise;end if;end;
 begin perform public.weather_sms_save('2025550102',true,'2026-12-21-v1',0);raise exception 'stale write';exception when serialization_failure then null;end;
 begin perform public.weather_sms_save('123',true,'2026-12-21-v1',1);raise exception 'invalid accepted';exception when raise_exception then if sqlerrm='invalid accepted' then raise;end if;end;
end$$;
-- Same consent is idempotent. Number replacement and withdrawal each leave audit evidence.
select public.weather_sms_save('+12025550101',true,'2026-12-21-v1',1);
select public.weather_sms_save('2025550102',true,'2026-12-21-v1',1);
select public.weather_sms_save(null,false,'2026-12-21-v1',2);
select public.weather_sms_save(null,false,'2026-12-21-v1',3);
select set_config('request.jwt.claim.sub','92000000-0000-0000-0000-000000000002',true);
do $$begin if public.weather_sms_preference()->'preference'<>'null'::jsonb then raise exception 'cross-family leak';end if;end$$;
select set_config('request.jwt.claim.sub','92000000-0000-0000-0000-000000000003',true);
do $$begin
 if (public.weather_sms_coverage()->>'families')::integer<>2 then raise exception 'audience count';end if;
 if (public.weather_sms_coverage()->>'permission_saved')::integer<>0 then raise exception 'withdrawal count';end if;
 begin perform public.weather_sms_save('2025550103',true,'2026-12-21-v1',0);raise exception 'admin manufactured consent';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','92000000-0000-0000-0000-000000000004',true);
do $$begin begin perform public.weather_sms_preference();raise exception 'teacher access';exception when insufficient_privilege then null;end;end$$;
select set_config('request.jwt.claim.sub','92000000-0000-0000-0000-000000000005',true);
do $$begin begin perform public.weather_sms_save('2025550103',true,'2026-12-21-v1',0);raise exception 'inactive access';exception when insufficient_privilege then null;end;end$$;
reset role;
do $$begin
 if (select count(*) from public.weather_sms_consent_events)<>4 then raise exception 'audit idempotency';end if;
 if exists(select 1 from public.weather_sms_consent_events where consent_text<>public.weather_sms_wording() or source<>'family-portal') then raise exception 'consent evidence';end if;
 if exists(select 1 from public.weather_sms_preferences where verified_at is not null or consented) then raise exception 'withdrawal/verification';end if;
 if has_function_privilege('anon','public.weather_sms_save(text,boolean,text,integer)','execute') then raise exception 'anonymous write';end if;
end$$;
rollback;
