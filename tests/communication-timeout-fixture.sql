-- Disposable database only. Mock cron metadata, not any HTTP or email operation.
create schema cron;
create table cron.job(jobid bigint primary key,jobname text,command text);
create function cron.alter_job(job_id bigint,schedule text default null,command text default null,database text default null,username text default null,active boolean default null)
returns void language sql as $$update cron.job j set command=alter_job.command where j.jobid=alter_job.job_id$$;
insert into cron.job values(1,'zion-portal-communication-delivery',$cmd$do $portal$
begin
 perform set_config('http.curlopt_timeout_msec', '140000', true);
 -- Preserve this fixture URL/key lookup and status check verbatim.
 perform 'portal_communication_delivery_url';
 perform 'portal_communication_delivery_key';
end;$portal$;$cmd$);
