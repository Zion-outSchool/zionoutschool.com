begin;

alter table public.board_source_versions
    add column document_key text not null default 'school-bylaws',
    add column source_kind text not null default 'school_bylaws'
        check (source_kind in ('school_bylaws','network_bylaws','articles','explanation')),
    add column pdf_path text unique,
    add column pdf_sha256 text check (pdf_sha256 ~ '^[0-9a-f]{64}$'),
    add constraint board_pdf_metadata_pair check ((pdf_path is null) = (pdf_sha256 is null));
alter table public.board_source_versions drop constraint board_source_versions_source_status_check;
alter table public.board_source_versions add constraint board_source_versions_source_status_check
    check (source_status in ('proposal_review','conformed_reference','filed_verified','explanatory'));

alter table public.board_source_passages
    add column part_id text,
    add column node_id text,
    add column content_kind text check (content_kind in
        ('operative','reader_guide','scripture','front_matter','printed_toc','adoption_form','heading','explanation'));
alter table public.board_turns add column context_snapshot jsonb;

create table public.board_source_nodes (
    version_id text not null references public.board_source_versions(id),
    node_id text not null,
    parent_id text,
    part_id text,
    kind text not null check (kind in ('front_matter','scripture','printed_toc','part','section','adoption_form')),
    title text not null,
    first_ordinal integer not null,
    primary key (version_id,node_id),
    foreign key (version_id,parent_id) references public.board_source_nodes(version_id,node_id) deferrable initially deferred,
    foreign key (version_id,first_ordinal) references public.board_source_passages(version_id,ordinal) deferrable initially deferred
);
alter table public.board_source_passages add constraint board_passage_node
    foreign key (version_id,node_id) references public.board_source_nodes(version_id,node_id) deferrable initially deferred;

create table public.board_source_dependencies (
    version_id text not null references public.board_source_versions(id),
    dependency_key text not null,
    label text not null,
    note text not null,
    linked_version_id text references public.board_source_versions(id),
    primary key (version_id,dependency_key)
);
alter table public.board_source_nodes enable row level security;
alter table public.board_source_dependencies enable row level security;
revoke all on public.board_source_nodes, public.board_source_dependencies from public, anon, authenticated;
grant select on public.board_source_nodes, public.board_source_dependencies to authenticated;
create policy board_nodes_read on public.board_source_nodes for select to authenticated using (
    exists (select 1 from public.board_source_versions v where v.id=version_id)
);
create policy board_dependencies_read on public.board_source_dependencies for select to authenticated using (
    exists (select 1 from public.board_source_versions v where v.id=version_id)
    and (linked_version_id is null or exists (select 1 from public.board_source_versions v where v.id=linked_version_id))
);

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('board-source-pdfs','board-source-pdfs',false,20971520,array['application/pdf']);
create policy board_pdf_read on storage.objects for select to authenticated using (
    bucket_id = 'board-source-pdfs' and exists (
        select 1 from public.board_source_versions v where v.pdf_path = storage.objects.name
    )
);

create or replace function public.board_start_turn(p_version text, p_section text, p_ordinal integer, p_selection text,
    p_question text, p_model text, p_prompt text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
    actor uuid := auth.uid();
    entity text;
    turn_id uuid;
    snapshot jsonb;
begin
    select scope into entity from public.board_source_versions where id = p_version;
    if entity is null or not public.board_has_access(entity) then
        raise exception 'Board access is required.' using errcode = '42501';
    end if;
    if length(coalesce(btrim(p_question), '')) not between 1 and 2000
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
    select jsonb_build_object('version', v.id, 'document', v.title, 'documentKey', v.document_key,
        'versionLabel', v.version_label, 'status', v.source_status, 'scope', v.scope,
        'part', s.part_id, 'section', s.section_id, 'node', s.node_id, 'ordinal', s.ordinal,
        'page', s.page, 'firstLine', s.first_line, 'kind', s.content_kind,
        'selection', nullif(p_selection, ''))
    into snapshot from public.board_source_versions v join public.board_source_passages s on s.version_id=v.id
    where v.id=p_version and s.ordinal=p_ordinal;
    insert into public.board_turns (author, scope, version_id, section_id, ordinal, selected_text, question, model, prompt_version, context_snapshot)
    values (actor, entity, p_version, p_section, p_ordinal, nullif(p_selection, ''), btrim(p_question), p_model, p_prompt, snapshot)
    returning id into turn_id;
    return turn_id;
end;
$$;

notify pgrst, 'reload schema';
commit;
