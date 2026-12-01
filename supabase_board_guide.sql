begin;

create table public.board_memberships (
    user_id uuid not null references auth.users(id),
    scope text not null check (scope = 'school'),
    granted_at timestamptz not null default now(),
    revoked_at timestamptz,
    primary key (user_id, scope)
);
create table public.board_invitations (
    id uuid primary key default gen_random_uuid(),
    display_name text not null,
    email text not null,
    scope text not null check (scope = 'school'),
    token_hash bytea not null unique,
    created_at timestamptz not null default now(),
    expires_at timestamptz not null,
    accepted_by uuid references auth.users(id),
    accepted_at timestamptz,
    revoked_at timestamptz
);
create table public.board_access_events (
    id bigint generated always as identity primary key,
    actor uuid not null references auth.users(id),
    action text not null,
    scope text not null,
    target uuid,
    invitation_id uuid,
    recorded_at timestamptz not null default now()
);
create table public.board_source_versions (
    id text primary key,
    scope text not null check (scope = 'school'),
    title text not null,
    version_label text not null,
    source_status text not null check (source_status = 'proposal_review'),
    source_sha256 text not null check (source_sha256 ~ '^[0-9a-f]{64}$'),
    published_at timestamptz not null default now()
);
create table public.board_source_passages (
    version_id text not null references public.board_source_versions(id),
    ordinal integer not null check (ordinal > 0),
    section_id text not null,
    heading text not null,
    page integer not null check (page > 0),
    first_line integer not null check (first_line > 0),
    body text not null check (length(body) between 1 and 8000),
    primary key (version_id, ordinal)
);
create table public.board_turns (
    id uuid primary key default gen_random_uuid(),
    author uuid not null references auth.users(id),
    scope text not null check (scope = 'school'),
    version_id text not null references public.board_source_versions(id),
    section_id text not null,
    ordinal integer not null,
    selected_text text,
    question text not null,
    response jsonb,
    model text not null,
    prompt_version text not null,
    created_at timestamptz not null default now()
);

alter table public.board_memberships enable row level security;
alter table public.board_invitations enable row level security;
alter table public.board_access_events enable row level security;
alter table public.board_source_versions enable row level security;
alter table public.board_source_passages enable row level security;
alter table public.board_turns enable row level security;
revoke all on public.board_memberships, public.board_invitations, public.board_access_events,
    public.board_source_versions, public.board_source_passages, public.board_turns from public, anon, authenticated;
grant select on public.board_source_versions, public.board_source_passages, public.board_turns to authenticated;

create function public.board_has_access(p_scope text)
returns boolean language sql stable security definer set search_path = ''
as $$
    select coalesce(public.current_portal_role() is not null and exists (
        select 1 from public.board_memberships b where b.user_id = auth.uid()
        and b.scope = p_scope and b.revoked_at is null
    ), false);
$$;
create policy board_versions_read on public.board_source_versions for select to authenticated
using (public.board_has_access(scope));
create policy board_passages_read on public.board_source_passages for select to authenticated
using (exists (select 1 from public.board_source_versions v where v.id = version_id));
create policy board_turns_read on public.board_turns for select to authenticated
using (author = auth.uid() and public.board_has_access(scope));

create function public.board_manage_access(p_action text, p_scope text, p_id uuid default null,
    p_name text default null, p_email text default null)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
    actor uuid := auth.uid();
    invitation public.board_invitations%rowtype;
    token text;
    target_email text;
