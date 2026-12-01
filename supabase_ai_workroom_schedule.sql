-- Store the full worker URL and matching worker secret in Vault before running.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('zion-ai-workroom', '* * * * *', $job$
    select net.http_post(
        url := worker_url.decrypted_secret,
        headers := jsonb_build_object('Content-Type', 'application/json',
                                     'X-Workroom-Worker', worker_secret.decrypted_secret),
        body := '{}'::jsonb
    )
    from vault.decrypted_secrets worker_url
    cross join vault.decrypted_secrets worker_secret
    where worker_url.name = 'zion_workroom_worker_url'
      and worker_secret.name = 'zion_workroom_worker_secret';
$job$);
