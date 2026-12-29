begin;
-- Index-only contribution counts: hidden writing never increases engagement.
create index ww_segments_visible_thread on public.ww_segments(thread_id) where not hidden;
create index ww_activities_genre_created on public.ww_activities(genre,created_at desc,id desc);

-- Additive endpoint keeps older clients working. Every page applies visibility,
-- category and ranking BEFORE its limit. Public counts include published work only.
create function ww_private.browse(
 p_scope text default 'shelf',p_kind text default 'activities',p_genre text default null,
 p_sort text default 'newest',p_class uuid default null,p_cursor jsonb default null
) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare uid uuid; result jsonb;
begin
 if p_scope is null or p_scope not in ('desk','shelf') or p_kind is null or p_kind not in ('activities','stories')
   or p_sort is null or p_sort not in ('newest','engaged') or length(p_genre)>60
   or (p_kind='stories' and p_scope<>'shelf') then
  raise exception 'Invalid browse options' using errcode='22023';
 end if;
 if p_cursor is not null and (jsonb_typeof(p_cursor)<>'object' or not p_cursor ?& array['score','date','id']) then
  raise exception 'Invalid page cursor' using errcode='22023';
 end if;
 if p_scope='desk' then uid:=ww_private.require_actor(); end if;
 if p_kind='activities' then
  with eligible as not materialized (
   select a.* from public.ww_activities a where
    (p_class is null or a.class_id=p_class) and
    case when p_scope='shelf' then a.audience='public' and a.status<>'draft'
    else a.id in (
      select id from public.ww_activities where owner_id=uid
      union select a0.id from public.ww_activities a0 join public.ww_members m on m.class_id=a0.class_id where m.user_id=uid and m.active
      union select t.activity_id from public.ww_threads t join public.ww_subscriptions sub on sub.thread_id=t.id where sub.user_id=uid
    ) and ww_private.can_activity(a.id) end
  ), ranked as (
   select a.*,case when p_sort='engaged' then (select count(*) from public.ww_segments s
     join public.ww_threads t on t.id=s.thread_id where t.activity_id=a.id and not s.hidden
      and (p_scope='desk' or t.published)) else 0 end score
   from eligible a where p_genre is null or a.genre=p_genre
  ), page as materialized (
   select * from ranked a where p_cursor is null or (score,created_at,id)<
    ((p_cursor->>'score')::bigint,(p_cursor->>'date')::timestamptz,(p_cursor->>'id')::uuid)
   order by score desc,created_at desc,id desc limit 31
  ), shown as (select * from page order by score desc,created_at desc,id desc limit 30)
  select jsonb_build_object(
   'items',coalesce((select jsonb_agg(jsonb_build_object(
     'id',a.id,'title',a.title,'description',a.description,'genre',a.genre,'status',a.status,
     'min_words',a.min_words,'max_words',a.max_words,'created_at',a.created_at,
     'engagement_count',case when p_sort='engaged' then a.score else (select count(*) from public.ww_segments s
       join public.ww_threads t on t.id=s.thread_id where t.activity_id=a.id and not s.hidden
        and (p_scope='desk' or t.published)) end,
     'preview_image_path',case when p_scope='desk' then (select p.image_path from public.ww_prompts p
       where p.activity_id=a.id and p.image_path is not null and p.image_path<>'' order by p.created_at,p.id limit 1) end
    ) order by score desc,created_at desc,id desc) from shown a),'[]'),
   'categories',coalesce((select jsonb_agg(genre order by genre) from (select distinct genre from eligible) c),'[]'),
   'next_cursor',case when (select count(*) from page)>30 then (select jsonb_build_object('score',score,'date',created_at,'id',id)
      from shown order by score,created_at,id limit 1) end
  ) into result;
 else
  with eligible as not materialized (
   select t.id,t.title,t.total_words,t.updated_at,a.genre from public.ww_threads t
    join public.ww_activities a on a.id=t.activity_id where t.published
  ), ranked as (
   select t.*,case when p_sort='engaged' then (select count(*) from public.ww_segments s where s.thread_id=t.id and not s.hidden) else 0 end score
   from eligible t where p_genre is null or t.genre=p_genre
  ), page as materialized (
   select * from ranked t where p_cursor is null or (score,updated_at,id)<
    ((p_cursor->>'score')::bigint,(p_cursor->>'date')::timestamptz,(p_cursor->>'id')::uuid)
   order by score desc,updated_at desc,id desc limit 31
  ), shown as (select * from page order by score desc,updated_at desc,id desc limit 30)
  select jsonb_build_object(
   'items',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'total_words',t.total_words,
      'genre',t.genre,'updated_at',t.updated_at,
      'engagement_count',case when p_sort='engaged' then t.score else (select count(*) from public.ww_segments s where s.thread_id=t.id and not s.hidden) end
     ) order by score desc,updated_at desc,id desc) from shown t),'[]'),
   'categories',coalesce((select jsonb_agg(genre order by genre) from (select distinct genre from eligible) c),'[]'),
   'next_cursor',case when (select count(*) from page)>30 then (select jsonb_build_object('score',score,'date',updated_at,'id',id)
      from shown order by score,updated_at,id limit 1) end
  ) into result;
 end if;
 return result;
end;
$$;
create function public.ww_browse(
 p_scope text default 'shelf',p_kind text default 'activities',p_genre text default null,
 p_sort text default 'newest',p_class uuid default null,p_cursor jsonb default null
) returns jsonb language sql security invoker set search_path='' as $$
 select ww_private.browse(p_scope,p_kind,p_genre,p_sort,p_class,p_cursor);
$$;
revoke all on function ww_private.browse(text,text,text,text,uuid,jsonb),public.ww_browse(text,text,text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function ww_private.browse(text,text,text,text,uuid,jsonb),public.ww_browse(text,text,text,text,uuid,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;