begin
    if public.current_portal_role() is distinct from 'admin' or not exists (
        select 1 from auth.users u where u.id = actor and u.email_confirmed_at is not null
    ) then raise exception 'Verified administrator access is required.' using errcode = '42501'; end if;
    if p_scope is distinct from 'school' then
        raise exception 'Choose the available School scope.' using errcode = '22023';
    end if;
    if p_action in ('invite', 'resend') then
        perform pg_advisory_xact_lock(hashtextextended(actor::text, 20663));
        if (select count(*) from public.board_access_events e where e.actor = auth.uid()
            and e.action = 'invite_created' and e.recorded_at > now() - interval '1 hour') >= 20 then
            raise exception 'The Board invitation limit was reached. Try again later.' using errcode = 'P0001';
        end if;
    end if;
    if p_action = 'list' then
        return jsonb_build_object(
            'invitations', coalesce((select jsonb_agg(
                jsonb_build_object('id', i.id, 'name', i.display_name, 'email', i.email, 'expiresAt', i.expires_at,
                'status', case when i.revoked_at is not null then 'revoked' when i.accepted_at is not null then 'accepted'
                    when i.expires_at <= now() then 'expired' else 'pending' end) order by i.created_at desc)
                from (select * from public.board_invitations where scope = p_scope order by created_at desc limit 100) i), '[]'),
            'members', coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'name', p.display_name,
                'email', u.email, 'grantedAt', m.granted_at) order by p.display_name, m.user_id)
                from public.board_memberships m join public.portal_users p on p.id = m.user_id
                join auth.users u on u.id = m.user_id where m.scope = p_scope and m.revoked_at is null), '[]'));
    end if;
    if p_action = 'revoke_member' then
        select lower(email) into target_email from auth.users where id = p_id;
        if target_email is not null then
            perform pg_advisory_xact_lock(hashtextextended(p_scope || ':' || target_email, 20661));
        end if;
        update public.board_memberships set revoked_at = now()
        where user_id = p_id and scope = p_scope and revoked_at is null;
        if not found then raise exception 'This Board designation is no longer active.' using errcode = '22023'; end if;
        update public.board_invitations i set revoked_at = now()
        from auth.users u where u.id = p_id and lower(u.email) = i.email and i.scope = p_scope
        and i.accepted_at is null and i.revoked_at is null;
        insert into public.board_access_events (actor, action, scope, target) values (actor, p_action, p_scope, p_id);
        return '{}'::jsonb;
    end if;
    if p_action in ('resend','revoke_invitation') then
        select email into target_email from public.board_invitations where id = p_id and scope = p_scope;
        if target_email is not null then
            perform pg_advisory_xact_lock(hashtextextended(p_scope || ':' || target_email, 20661));
        end if;
        select * into invitation from public.board_invitations
        where id = p_id and scope = p_scope and accepted_at is null and revoked_at is null for update;
        if not found then raise exception 'This invitation is no longer available.' using errcode = '22023'; end if;
        update public.board_invitations set revoked_at = now() where id = invitation.id;
        insert into public.board_access_events (actor, action, scope, invitation_id)
        values (actor, p_action, p_scope, invitation.id);
        if p_action = 'revoke_invitation' then return '{}'::jsonb; end if;
        p_email := invitation.email;
        p_name := invitation.display_name;
    elsif p_action is distinct from 'invite' then
        raise exception 'Unknown Board access action.' using errcode = '22023';
    end if;
    p_email := lower(btrim(p_email));
    p_name := btrim(p_name);
    if p_email is null or length(p_email) > 254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
        or p_name is null or length(p_name) not between 1 and 120 then
        raise exception 'Enter a name and valid email.' using errcode = '22023';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(p_scope || ':' || p_email, 20661));
    update public.board_invitations set revoked_at = now()
    where scope = p_scope and email = p_email and accepted_at is null and revoked_at is null;
    token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
    insert into public.board_invitations (display_name, email, scope, token_hash, expires_at)
    values (p_name, p_email, p_scope, sha256(convert_to(token, 'UTF8')), now() + interval '72 hours')
    returning * into invitation;
    insert into public.board_access_events (actor, action, scope, invitation_id)
    values (actor, 'invite_created', p_scope, invitation.id);
    return jsonb_build_object('token', token, 'id', invitation.id, 'email', invitation.email, 'expiresAt', invitation.expires_at);
end;
$$;

create function public.board_accept_invitation(p_token text)
returns text language plpgsql security definer set search_path = ''
as $$
declare
    actor uuid := auth.uid();
    email_address text;
    invitation public.board_invitations%rowtype;
