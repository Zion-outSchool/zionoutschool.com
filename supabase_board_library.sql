begin;

alter table public.board_source_versions drop constraint board_source_versions_source_kind_check;
alter table public.board_source_versions add constraint board_source_versions_source_kind_check
    check (source_kind in ('school_bylaws','network_bylaws','articles','explanation','policy'));

alter table public.board_source_versions drop constraint board_source_versions_source_status_check;
alter table public.board_source_versions add constraint board_source_versions_source_status_check
    check (source_status in ('proposal_review','conformed_reference','filed_verified','explanatory','draft'));

alter table public.board_source_passages drop constraint board_source_passages_content_kind_check;
alter table public.board_source_passages add constraint board_source_passages_content_kind_check
    check (content_kind in ('operative','reader_guide','scripture','front_matter','printed_toc',
        'adoption_form','heading','explanation','reference_text'));

commit;
