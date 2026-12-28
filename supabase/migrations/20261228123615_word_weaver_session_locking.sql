-- Student identity validation in zion_study takes a shared row lock.
-- PostgREST must use a read/write transaction even though no data is changed.
begin;
alter function zion_writing_bridge.identity() volatile;
alter function public.zion_word_weaver_identity() volatile;
commit;
