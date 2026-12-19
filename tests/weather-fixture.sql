-- Disposable database only; minimal portal fixture, never run against production.
create role anon;create role authenticated;create role service_role;
create schema auth;create schema storage;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
create table public.portal_users(id uuid primary key references auth.users(id),display_name text,role text,active boolean default true);
create table storage.objects(bucket_id text,name text);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function public.current_portal_role() returns text language sql stable security definer set search_path='' as $$select role from public.portal_users where id=auth.uid() and active$$;
create table public.communication_posts(id uuid primary key,kind text,title text,body text,document_name text,course_id uuid,archived_at timestamptz);
create table public.communication_delivery(id uuid primary key default gen_random_uuid(),post_id uuid references public.communication_posts(id),family_id uuid references public.portal_users(id),state text default 'pending',attempts integer default 0,next_attempt_at timestamptz default now(),unique(post_id,family_id));
create or replace function public.communication_publish(
    post_id uuid, post_kind text, post_title text, post_body text, file_name text, email_families boolean
) returns integer language plpgsql security definer set search_path = ''
as $$
declare queued integer := 0;
begin
    if public.current_portal_role() is distinct from 'admin' then
        raise exception 'Administrator access required.' using errcode = '42501';
    end if;
    if post_kind = 'document' and not exists (select 1 from storage.objects o
        where o.bucket_id = 'portal-documents' and o.name = post_id::text || '/document.pdf') then
        raise exception 'Upload the PDF before publishing.' using errcode = '22023';
    end if;
    insert into public.communication_posts (id, kind, title, body, document_name)
    values (post_id, post_kind, btrim(post_title), btrim(post_body), nullif(btrim(file_name), ''))
    on conflict (id) do nothing;
    if not found then
        if not exists (select 1 from public.communication_posts p where p.id = post_id and p.course_id is null and p.kind = post_kind
            and p.title = btrim(post_title) and p.body = btrim(post_body)
            and p.document_name is not distinct from nullif(btrim(file_name), '')) then
            raise exception 'This post could not be saved.' using errcode = '22023';
        end if;
        return (select count(*)::integer from public.communication_delivery d where d.post_id = communication_publish.post_id);
    end if;
    if email_families then
        insert into public.communication_delivery (post_id, family_id)
        select communication_publish.post_id, p.id
        from public.portal_users p join auth.users u on u.id = p.id
        where p.active and p.role = 'family' and u.email_confirmed_at is not null and nullif(u.email,'') is not null;
        get diagnostics queued = row_count;
    end if;
    return queued;
end;
$$;
