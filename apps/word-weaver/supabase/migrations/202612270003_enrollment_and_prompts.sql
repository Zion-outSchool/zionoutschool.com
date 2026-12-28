begin;
alter table public.ww_prompts add column version integer not null default 1;
create function ww_private.join_class(p_code text,p_token text) returns uuid language plpgsql security definer set search_path='' as $$
 declare uid uuid:=ww_private.require_actor(); i public.ww_invitations; begin
 if not exists(select 1 from public.ww_profiles where id=uid and role='student') then raise exception 'Student access required' using errcode='42501'; end if;
 select i0.* into i from public.ww_invitations i0 join public.ww_classes c on c.id=i0.class_id where c.join_code=upper(btrim(p_code)) and not c.archived and i0.token_hash=encode(extensions.digest(p_token,'sha256'),'hex') for update of i0;
 if i.id is null or i.revoked or i.expires_at<=now() or i.lease_until>now() or i.claimed_at is not null then raise exception 'Invitation is invalid, expired, or already used'; end if;
 insert into public.ww_members(class_id,user_id) values(i.class_id,uid) on conflict(class_id,user_id) do update set active=true;
 update public.ww_invitations set claimed_by=uid,claimed_at=now() where id=i.id;
 perform ww_private.audit(i.class_id,uid,'class.joined'); return i.class_id; end;
$$;
create function ww_private.prompt_save(p_prompt uuid,p_body text,p_bank text[],p_image text,p_version int) returns void language plpgsql security definer set search_path='' as $$
 declare p public.ww_prompts; begin
 select * into p from public.ww_prompts where id=p_prompt for update;
 if not ww_private.owns_activity(p.activity_id) then raise exception 'Teacher access required' using errcode='42501'; end if;
 if p.version is distinct from p_version then raise exception 'This prompt changed. Refresh before editing.' using errcode='40001'; end if;
 if p_image is not null and p_image not like ww_private.actor()::text||'/%' then raise exception 'Illustration must belong to this teacher'; end if;
 if exists(select 1 from unnest(p_bank) word where length(word)>80) then raise exception 'Word-bank items must be at most 80 characters'; end if;
 update public.ww_prompts set body=p_body,word_bank=coalesce(p_bank,'{}'),image_path=p_image,version=version+1 where id=p_prompt;
 update public.ww_threads set published=false where prompt_id=p_prompt;
 end;
$$;
create function public.ww_join_class(p_code text,p_token text) returns uuid language sql set search_path='' as $$select ww_private.join_class(p_code,p_token);$$;
create function public.ww_prompt_save(p_prompt uuid,p_body text,p_bank text[],p_image text,p_version int) returns void language sql set search_path='' as $$select ww_private.prompt_save(p_prompt,p_body,p_bank,p_image,p_version);$$;
revoke all on function ww_private.join_class(text,text),ww_private.prompt_save(uuid,text,text[],text,int),public.ww_join_class(text,text),public.ww_prompt_save(uuid,text,text[],text,int) from public,anon;
grant execute on function ww_private.join_class(text,text),ww_private.prompt_save(uuid,text,text[],text,int),public.ww_join_class(text,text),public.ww_prompt_save(uuid,text,text[],text,int) to authenticated;
commit;
