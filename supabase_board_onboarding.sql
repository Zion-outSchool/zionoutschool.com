begin;

create table if not exists public.board_setup_code_requests (
    id bigint generated always as identity primary key,
    address_key bytea not null,
    requested_at timestamptz not null default clock_timestamp()
);
create index if not exists board_setup_code_requests_email_idx
    on public.board_setup_code_requests (address_key, requested_at desc);
alter table public.board_setup_code_requests enable row level security;
revoke all on public.board_setup_code_requests from public, anon, authenticated;

-- Only the onboarding function can inspect pending invitations and reserve a code send.
create or replace function public.board_begin_account_setup(p_token text, p_email text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
    normalized text := lower(btrim(p_email));
    email_key bytea := sha256(convert_to(normalized, 'UTF8'));
    moment timestamptz;
begin
    if p_token is null or p_token !~ '^[0-9a-f]{64}$' or normalized is null or length(normalized) > 254 then
        return 'unavailable';
    end if;
    -- Use the invitation lock shared by issue, renewal and acceptance for the same address.
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('school:' || normalized, 20661));
    moment := clock_timestamp();
    if not exists (
        select from public.board_invitations i where i.scope = 'school' and i.email = normalized
          and i.token_hash = sha256(convert_to(p_token, 'UTF8'))
          and i.revoked_at is null and i.accepted_at is null and i.expires_at > moment
    ) then return 'unavailable'; end if;

    -- Allow a new account to resume setup if email verification succeeded before password creation.
    if exists (
        select from auth.users u left join public.portal_users p on p.id = u.id
        where lower(u.email) = normalized and (p.id is not null or nullif(u.encrypted_password, '') is not null
            or u.deleted_at is not null or u.banned_until > moment)
    ) then return 'sign_in'; end if;

    if exists (select from public.board_setup_code_requests where address_key = email_key
        and requested_at > moment - interval '1 minute')
      or (select count(*) from public.board_setup_code_requests where address_key = email_key
        and requested_at > moment - interval '1 hour') >= 5
    then return 'wait'; end if;

    delete from public.board_setup_code_requests where requested_at < moment - interval '7 days';
    insert into public.board_setup_code_requests (address_key) values (email_key);
    if exists (select from auth.users u where lower(u.email) = normalized and u.email_confirmed_at is not null)
    then return 'magiclink'; end if;
    return 'invite';
end;
$$;

revoke all on function public.board_begin_account_setup(text,text) from public, anon, authenticated;
grant execute on function public.board_begin_account_setup(text,text) to service_role;

commit;
