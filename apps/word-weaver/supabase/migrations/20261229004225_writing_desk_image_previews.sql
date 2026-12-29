begin;
-- Keep desk visibility and its 100-activity limit unchanged. The existing
-- (activity_id,created_at,id) prompt index supports this bounded image lookup.
create or replace function ww_private.home() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=ww_private.require_actor();result jsonb;
begin
 select jsonb_build_object(
  'profile',(select to_jsonb(p) from public.ww_profiles p where p.id=uid),
  'classes',coalesce((select jsonb_agg(c order by c.created_at desc) from
    (select * from public.ww_classes where ww_private.in_class(id) order by created_at desc limit 100)c),'[]'),
  'activities',coalesce((select jsonb_agg(a order by a.created_at desc,a.id desc) from (
    select visible.*,(select p.image_path from public.ww_prompts p
      where p.activity_id=visible.id and p.image_path is not null and p.image_path<>''
      order by p.created_at,p.id limit 1) as preview_image_path
    from (select * from public.ww_activities where id in (
      select id from public.ww_activities where owner_id=uid
      union select a.id from public.ww_activities a join public.ww_members m on m.class_id=a.class_id where m.user_id=uid and m.active
      union select t.activity_id from public.ww_threads t join public.ww_subscriptions sub on sub.thread_id=t.id where sub.user_id=uid
    ) and ww_private.can_activity(id) order by created_at desc,id desc limit 100) visible
  )a),'[]')) into result;
 return result;
end;
$$;
commit;
