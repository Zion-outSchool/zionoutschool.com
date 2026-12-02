begin;

-- Staff can read the same school schedule that appears in the Parent preview.
alter policy family_daily_schedule_read on storage.objects using (
    bucket_id = 'portal-documents'
    and name = 'family-resources/daily-class-schedule.pdf'
    and (select public.current_portal_role()) in ('family', 'teacher', 'staff', 'admin')
);

alter policy family_daily_schedule_display_read on public.family_daily_schedule using (
    (select public.current_portal_role()) in ('family', 'teacher', 'staff', 'admin')
);

commit;
