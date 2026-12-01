begin;

-- Run after supabase_communications.sql. Store the PDF in the private portal-documents bucket.
drop policy if exists family_daily_schedule_read on storage.objects;
create policy family_daily_schedule_read on storage.objects for select to authenticated using (
    bucket_id = 'portal-documents'
    and name = 'family-resources/daily-class-schedule.pdf'
    and (select public.current_portal_role()) = 'family'
);

commit;
