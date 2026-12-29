-- Read-only; run on ucsvrupzbzxevevxyrje, not the school database.
select jsonb_build_object(
 'portal_bridge',to_regprocedure('public.ww_portal_access(uuid,uuid,uuid,text,text)') is not null
   and has_function_privilege('service_role','public.ww_portal_access(uuid,uuid,uuid,text,text)','execute')
   and not has_function_privilege('authenticated','public.ww_portal_access(uuid,uuid,uuid,text,text)','execute')
   and not has_function_privilege('anon','public.ww_portal_access(uuid,uuid,uuid,text,text)','execute'),
 'private_leases',(select count(*)=2 from pg_tables where schemaname='ww_private'
   and tablename in ('portal_identities','portal_leases') and rowsecurity),
 'session_gating',position('auth.sessions' in pg_get_functiondef('ww_private.actor()'::regprocedure))>0,
 'desk_image_previews',position('preview_image_path' in pg_get_functiondef('ww_private.home()'::regprocedure))>0,
 'school_only_classrooms',exists(select 1 from pg_trigger where tgname='ww_school_member' and tgenabled<>'D')
   and exists(select 1 from information_schema.columns where table_schema='public' and table_name='ww_classes' and column_name='portal_managed'),
 'category_browsing',to_regprocedure('public.ww_browse(text,text,text,text,uuid,jsonb)') is not null
   and exists(select 1 from pg_proc where oid='public.ww_browse(text,text,text,text,uuid,jsonb)'::regprocedure and not prosecdef)
   and has_function_privilege('anon','public.ww_browse(text,text,text,text,uuid,jsonb)','execute')
   and exists(select 1 from pg_indexes where schemaname='public' and indexname='ww_segments_visible_thread')
   and exists(select 1 from pg_indexes where schemaname='public' and indexname='ww_activities_genre_created'),
 'thread_total_violations',(select count(*) from public.ww_threads t where
   t.segment_count<>(select count(*) from public.ww_segments s where s.thread_id=t.id) or
   t.total_words<>(select coalesce(sum(word_count),0) from public.ww_segments s where s.thread_id=t.id and not s.hidden))
) as writing_audit;
