-- Run in a disposable portal database after both Board migrations.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('30000000-0000-0000-0000-000000000001','fidelity-admin@example.invalid',now()),
 ('30000000-0000-0000-0000-000000000002','fidelity-member@example.invalid',now());
insert into public.portal_users(id,display_name,role,active) values
 ('30000000-0000-0000-0000-000000000001','Fidelity administrator','admin',true),
 ('30000000-0000-0000-0000-000000000002','Fidelity member','family',true);
insert into public.board_memberships(user_id,scope) values ('30000000-0000-0000-0000-000000000002','school');
insert into public.board_source_versions(id,scope,title,version_label,source_status,source_sha256,pdf_path,pdf_sha256)
values ('fidelity-fixture','school','Synthetic source','Fixture version','proposal_review', repeat('a',64),
 'school-bylaws/fidelity.pdf', repeat('b',64));
insert into public.board_source_passages(version_id,ordinal,section_id,heading,page,first_line,body,node_id,part_id,content_kind) values
 ('fidelity-fixture',1,'scripture','Guiding scripture',1,4,'Synthetic scripture text.','scripture',null,'scripture'),
 ('fidelity-fixture',2,'part-a','Part A',4,3,'Part A','part-a','part-a','heading'),
 ('fidelity-fixture',3,'A10.1','A10.1 Test provision',17,10,'Synthetic operative passage.','A10.1','part-a','operative'),
 ('fidelity-fixture',4,'adoption-record','Adoption record',33,1,'Effective date: ____________________','adoption-record',null,'adoption_form');
insert into public.board_source_nodes(version_id,node_id,parent_id,part_id,kind,title,first_ordinal) values
 ('fidelity-fixture','scripture',null,null,'scripture','Guiding scripture',1),
 ('fidelity-fixture','part-a',null,'part-a','part','Part A',2),
 ('fidelity-fixture','A10.1','part-a','part-a','section','A10.1 Test provision',3),
 ('fidelity-fixture','adoption-record',null,null,'adoption_form','Adoption record',4);
insert into public.board_source_dependencies(version_id,dependency_key,label,note)
values('fidelity-fixture','articles','Synthetic Articles','Missing');
insert into storage.objects(bucket_id,name) values
 ('board-source-pdfs','school-bylaws/fidelity.pdf'),
 ('board-source-pdfs','school-bylaws/unregistered.pdf');

do $$
declare
    origin_turn uuid;
    next_turn uuid;
    actor constant text := '30000000-0000-0000-0000-000000000002';
begin
    if has_table_privilege('anon','public.board_source_nodes','select')
        or has_table_privilege('anon','public.board_source_dependencies','select') then
        raise exception 'Anonymous caller can read source metadata';
    end if;
    execute 'set local role authenticated';
    perform set_config('request.jwt.claim.sub', '30000000-0000-0000-0000-000000000001', true);
    if exists (select 1 from storage.objects where bucket_id='board-source-pdfs')
        or exists (select 1 from public.board_source_nodes where version_id='fidelity-fixture')
        or exists (select 1 from public.board_source_dependencies where version_id='fidelity-fixture') then
        raise exception 'Undesignated administrator can read private source';
    end if;
    perform set_config('request.jwt.claim.sub', actor, true);
    if (select array_agg(name) from storage.objects where bucket_id='board-source-pdfs')
        is distinct from array['school-bylaws/fidelity.pdf'] then raise exception 'Board PDF access escaped its registry'; end if;
    origin_turn := public.board_start_turn('fidelity-fixture','scripture',1,'Synthetic scripture','Explain this passage.','mock','v1');
    next_turn := public.board_start_turn('fidelity-fixture','part-a',2,null,'What is in this part?','mock','v1');
    if (select context_snapshot->>'kind' from public.board_turns where id=origin_turn) is distinct from 'scripture'
        or (select context_snapshot->>'selection' from public.board_turns where id=origin_turn) is distinct from 'Synthetic scripture'
        or (select context_snapshot->>'part' from public.board_turns where id=next_turn) is distinct from 'part-a'
        or (select context_snapshot->>'node' from public.board_turns where id=next_turn) is distinct from 'part-a' then
        raise exception 'Original context was not pinned';
    end if;
    perform set_config('request.jwt.claim.sub', '30000000-0000-0000-0000-000000000001', true);
    perform public.board_manage_access('revoke_member','school',actor::uuid);
    perform set_config('request.jwt.claim.sub', actor, true);
    if exists (select 1 from storage.objects where bucket_id='board-source-pdfs')
        or exists (select 1 from public.board_turns where id=origin_turn)
        or exists (select 1 from public.board_source_nodes where version_id='fidelity-fixture') then
        raise exception 'Revoked member can read a download or an old context';
    end if;
end;
$$;
rollback;
