do $test$
begin
 if not exists(select 1 from cron.job where jobname='zion-portal-communication-delivery'
  and command like '%http_set_curlopt(''CURLOPT_TIMEOUT_MS'', ''140000'')%'
  and command not like '%curlopt_timeout_msec%'
  and command like '%portal_communication_delivery_url%'
  and command like '%portal_communication_delivery_key%')then raise exception 'Timeout patch changed unrelated worker behavior';end if;
end;$test$;