begin
    select lower(u.email) into email_address from auth.users u
    where u.id = actor and u.email_confirmed_at is not null;
    if email_address is null then raise exception 'Sign in with your verified invited email.' using errcode = '42501'; end if;
    if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
        raise exception 'This invitation is unavailable.' using errcode = '22023';
    end if;
    select * into invitation from public.board_invitations i
    where i.token_hash = sha256(convert_to(p_token, 'UTF8')) and i.email = email_address;
    if not found then raise exception 'This invitation is unavailable for this account.' using errcode = '22023'; end if;
    perform pg_advisory_xact_lock(hashtextextended(invitation.scope || ':' || email_address, 20661));
    select * into invitation from public.board_invitations i where i.id = invitation.id
    and i.accepted_at is null and i.revoked_at is null and i.expires_at > now() for update;
    if not found then raise exception 'This invitation is unavailable for this account.' using errcode = '22023'; end if;
    insert into public.portal_users (id, display_name, role, active)
    values (actor, invitation.display_name, 'family', true) on conflict (id) do nothing;
    if public.current_portal_role() is null then
        raise exception 'An active portal account is required.' using errcode = '42501';
    end if;
    insert into public.board_memberships (user_id, scope) values (actor, invitation.scope)
    on conflict (user_id, scope) do update set granted_at = now(), revoked_at = null;
    update public.board_invitations set accepted_by = actor, accepted_at = now() where id = invitation.id;
    insert into public.board_access_events (actor, action, scope, target, invitation_id)
    values (actor, 'accepted', invitation.scope, actor, invitation.id);
    return invitation.scope;
end;
$$;

create index board_turns_rate on public.board_turns (scope, created_at, author);
create function public.board_start_turn(p_version text, p_section text, p_ordinal integer, p_selection text,
    p_question text, p_model text, p_prompt text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
    actor uuid := auth.uid();
    entity text;
    turn_id uuid;
begin
    select scope into entity from public.board_source_versions where id = p_version;
    if entity is null or not public.board_has_access(entity) then
        raise exception 'Board access is required.' using errcode = '42501';
    end if;
    if p_section in ('cover','contents','part-a','part-b','part-d')
        or length(coalesce(btrim(p_question), '')) not between 1 and 2000
        or length(coalesce(p_selection, '')) > 1000 or length(coalesce(p_model, '')) not between 1 and 120
        or length(coalesce(p_prompt, '')) not between 1 and 40
        or not exists (select 1 from public.board_source_passages s
            where s.version_id = p_version and s.section_id = p_section and s.ordinal = p_ordinal
            and (nullif(p_selection, '') is null or strpos(s.body, p_selection) > 0)) then
        raise exception 'Select a valid section and enter a question.' using errcode = '22023';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(entity, 20662));
    if not public.board_has_access(entity) then
        raise exception 'Board access is required.' using errcode = '42501';
    end if;
    if (select count(*) from public.board_turns t where t.scope = entity and t.created_at > now() - interval '1 minute') >= 20
        or (select count(*) from public.board_turns t where t.scope = entity and t.author = actor and t.created_at > now() - interval '1 minute') >= 4 then
        raise exception 'Please wait a minute before asking another question.' using errcode = 'P0001';
    end if;
    insert into public.board_turns (author, scope, version_id, section_id, ordinal, selected_text, question, model, prompt_version)
    values (actor, entity, p_version, p_section, p_ordinal, nullif(p_selection, ''), btrim(p_question), p_model, p_prompt)
    returning id into turn_id;
    return turn_id;
end;
$$;

create function public.board_finish_turn(p_id uuid, p_actor uuid, p_response jsonb)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
    update public.board_turns t set response = p_response
    where t.id = p_id and t.author = p_actor and t.response is null and exists (
        select 1 from public.board_memberships m join public.portal_users p on p.id = m.user_id and p.active
        where m.user_id = t.author and m.scope = t.scope and m.revoked_at is null
    );
    return found;
