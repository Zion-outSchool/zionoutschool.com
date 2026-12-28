begin;
alter table public.ww_classes add column portal_managed boolean not null default false;
update public.ww_classes c set portal_managed=true where exists(select 1 from auth.users u
 where u.id=c.owner_id and u.raw_app_meta_data->>'portal_project'='zwoivkqmnriwtokpbmdo');
create function ww_private.class_identity() returns trigger language plpgsql security definer set search_path='' as $$
begin
 new.portal_managed:=exists(select 1 from auth.users u where u.id=new.owner_id
  and u.raw_app_meta_data->>'portal_project'='zwoivkqmnriwtokpbmdo');
 return new;
end;$$;
create trigger ww_class_identity before insert or update of owner_id,portal_managed on public.ww_classes
 for each row execute function ww_private.class_identity();
create function ww_private.school_member() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.ww_classes c where c.id=new.class_id and c.portal_managed)
 and not exists(select 1 from ww_private.portal_identities i where i.user_id=new.user_id)
 then raise exception 'Use your verified school account to join this writing classroom.' using errcode='42501';end if;
 return new;
end;$$;
create trigger ww_school_member before insert or update of user_id,class_id on public.ww_members
 for each row execute function ww_private.school_member();
revoke all on function ww_private.class_identity(),ww_private.school_member() from public,anon,authenticated;

create or replace function ww_private.reserve_invite(p_code text,p_token text,p_lease uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare i public.ww_invitations;begin
 select i0.* into i from public.ww_invitations i0 join public.ww_classes c on c.id=i0.class_id
 where c.join_code=upper(p_code) and not c.archived and not c.portal_managed
 and i0.token_hash=encode(extensions.digest(p_token,'sha256'),'hex') for update of i0;
 if i.id is null or i.revoked or i.claimed_at is not null or i.expires_at<=now() then raise exception 'Invitation is invalid or expired';end if;
 if i.lease_until>now() then raise exception 'This invitation is being activated. Please try again shortly';end if;
 update public.ww_invitations set lease_id=p_lease,lease_until=now()+interval '2 minutes' where id=i.id;
 return jsonb_build_object('id',i.id,'class_id',i.class_id,'display_name',i.display_name);
end;$$;

create or replace function ww_private.can_activity(aid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.ww_activities a where a.id=aid and
 (not exists(select 1 from auth.users owner_account where owner_account.id=a.owner_id
   and owner_account.raw_app_meta_data->>'portal_project'='zwoivkqmnriwtokpbmdo')
  or exists(select 1 from ww_private.portal_identities i where i.user_id=ww_private.actor())) and
 (a.owner_id=ww_private.actor() or (a.status<>'draft' and ww_private.actor() is not null and
 (a.audience='public' or (ww_private.in_class(a.class_id) and
 (a.audience='class' or exists(select 1 from public.ww_assignments x where x.activity_id=a.id and x.user_id=ww_private.actor())))))));
$$;
commit;
