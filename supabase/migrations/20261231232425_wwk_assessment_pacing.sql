-- Use the same per-enrollment limit for lessons, assessments, and both inboxes.
-- Apply after the WWK assessment pilot and individual pacing. No invitations or grade writes.
begin;
set local lock_timeout='3s';

do $sync$
declare
  inbox_def text; inbox_body text; request_def text; request_body text;
  roster_before text:='select e.id, r.through_part from public.gradebook_enrollments e';
  roster_after text:=$sql$select e.id, zion_study.open_parts(r.through_part,
    (select ir.through_part from zion_study.individual_releases ir where ir.enrollment=e.id and ir.course=c)) as through_part
  from public.gradebook_enrollments e$sql$;
  count_before text:='wwk.minpart(tt.unit)<=rl.through_part';
  count_after text:=$sql$wwk.minpart(tt.unit)<=zion_study.open_parts(rl.through_part,
        (select ir.through_part from zion_study.individual_releases ir where ir.enrollment=en.id and ir.course=en.course_id))$sql$;
  access_before text:=' active:=not exists(select from public.gradebook_final_courses where enrollment_id=e);';
  access_after text:=$sql$ part_limit:=zion_study.open_parts(part_limit,
    (select ir.through_part from zion_study.individual_releases ir where ir.enrollment=e and ir.course=c));
 active:=not exists(select from public.gradebook_final_courses where enrollment_id=e);$sql$;
begin
  if to_regclass('zion_study.individual_releases') is null
    or to_regprocedure('zion_study.open_parts(integer,integer)') is null then
    raise exception 'Install the individual pacing release first.';
  end if;
  -- Require the known assessment procedures or the exact result of applying this update.
  select pg_get_functiondef(oid),prosrc into inbox_def,inbox_body from pg_proc
    where oid=to_regprocedure('wwk.inbox(uuid)') and not prosecdef and not has_function_privilege('authenticated',oid,'execute');
  select pg_get_functiondef(oid),prosrc into request_def,request_body from pg_proc
    where oid=to_regprocedure('wwk.request(text,jsonb)') and prosecdef and not has_function_privilege('anon',oid,'execute');
  if inbox_body is null or request_body is null
    or md5(replace(inbox_body,roster_after,roster_before))<>'1d24ebfbc0969fb778c2363210a9f6a9'
    or md5(replace(replace(request_body,count_after,count_before),access_after,access_before))<>'798d509ea107618204f3116966de9071' then
    raise exception 'Check the installed WWK assessment procedures. No changes made.';
  end if;
  if position(roster_after in inbox_body)=0 then
    if position(roster_before in inbox_body)=0 then raise exception 'Check the student list for the inbox.';end if;
    execute replace(inbox_def,roster_before,roster_after);
  end if;
  if position(count_after in request_body)=0 or position(access_after in request_body)=0 then
    if position(count_before in request_body)=0 or position(access_before in request_body)=0 then
      raise exception 'Check the WWK access rules.';
    end if;
    execute replace(replace(request_def,count_before,count_after),access_before,access_after);
  end if;
end $sync$;
commit;
