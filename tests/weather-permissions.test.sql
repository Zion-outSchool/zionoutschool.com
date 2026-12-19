-- Run only in a disposable database after weather-fixture.sql and the weather migration.
\set ON_ERROR_STOP on
begin;
insert into auth.users(id,email,email_confirmed_at) values
('91000000-0000-0000-0000-000000000001','admin@example.com',now()),
('91000000-0000-0000-0000-000000000002','family-a@example.com',now()),
('91000000-0000-0000-0000-000000000003','family-b@example.com',null),
('91000000-0000-0000-0000-000000000004','teacher@example.com',now()),
('91000000-0000-0000-0000-000000000005','inactive@example.com',now());
insert into public.portal_users(id,display_name,role,active) values
('91000000-0000-0000-0000-000000000001','Admin','admin',true),
('91000000-0000-0000-0000-000000000002','Family A','family',true),
('91000000-0000-0000-0000-000000000003','Family B','family',true),
('91000000-0000-0000-0000-000000000004','Teacher','teacher',true),
('91000000-0000-0000-0000-000000000005','Inactive','family',false);
set local role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000001',true);
select public.weather_save_draft('92000000-0000-0000-0000-000000000001',0,'closed','Fixture closure','Synthetic message',current_date,now()+interval '2 days',null);
-- A repeated save must not create a second version or audit entry.
select public.weather_save_draft('92000000-0000-0000-0000-000000000001',0,'closed','Fixture closure','Synthetic message',current_date,now()+interval '2 days',null);
do $$begin
 if (public.weather_audience()->>'families')::integer<>2 or (public.weather_audience()->>'email_ready')::integer<>1 then raise exception 'Audience incorrect';end if;
 if (public.weather_public_status()->>'state')<>'none' then raise exception 'Draft leaked';end if;
 if (select count(*) from public.weather_audit)<>1 then raise exception 'Duplicate draft audit';end if;
end$$;
select public.weather_publish('92000000-0000-0000-0000-000000000001',1,null,true);
select public.weather_publish('92000000-0000-0000-0000-000000000001',1,null,true);
do $$begin
 if public.weather_public_status()->>'state'<>'current' then raise exception 'Current notice missing';end if;
 if (public.weather_delivery_status('92000000-0000-0000-0000-000000000001')->'counts'->>'pending')::integer<>1 then raise exception 'Email duplicated or audience wrong';end if;
 begin
  perform public.weather_save_draft('92000000-0000-0000-0000-000000000001',1,'open','Changed','Do not mutate',current_date,now()+interval '2 days',null);
  raise exception 'Published notice edited';
 exception when invalid_parameter_value then null;end;
end$$;
reset role;
do $$begin
 if not exists(select 1 from public.communication_posts where id='92000000-0000-0000-0000-000000000001' and body like '%School closed%' and body like '%Fixture closure%' and body like '%Latest school status: https://zionoutschool.com/weather-alerts%')then raise exception 'Email missing explicit decision or latest-status link';end if;
end$$;
set local role authenticated;
-- A new decision cancels unsent older email and enforces concurrent-current checks.
select public.weather_save_draft('92000000-0000-0000-0000-000000000002',0,'open','Fixture reopening','Synthetic correction',current_date,now()+interval '2 days',null);
do $$begin
 begin
  perform public.weather_publish('92000000-0000-0000-0000-000000000002',1,null,false);
  raise exception 'Stale current notice overwritten';
 exception when serialization_failure then null;end;
end$$;
select public.weather_publish('92000000-0000-0000-0000-000000000002',1,'92000000-0000-0000-0000-000000000001',false);
select public.weather_email_current('92000000-0000-0000-0000-000000000002');
select public.weather_email_current('92000000-0000-0000-0000-000000000002');
reset role;
do $$begin
 if (select count(*) from public.communication_delivery where post_id='92000000-0000-0000-0000-000000000002')<>1 then raise exception 'Email-later duplicated';end if;
 if exists(select 1 from public.communication_delivery where post_id='92000000-0000-0000-0000-000000000001' and state<>'cancelled')then raise exception 'Superseded email not cancelled';end if;
end$$;
-- Retry only confirmed failures; never accepted or uncertain handoffs.
update public.communication_delivery set state='failed' where post_id='92000000-0000-0000-0000-000000000002';
set local role authenticated;
do $$begin
 if public.weather_retry_failed('92000000-0000-0000-0000-000000000002')<>1 then raise exception 'Failed retry missing';end if;
end$$;
reset role;
update public.communication_delivery set state='uncertain' where post_id='92000000-0000-0000-0000-000000000002';
set local role authenticated;
do $$begin
 if public.weather_retry_failed('92000000-0000-0000-0000-000000000002')<>0 then raise exception 'Uncertain email resent';end if;
end$$;
reset role;
-- Stale email handoff is blocked, expired status never becomes open automatically.
update public.weather_updates set expires_at=now()-interval '1 minute' where id='92000000-0000-0000-0000-000000000002';
set local role service_role;
do $$declare delivery uuid;begin
 -- The service may execute the guard but is not exposed as a public browser capability.
 if not public.weather_email_allowed(gen_random_uuid())then raise exception 'Unrelated email blocked';end if;
end$$;
reset role;
do $$begin
 if public.weather_email_allowed((select id from public.communication_delivery where post_id='92000000-0000-0000-0000-000000000002'))then raise exception 'Expired weather email allowed';end if;
end$$;
set local role anon;
do $$declare payload jsonb;begin
 payload:=public.weather_public_status();
 if payload->>'state'<>'expired' then raise exception 'Expired update not explicit';end if;
 if (payload->'update')?'created_by' or (payload->'update')?'email_post_id' then raise exception 'Private metadata leaked';end if;
 begin perform * from public.weather_updates;raise exception 'Anonymous draft access';exception when insufficient_privilege then null;end;
 begin perform public.weather_publish('92000000-0000-0000-0000-000000000002',1,null,false);raise exception 'Anonymous publish allowed';exception when insufficient_privilege then null;end;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000004',true);
do $$begin
 if exists(select 1 from public.weather_updates)then raise exception 'Teacher read drafts';end if;
 begin perform public.weather_audience();raise exception 'Teacher saw private audience';exception when insufficient_privilege then null;end;
 begin perform public.weather_archive('92000000-0000-0000-0000-000000000002');raise exception 'Teacher archived notice';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000001',true);
select public.weather_archive('92000000-0000-0000-0000-000000000002');
do $$begin
 if public.weather_public_status()->>'state'<>'none' then raise exception 'Archive did not clear pointer';end if;
 if public.weather_public_status('92000000-0000-0000-0000-000000000001')->'requested_update' is null then raise exception 'Published history link lost';end if;
end$$;
rollback;
