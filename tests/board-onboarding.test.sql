-- Run in a disposable Supabase database after the Board onboarding migration.
begin;

insert into auth.users (id,email,email_confirmed_at,encrypted_password) values
 ('85000000-0000-0000-0000-000000000001','board-existing@example.invalid',now(),'test-password-hash'),
 ('85000000-0000-0000-0000-000000000002','board-unfinished@example.invalid',null,null),
 ('85000000-0000-0000-0000-000000000003','board-verified@example.invalid',now(),null);

insert into public.board_invitations (display_name,email,scope,token_hash,expires_at,revoked_at) values
 ('New invitee','board-new@example.invalid','school',sha256(convert_to(repeat('a',64),'UTF8')),now()+interval '1 hour',null),
 ('Returning invitee','board-existing@example.invalid','school',sha256(convert_to(repeat('b',64),'UTF8')),now()+interval '1 hour',null),
 ('Expired invitee','board-expired@example.invalid','school',sha256(convert_to(repeat('c',64),'UTF8')),now()-interval '1 hour',null),
 ('Revoked invitee','board-revoked@example.invalid','school',sha256(convert_to(repeat('d',64),'UTF8')),now()+interval '1 hour',now()),
 ('Unfinished invitee','board-unfinished@example.invalid','school',sha256(convert_to(repeat('e',64),'UTF8')),now()+interval '1 hour',null),
 ('Verified invitee','board-verified@example.invalid','school',sha256(convert_to(repeat('f',64),'UTF8')),now()+interval '1 hour',null);

set local role service_role;
do $$
begin
    if public.board_begin_account_setup(repeat('a',64),'wrong@example.invalid') <> 'unavailable'
       or public.board_begin_account_setup(repeat('c',64),'board-expired@example.invalid') <> 'unavailable'
       or public.board_begin_account_setup(repeat('d',64),'board-revoked@example.invalid') <> 'unavailable'
       or public.board_begin_account_setup(repeat('b',64),'board-existing@example.invalid') <> 'sign_in'
       or public.board_begin_account_setup(repeat('a',64),'BOARD-NEW@example.invalid') <> 'invite'
       or public.board_begin_account_setup(repeat('e',64),'board-unfinished@example.invalid') <> 'invite'
       or public.board_begin_account_setup(repeat('f',64),'board-verified@example.invalid') <> 'magiclink' then
        raise exception 'Invalid invitation accepted or eligible invitation declined.';
    end if;
    if public.board_begin_account_setup(repeat('a',64),'board-new@example.invalid') <> 'wait' then
        raise exception 'An immediate code resend was allowed.';
    end if;
end;
$$;
set local role authenticated;
do $$
begin
    begin
        perform public.board_begin_account_setup(repeat('a',64),'board-new@example.invalid');
        raise exception 'Browser role could call the internal setup check.';
    exception when insufficient_privilege then null;
    end;
end;
$$;
rollback;
