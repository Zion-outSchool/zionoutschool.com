begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('writing-documents','writing-documents',false,5242880,array['application/pdf','text/plain']) on conflict(id) do nothing;
create policy ww_documents_insert on storage.objects for insert to authenticated with check(bucket_id='writing-documents' and split_part(name,'/',1)=ww_private.actor()::text and ww_private.teacher());
create policy ww_documents_read on storage.objects for select to authenticated using(bucket_id='writing-documents' and split_part(name,'/',1)=ww_private.actor()::text);
create policy ww_documents_delete on storage.objects for delete to authenticated using(bucket_id='writing-documents' and split_part(name,'/',1)=ww_private.actor()::text);
commit;
