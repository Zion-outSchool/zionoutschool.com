begin;

alter table public.workroom_jobs
    add column if not exists attachments jsonb not null default '[]'
        check (jsonb_typeof(attachments) = 'array' and jsonb_array_length(attachments) <= 10);

alter table public.workroom_jobs
    add column if not exists attachment_names jsonb
        generated always as (jsonb_path_query_array(attachments, '$[*].name')) stored;

notify pgrst, 'reload schema';

commit;
