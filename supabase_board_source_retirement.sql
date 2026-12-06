begin;

alter table public.board_source_versions add column if not exists retired_at timestamptz;

-- The source, text and PDF policies inherit this visibility check.
alter policy board_versions_read on public.board_source_versions
using (retired_at is null and public.board_has_access(scope));

-- Source versions remain available to existing foreign keys and historical snapshots.
create or replace function public.board_require_current_source()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
    perform from public.board_source_versions v
    where v.id = new.version_id and v.retired_at is null for share;
    if not found then
        raise exception 'Open a current Board source before submitting.' using errcode = '22023';
    end if;
    return new;
end;
$$;
revoke all on function public.board_require_current_source() from public, anon, authenticated;

drop trigger if exists board_turn_current_source on public.board_turns;
create trigger board_turn_current_source before insert on public.board_turns
for each row execute function public.board_require_current_source();

drop trigger if exists board_concern_current_source on public.board_concerns;
create trigger board_concern_current_source before insert on public.board_concerns
for each row execute function public.board_require_current_source();

commit;
