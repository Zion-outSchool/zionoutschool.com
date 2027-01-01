-- Read-only release audit. Expected to return only feature status, never student records or secrets.
with checks(feature, live) as (
    values
      ('Class enrollment and administrator requests',
       to_regprocedure('public.zion_enrollment(text,jsonb)') is not null
       and has_function_privilege('authenticated',to_regprocedure('public.zion_enrollment(text,jsonb)'),'execute')
       and not has_function_privilege('anon',to_regprocedure('public.zion_enrollment(text,jsonb)'),'execute')
       and not (select prosecdef from pg_proc where oid=to_regprocedure('public.zion_enrollment(text,jsonb)'))
       and (select prosecdef from pg_proc where oid=to_regprocedure('portal_rosters.manage(text,jsonb)'))
       and not has_function_privilege('authenticated',to_regprocedure('portal_rosters.overview(uuid,boolean)'),'execute')
       and not has_schema_privilege('anon',to_regnamespace('portal_rosters'),'usage')
       and not has_table_privilege('authenticated',to_regclass('portal_rosters.requests'),'select,insert,update,delete')
       and exists(select from pg_tables where schemaname='portal_rosters' and tablename='requests' and rowsecurity)
       and exists(select from pg_policies where schemaname='public' and tablename='gradebook_enrollments'
         and policyname='gradebook_enrollment_admin_manage')
       and not exists(select from pg_policies where schemaname='public' and tablename='gradebook_enrollments'
         and policyname='gradebook_enrollment_manage')),
      ('WWK assessment inbox and gradebook',
       to_regprocedure('public.zion_wwk(text,jsonb)') is not null
       and has_function_privilege('authenticated',to_regprocedure('public.zion_wwk(text,jsonb)'),'execute')
       and not has_function_privilege('anon',to_regprocedure('public.zion_wwk(text,jsonb)'),'execute')
       and not (select prosecdef from pg_proc where oid=to_regprocedure('public.zion_wwk(text,jsonb)'))
       and not has_schema_privilege('anon',to_regnamespace('wwk'),'usage')
       and not has_function_privilege('authenticated',to_regprocedure('wwk.inbox(uuid)'),'execute')
       and not has_table_privilege('authenticated',to_regclass('wwk.work'),'select')
       and not has_table_privilege('authenticated',to_regclass('wwk.classes'),'select')
       and (select count(*)=6 from pg_tables where schemaname='wwk' and rowsecurity)
       and to_regprocedure('public.gradebook_save_marks(uuid,jsonb)') is not null),
      ('WWK assessment pacing',
       exists(select from pg_proc where oid=to_regprocedure('wwk.inbox(uuid)') and not prosecdef
         and position('zion_study.open_parts(r.through_part' in prosrc)>0 and not has_function_privilege('authenticated',oid,'execute'))
       and exists(select from pg_proc where oid=to_regprocedure('wwk.request(text,jsonb)') and prosecdef
         and position('zion_study.open_parts(rl.through_part' in prosrc)>0
         and position('part_limit:=zion_study.open_parts(part_limit' in prosrc)>0
         and has_function_privilege('authenticated',oid,'execute') and not has_function_privilege('anon',oid,'execute'))),
      ('Word Weaver verified portal sign-in',
       to_regprocedure('public.zion_word_weaver_identity()') is not null
       and has_function_privilege('authenticated',to_regprocedure('public.zion_word_weaver_identity()'),'execute')
       and not has_function_privilege('anon',to_regprocedure('public.zion_word_weaver_identity()'),'execute')
       and not has_function_privilege('anon',to_regprocedure('zion_writing_bridge.identity()'),'execute')
       and not has_schema_privilege('anon',to_regnamespace('zion_writing_bridge'),'usage')
       and (select provolatile='v' from pg_proc where oid=to_regprocedure('public.zion_word_weaver_identity()'))),
      ('Student Portal permissions',
       to_regprocedure('public.zion_study(text,jsonb)') is not null
       and to_regprocedure('public.zion_study_invitation(uuid,uuid,text,uuid)') is not null
       and has_function_privilege('authenticated',to_regprocedure('public.zion_study(text,jsonb)'),'execute')
       and not has_function_privilege('anon',to_regprocedure('public.zion_study(text,jsonb)'),'execute')
       and not has_function_privilege('authenticated',to_regprocedure('public.zion_study_invitation(uuid,uuid,text,uuid)'),'execute')
       and not has_function_privilege('anon',to_regprocedure('public.zion_study_invitation(uuid,uuid,text,uuid)'),'execute')
       and has_function_privilege('service_role',to_regprocedure('public.zion_study_invitation(uuid,uuid,text,uuid)'),'execute')
       and not has_schema_privilege('authenticated',to_regnamespace('zion_study'),'usage')
       and not has_schema_privilege('anon',to_regnamespace('zion_study'),'usage')
       and (select count(*)=5 from pg_tables where schemaname='zion_study' and tablename in ('logins','releases','work','notebook','reviews') and rowsecurity)),
      ('Gradebook roster administration',
        exists(select from pg_tables where schemaname='public' and tablename='gradebook_enrollments' and rowsecurity)
        and has_table_privilege('authenticated',to_regclass('public.gradebook_enrollments'),'insert')
        and not has_table_privilege('anon',to_regclass('public.gradebook_enrollments'),'insert')
        and exists(select from pg_policies where schemaname='public' and tablename='gradebook_enrollments'
          and policyname='gradebook_enrollment_admin_manage' and cmd='ALL' and 'authenticated'=any(roles)
          and regexp_replace(with_check,'(public[.]|::text|[()[:space:]])','','g')='current_portal_role=''admin''')
        and not exists(select from pg_policies where schemaname='public' and tablename='gradebook_enrollments'
          and cmd in ('INSERT','ALL') and permissive='PERMISSIVE' and ('authenticated'=any(roles) or 'public'=any(roles))
          and policyname<>'gradebook_enrollment_admin_manage')),
      ('WWK individual pacing',
        exists(select from pg_tables where schemaname='zion_study' and tablename='individual_releases' and rowsecurity)
        and exists(select from information_schema.columns where table_schema='zion_study'
          and table_name='releases' and column_name='pace_version' and data_type='bigint')
        and not has_schema_privilege('authenticated',to_regnamespace('zion_study'),'usage')
        and not has_table_privilege('authenticated',to_regclass('zion_study.individual_releases'),'select,insert,update,delete')
        and not has_table_privilege('anon',to_regclass('zion_study.individual_releases'),'select,insert,update,delete')
        and not has_function_privilege('authenticated',to_regprocedure('zion_study.open_parts(integer,integer)'),'execute')
        and exists(select from pg_proc where oid=to_regprocedure('public.zion_study(text,jsonb)')
          and prosecdef and position('individual_releases' in prosrc)>0 and position('''pace''' in prosrc)>0
          and position('pendingReviews' in prosrc)>0 and position('paceVersion' in prosrc)>0 and position('zion_study.open_parts' in prosrc)>0
          and has_function_privilege('authenticated',oid,'execute') and not has_function_privilege('anon',oid,'execute'))),
      ('WWK concise explanations',
       (select position('regexp_matches' in prosrc)=0
         and position('a !~ ''[[:alnum:]א-תΑ-Ωα-ω]''' in prosrc)>0
         and position('makeword' in prosrc)>0
         and not has_function_privilege('authenticated',oid,'execute')
         and not has_function_privilege('anon',oid,'execute')
        from pg_proc where oid=to_regprocedure('zion_study.validate_part(integer,jsonb)'))),
      ('Mentoring and first reading',
        exists(select from pg_proc where oid=to_regprocedure('public.zion_mentoring(text,jsonb)')
          and not prosecdef and has_function_privilege('authenticated',oid,'execute')
          and not has_function_privilege('anon',oid,'execute'))
        and exists(select from pg_proc where oid=to_regprocedure('mentoring.request(text,jsonb)')
          and prosecdef and has_function_privilege('authenticated',oid,'execute')
          and not has_function_privilege('anon',oid,'execute'))
        and (select count(*)=5 from pg_class t join pg_namespace s on s.oid=t.relnamespace
          where ((s.nspname='mentoring' and relname in ('commitments','direct_start','guides','assignments'))
            or (s.nspname='wwk' and relname='form_sets')) and t.relrowsecurity
            and not has_table_privilege('authenticated',t.oid,'select,insert,update,delete')
            and not has_table_privilege('anon',t.oid,'select,insert,update,delete'))
        and exists(select from pg_proc where oid=to_regprocedure('public.zion_study(text,jsonb)')
          and position('mentoring.home(output,pupil_id)' in prosrc)>0 and position('mentoring.entry(e)' in prosrc)>0)
        and exists(select from pg_proc where oid=to_regprocedure('wwk.request(text,jsonb)')
          and position('wwk.form_sets' in prosrc)>0 and position('mentoring.entry(e)' in prosrc)>0)),
      ('Student study plans',
        exists(select from pg_tables where schemaname='zion_study' and tablename='study_plans' and rowsecurity)
        and not has_schema_privilege('authenticated',to_regnamespace('zion_study'),'usage')
        and not has_schema_privilege('anon',to_regnamespace('zion_study'),'usage')
        and not has_table_privilege('authenticated',to_regclass('zion_study.study_plans'),'select,insert,update,delete')
        and not has_table_privilege('anon',to_regclass('zion_study.study_plans'),'select,insert,update,delete')
        and not has_function_privilege('authenticated',to_regprocedure('zion_study.study_plan(uuid,jsonb)'),'execute')
        and not has_function_privilege('anon',to_regprocedure('zion_study.study_plan(uuid,jsonb)'),'execute')
        and exists(select from pg_proc where oid=to_regprocedure('public.zion_study(text,jsonb)')
          and prosecdef and position('''studyPlan''' in prosrc)>0 and position('zion_study.study_plan(pupil_id,args)' in prosrc)>0
          and has_function_privilege('authenticated',oid,'execute') and not has_function_privilege('anon',oid,'execute'))),
      ('Private word journal',
       to_regclass('zion_study.word_journal') is not null
       and to_regprocedure('public.zion_word_journal(text,jsonb)') is not null
       and has_function_privilege('authenticated',to_regprocedure('public.zion_word_journal(text,jsonb)'),'execute')
       and not has_function_privilege('anon',to_regprocedure('public.zion_word_journal(text,jsonb)'),'execute')
       and not has_schema_privilege('authenticated',to_regnamespace('zion_study'),'usage')
       and not has_schema_privilege('anon',to_regnamespace('zion_study'),'usage')
       and not has_table_privilege('authenticated',to_regclass('zion_study.word_journal'),'select,insert,update,delete')
       and not has_table_privilege('anon',to_regclass('zion_study.word_journal'),'select,insert,update,delete')
       and exists(select from pg_tables where schemaname='zion_study' and tablename='word_journal' and rowsecurity)),
      ('Weather text consent preparation (sending disabled)',
       to_regclass('public.weather_sms_consent_events') is not null
       and to_regprocedure('public.weather_sms_save(text,boolean,text,integer)') is not null
       and not has_table_privilege('authenticated','public.weather_sms_preferences','select')
       and not has_function_privilege('anon','public.weather_sms_coverage()','execute')),
      ('Weather school decisions and protected email workflow',
        to_regclass('public.weather_updates') is not null
        and to_regclass('public.weather_audit') is not null
        and to_regprocedure('public.weather_public_status(uuid)') is not null
        and to_regprocedure('public.weather_publish(uuid,integer,uuid,boolean)') is not null
        and to_regprocedure('public.weather_email_allowed(uuid)') is not null
        and exists (select 1 from pg_tables where schemaname='public' and tablename='weather_updates' and rowsecurity)
        and exists (select 1 from cron.job where jobname='zion-portal-communication-delivery' and active
                    and command like '%http_set_curlopt(''CURLOPT_TIMEOUT_MS'', ''140000'')%')
        and has_function_privilege('anon','public.weather_public_status(uuid)','execute')
        and not has_function_privilege('anon','public.weather_publish(uuid,integer,uuid,boolean)','execute')
        and not has_table_privilege('anon','public.weather_updates','select')),
      ('Workroom database and queue',
        to_regclass('public.workroom_jobs') is not null and exists (
            select 1 from information_schema.columns
            where table_schema='public' and table_name='workroom_jobs' and column_name='available_at'
        )),
      ('Workroom minute worker', exists (
            select 1 from cron.job where jobname='zion-ai-workroom' and active
        ) and (select count(*)=2 from vault.secrets
                where name in ('zion_workroom_worker_url','zion_workroom_worker_secret'))),
      ('Administrator student and class deletion',
        to_regprocedure('public.portal_delete_student(uuid)') is not null
        and to_regprocedure('public.portal_delete_course(uuid)') is not null),
      ('Family current grades and grade alerts',
        to_regprocedure('public.gradebook_family_courses(uuid)') is not null
        and to_regclass('public.gradebook_alert_events') is not null),
      ('K–8 Learning Record and math standards',
        to_regprocedure('public.middle_school(text,jsonb)') is not null
        and to_regprocedure('public.ms_high_school_courses(uuid)') is not null
        and to_regclass('public.k8_math_standards') is not null),
      ('Curriculum tracker and yearly proficiency settings',
        to_regprocedure('public.curriculum_tracker(text,jsonb)') is not null
        and to_regclass('public.ct_year_settings') is not null
        and to_regclass('public.ct_marks') is not null
        and to_regclass('public.ct_reports') is not null),
      ('Class dates and finalization rule', exists (
            select 1 from pg_trigger where tgname='gradebook_check_finalization_date' and tgenabled <> 'D'
        ) and (select count(*)=2 from information_schema.columns where table_schema='public'
            and table_name='gradebook_courses' and column_name in ('starts_on','ends_on'))),
      ('Newsletter PDF attachments',
        to_regprocedure('public.news_can_read_pdf(text)') is not null
        and exists (select 1 from storage.buckets where id='portal-news-pdfs' and not public)),
      ('Family daily class schedule',
        exists (select 1 from storage.buckets where id='portal-documents' and not public)
        and exists (select 1 from storage.objects
                    where bucket_id='portal-documents' and name='family-resources/daily-class-schedule.pdf')
        and exists (select 1 from pg_policies where schemaname='storage' and tablename='objects'
                    and policyname='family_daily_schedule_read' and cmd='SELECT' and 'authenticated'=any(roles))),
      ('Family daily class schedule display',
        to_regclass('public.family_daily_schedule') is not null
        and exists (select 1 from pg_tables where schemaname='public' and tablename='family_daily_schedule' and rowsecurity)
        and exists (select 1 from pg_policies where schemaname='public' and tablename='family_daily_schedule'
                    and policyname='family_daily_schedule_display_read' and cmd='SELECT' and 'authenticated'=any(roles))),
      ('Board Guide authorization and private source',
        to_regprocedure('public.board_has_access(text)') is not null
        and to_regprocedure('public.board_accept_invitation(text)') is not null
        and to_regprocedure('public.board_start_turn(text,text,integer,text,text,text,text)') is not null
        and exists (select 1 from pg_tables where schemaname='public' and tablename='board_source_passages' and rowsecurity)
        and exists (select 1 from pg_policies where schemaname='public' and tablename='board_source_passages'
                    and policyname='board_passages_read' and cmd='SELECT' and 'authenticated'=any(roles))),
      ('Board Guide document fidelity and private PDF',
        exists (select 1 from storage.buckets where id='board-source-pdfs' and not public)
        and exists (select 1 from pg_tables where schemaname='public' and tablename='board_source_nodes' and rowsecurity)
        and exists (select 1 from information_schema.columns where table_schema='public'
                    and table_name='board_turns' and column_name='context_snapshot')
        and exists (select 1 from pg_policies where schemaname='storage' and tablename='objects'
                    and policyname='board_pdf_read' and cmd='SELECT' and 'authenticated'=any(roles)))
)
select feature, case when live then 'live' else 'missing or pending' end as status
from checks order by feature;
