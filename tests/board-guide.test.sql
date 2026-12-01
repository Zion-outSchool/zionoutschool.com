-- Run after supabase_board_guide.sql on a disposable database only.
begin;
insert into auth.users(id,email,email_confirmed_at) values
    ('10000000-0000-0000-0000-000000000001','admin@example.invalid',now()),
    ('10000000-0000-0000-0000-000000000002','reader@example.invalid',now()),
    ('10000000-0000-0000-0000-000000000003','recipient@example.invalid',now()),
    ('10000000-0000-0000-0000-000000000004','other@example.invalid',now()),
    ('10000000-0000-0000-0000-000000000005','unconfirmed@example.invalid',null);
insert into public.portal_users(id,display_name,role,active) values
    ('10000000-0000-0000-0000-000000000001','Fixture administrator','admin',true),
    ('10000000-0000-0000-0000-000000000002','Fixture reader','family',true),
    ('10000000-0000-0000-0000-000000000004','Fixture other','family',true);
insert into public.board_source_versions(id,scope,title,version_label,source_status,source_sha256)
values ('fixture-v1','school','Fixture proposal','Fixture version','proposal_review',repeat('a', 64));
insert into public.board_source_passages values
    ('fixture-v1',1,'A1','A1 Fixture',4,1,'The fictional Board records its vote.'),
    ('fixture-v1',2,'A1','A1 Fixture',5,1,'Another page of the fictional proposal.');
insert into public.board_invitations (display_name,email,scope,token_hash,expires_at)
values ('Reader','reader@example.invalid','school',sha256(convert_to(repeat('e',64),'UTF8')),now()-interval '1 hour');

do $$
declare
    admin_id constant text := '10000000-0000-0000-0000-000000000001';
    reader_id constant text := '10000000-0000-0000-0000-000000000002';
    recipient_id constant text := '10000000-0000-0000-0000-000000000003';
    other_id constant text := '10000000-0000-0000-0000-000000000004';
    chosen jsonb;
    replaced jsonb;
    recipient jsonb;
    other_invite jsonb;
    unconfirmed jsonb;
    recorded uuid;
    restricted_id uuid;
begin
    if has_table_privilege('anon', 'public.board_source_passages', 'select')
        or has_function_privilege('anon', 'public.board_accept_invitation(text)', 'execute')
        or has_table_privilege('authenticated', 'public.board_invitations', 'select')
        or has_function_privilege('authenticated','public.board_finish_turn(uuid,uuid,jsonb)','execute') then
        raise exception 'Direct grants are too broad';
    end if;
    execute 'set local role authenticated';
    perform set_config('request.jwt.claim.sub', admin_id, true);
    if public.board_has_access('school') or exists (select 1 from public.board_source_passages) then
        raise exception 'An administrator without designation saw the proposal';
    end if;
    chosen := public.board_manage_access('invite','school',null,'Reader','reader@example.invalid');
    replaced := public.board_manage_access('resend','school',(chosen->>'id')::uuid);
    recipient := public.board_manage_access('invite','school',null,'Recipient','recipient@example.invalid');
    other_invite := public.board_manage_access('invite','school',null,'Other','other@example.invalid');
    unconfirmed := public.board_manage_access('invite','school',null,'Unconfirmed','unconfirmed@example.invalid');
    perform set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000005', true);
    begin
        perform public.board_accept_invitation(unconfirmed->>'token');
        raise exception 'Unconfirmed email accepted invitation';
    exception when insufficient_privilege then null;
    end;
    perform set_config('request.jwt.claim.sub', other_id, true);
    begin
        perform public.board_accept_invitation(replaced->>'token');
        raise exception 'Wrong email accepted invitation';
    exception when invalid_parameter_value then null;
    end;
    begin
        perform public.board_manage_access('list','school');
        raise exception 'A family login could administer access';
    exception when insufficient_privilege then null;
    end;
    perform public.board_accept_invitation(other_invite->>'token');
    perform set_config('request.jwt.claim.sub', recipient_id, true);
    perform public.board_accept_invitation(recipient->>'token');
    if public.current_portal_role() is distinct from 'family' then
        raise exception 'New Board member did not get ordinary portal profile';
    end if;
    perform set_config('request.jwt.claim.sub', reader_id, true);
    begin
        perform public.board_accept_invitation(repeat('e',64));
        raise exception 'An expired token was accepted';
    exception when invalid_parameter_value then null;
    end;
    begin
        perform public.board_accept_invitation(chosen->>'token');
        raise exception 'Replaced token was accepted';
    exception when invalid_parameter_value then null;
    end;
    perform public.board_accept_invitation(replaced->>'token');
    begin
        perform public.board_accept_invitation(replaced->>'token');
        raise exception 'Invitation token could be reused';
    exception when invalid_parameter_value then null;
    end;
    if not public.board_has_access('school') or public.board_has_access('network')
        or (select count(*) from public.board_source_passages where version_id = 'fixture-v1') <> 2
        or public.current_portal_role() is distinct from 'family' then
        raise exception 'Designation replaced the portal role or granted the wrong scope';
    end if;
    begin
        perform public.board_start_turn('fixture-v1','A1',2,'records its vote','Explain','mock','proposal-v1');
        raise exception 'Selection was accepted on the wrong passage';
    exception when invalid_parameter_value then null;
    end;
    recorded := public.board_start_turn('fixture-v1','A1',1,'records its vote','Explain','mock','proposal-v1');
    for attempt in 1..3 loop
        perform public.board_start_turn('fixture-v1','A1',1,'','Explain again','mock','proposal-v1');
    end loop;
    begin
        perform public.board_start_turn('fixture-v1','A1',1,'','Too many questions','mock','proposal-v1');
        raise exception 'Rate limit allowed another request' using errcode = '22023';
    exception when raise_exception then
        if sqlerrm not like 'Please wait a minute%' then raise; end if;
    end;
    perform public.board_submit_concern('fixture-v1',1,'private','Private fixture.');
    perform public.board_submit_concern('fixture-v1',1,'board','Board fixture.');
    restricted_id := public.board_submit_concern('fixture-v1',1,'restricted','Restricted fixture.','recipient@example.invalid');
    perform public.board_concern_event(restricted_id,'correction','Original kept.');
    perform set_config('request.jwt.claim.sub', recipient_id, true);
    if exists (select 1 from public.board_turns where id = recorded)
        or (select count(*) from public.board_concerns) <> 2
        or not exists (select 1 from public.board_concern_events where concern_id = restricted_id) then
        raise exception 'Recipient scope did not filter history and concerns';
    end if;
    perform set_config('request.jwt.claim.sub', other_id, true);
    if (select count(*) from public.board_concerns) <> 1
        or exists (select 1 from public.board_concern_events where concern_id = restricted_id) then
        raise exception 'A non-recipient saw a restricted concern';
    end if;
    perform set_config('request.jwt.claim.sub', admin_id, true);
    perform public.board_manage_access('revoke_member','school',reader_id::uuid);
    perform set_config('request.jwt.claim.sub', reader_id, true);
    if public.board_has_access('school') or exists (select 1 from public.board_turns)
        or exists (select 1 from public.board_source_passages) or exists (select 1 from public.board_concerns)
        or public.current_portal_role() is distinct from 'family' then
        raise exception 'Revocation did not remove Board access or changed the household role';
    end if;
    execute 'reset role';
    if (select count(*) from public.board_access_events where action='accepted') <> 3 then
        raise exception 'Successful acceptance was not audited';
    end if;
end;
$$;
rollback;