end;
$$;
revoke all on function public.board_finish_turn(uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.board_finish_turn(uuid,uuid,jsonb) to service_role;
revoke all on function public.board_has_access(text), public.board_manage_access(text,text,uuid,text,text),
    public.board_accept_invitation(text), public.board_start_turn(text,text,integer,text,text,text,text) from public, anon;
grant execute on function public.board_has_access(text), public.board_manage_access(text,text,uuid,text,text),
    public.board_accept_invitation(text), public.board_start_turn(text,text,integer,text,text,text,text) to authenticated;

create table public.board_concerns (
    id uuid primary key default gen_random_uuid(),
    author uuid not null references auth.users(id),
    author_name text not null,
    scope text not null check (scope = 'school'),
    version_id text not null references public.board_source_versions(id),
    section_id text not null,
    ordinal integer not null,
    audience text not null check (audience in ('private', 'board', 'restricted')),
    recipient uuid references auth.users(id),
    original_text text not null,
    status text not null default 'open' check (status in ('open', 'in_review', 'closed')),
    created_at timestamptz not null default now(),
    check ((audience = 'restricted') = (recipient is not null))
);
create table public.board_concern_events (
    id bigint generated always as identity primary key,
    concern_id uuid not null references public.board_concerns(id),
    author uuid not null references auth.users(id),
    author_name text not null,
    kind text not null check (kind in ('reply', 'correction', 'in_review', 'closed', 'open')),
    body text not null,
    created_at timestamptz not null default now()
);
alter table public.board_concerns enable row level security;
alter table public.board_concern_events enable row level security;
revoke all on public.board_concerns, public.board_concern_events from public, anon, authenticated;
grant select on public.board_concerns, public.board_concern_events to authenticated;
create policy board_concerns_read on public.board_concerns for select to authenticated using (
    public.board_has_access(scope) and (author = auth.uid() or audience = 'board' or recipient = auth.uid())
);
create policy board_concern_events_read on public.board_concern_events for select to authenticated using (
    exists (select 1 from public.board_concerns c where c.id = concern_id)
);

create function public.board_submit_concern(p_version text, p_ordinal integer, p_audience text, p_text text,
    p_recipient_email text default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
    actor uuid := auth.uid();
    entity text;
    section text;
    recipient_id uuid;
    concern_id uuid;
begin
    select v.scope, s.section_id into entity, section from public.board_source_versions v
    join public.board_source_passages s on s.version_id = v.id
    where v.id = p_version and s.ordinal = p_ordinal;
    if entity is null or not public.board_has_access(entity) then
        raise exception 'Board access and a valid source passage are required.' using errcode = '42501';
    end if;
    if p_audience is null or p_audience not in ('private','board','restricted')
        or length(coalesce(btrim(p_text), '')) not between 1 and 4000 then
        raise exception 'Check the concern and its audience.' using errcode = '22023';
    end if;
    if p_audience = 'restricted' then
        select m.user_id into recipient_id from public.board_memberships m
        join auth.users u on u.id = m.user_id and u.email_confirmed_at is not null
        join public.portal_users p on p.id = m.user_id and p.active
        where m.scope = entity and m.revoked_at is null and lower(u.email) = lower(btrim(p_recipient_email))
        and m.user_id <> actor;
        if recipient_id is null then
            raise exception 'Choose another verified, active member of this Board scope.' using errcode = '22023';
        end if;
    end if;
    insert into public.board_concerns (author, author_name, scope, version_id, section_id, ordinal, audience, recipient, original_text)
    select actor, display_name, entity, p_version, section, p_ordinal, p_audience, recipient_id, btrim(p_text)
    from public.portal_users where id = actor and active returning id into concern_id;
    if concern_id is null then raise exception 'Board access is required.' using errcode = '42501'; end if;
    return concern_id;
end;
$$;

create function public.board_concern_event(p_id uuid, p_kind text, p_body text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
    actor uuid := auth.uid();
    concern public.board_concerns%rowtype;
begin
    select * into concern from public.board_concerns where id = p_id for update;
    if not found or not public.board_has_access(concern.scope)
        or (concern.author <> actor and concern.audience <> 'board' and concern.recipient is distinct from actor) then
        raise exception 'This concern is unavailable.' using errcode = '42501';
    end if;
    if p_kind is null or p_kind not in ('reply', 'correction', 'in_review', 'closed', 'open')
        or length(coalesce(btrim(p_body), '')) not between 1 and 4000 then
        raise exception 'Enter a note for this action.' using errcode = '22023';
    end if;
    if p_kind <> 'reply' and concern.author <> actor then
        raise exception 'Only the author can correct or change the status of this concern.' using errcode = '42501';
    end if;
    if p_kind in ('in_review','closed','open') then
        update public.board_concerns set status = p_kind where id = p_id;
    end if;
    insert into public.board_concern_events (concern_id, author, author_name, kind, body)
    select p_id, actor, display_name, p_kind, btrim(p_body) from public.portal_users where id = actor and active;
end;
$$;
revoke all on function public.board_submit_concern(text,integer,text,text,text),
    public.board_concern_event(uuid,text,text) from public, anon;
grant execute on function public.board_submit_concern(text,integer,text,text,text),
    public.board_concern_event(uuid,text,text) to authenticated;

notify pgrst, 'reload schema';
commit;
