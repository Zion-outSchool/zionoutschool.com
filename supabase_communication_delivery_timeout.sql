-- Correct the existing scheduler's ignored timeout GUC without changing its URL,
-- credentials, recipient handling, schedule or HTTP-status check. This sends no mail.
begin;
do $patch$
declare worker_job record; old_setting text := $$perform set_config('http.curlopt_timeout_msec', '140000', true);$$;
 new_setting text := $$perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '140000');$$;
begin
 select jobid, command into worker_job from cron.job where jobname='zion-portal-communication-delivery';
 if not found then raise exception 'The communication delivery job is missing; inspect its setup before changing it.';end if;
 if position(new_setting in worker_job.command)>0 then return;end if;
 if position(old_setting in worker_job.command)=0 then raise exception 'The delivery job changed; review it before applying this patch.';end if;
 perform cron.alter_job(job_id:=worker_job.jobid, command:=replace(worker_job.command,old_setting,new_setting));
end;
$patch$;
commit;
