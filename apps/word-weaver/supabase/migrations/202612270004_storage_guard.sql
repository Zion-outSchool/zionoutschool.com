-- Restrictive policies protect the new private buckets even if an old project
-- contains permissive storage policies that allow access to every bucket.
begin;
create function ww_private.can_storage(bucket text,path text) returns boolean language sql stable security definer set search_path='' as $$
 select ww_private.actor() is not null and (split_part(path,'/',1)=ww_private.actor()::text or (bucket='writing-media' and exists(select 1 from public.ww_prompts p where p.image_path=path and ww_private.can_activity(p.activity_id))));
$$;
revoke all on function ww_private.can_storage(text,text) from public;
grant execute on function ww_private.can_storage(text,text) to anon,authenticated,service_role;

create policy ww_storage_read_guard on storage.objects as restrictive for select to anon,authenticated using(
 bucket_id not in ('writing-media','writing-documents') or ww_private.can_storage(bucket_id,name));
create policy ww_storage_insert_guard on storage.objects as restrictive for insert to anon,authenticated with check(
 bucket_id not in ('writing-media','writing-documents') or (ww_private.teacher() and split_part(name,'/',1)=ww_private.actor()::text));
create policy ww_storage_update_guard on storage.objects as restrictive for update to anon,authenticated using(
 bucket_id not in ('writing-media','writing-documents') or (ww_private.teacher() and split_part(name,'/',1)=ww_private.actor()::text)) with check(
 bucket_id not in ('writing-media','writing-documents') or (ww_private.teacher() and split_part(name,'/',1)=ww_private.actor()::text));
create policy ww_storage_delete_guard on storage.objects as restrictive for delete to anon,authenticated using(
 bucket_id not in ('writing-media','writing-documents') or (ww_private.teacher() and split_part(name,'/',1)=ww_private.actor()::text));
commit;
