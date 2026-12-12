begin;
-- Keep existing profile data and auth mappings; identity now outlives credentials.
alter table public.player_profiles add column id uuid not null default gen_random_uuid();
alter table public.player_profiles drop constraint player_profiles_pkey;
alter table public.player_profiles add primary key(id);
alter table public.player_profiles alter column user_id drop not null;
alter table public.player_profiles add unique(user_id);
alter table public.player_profiles drop constraint player_profiles_user_id_fkey;
alter table public.player_profiles add foreign key(user_id) references auth.users(id) on delete set null;
alter table public.player_entry_links add column player_id uuid references public.player_profiles(id);
update public.player_entry_links l set player_id=p.id from public.player_profiles p where p.user_id=l.user_id;
alter table public.player_entry_links alter column user_id drop not null;
alter table public.player_entry_links drop constraint player_entry_links_user_id_fkey;
alter table public.player_entry_links add foreign key(user_id) references auth.users(id) on delete set null;
-- Add stable identity to existing memberships without touching their IDs or scores.
update public.annual_league_seasons s set data=jsonb_set(s.data,'{members}',(
 select jsonb_agg(case when p.id is not null then m||jsonb_build_object('playerId',p.id) else m end)
 from jsonb_array_elements(s.data->'members') m left join public.player_profiles p on p.user_id::text=m->>'userId'
)),revision=revision+1
where exists(select 1 from jsonb_array_elements(s.data->'members') m join public.player_profiles p on p.user_id::text=m->>'userId');
create table public.player_claims (
 player_id uuid primary key references public.player_profiles(id),
 email text not null,
 token_hash text not null unique,
 expires_at timestamptz not null,
 claimed_at timestamptz
);
alter table public.player_claims enable row level security;
revoke all on public.player_claims from public,anon,authenticated;
grant all on public.player_claims to service_role;
revoke all on public.player_profiles from public,anon,authenticated;
grant all on public.player_entry_links to service_role;

create or replace function public.import_historical_player(p_entry_id uuid,p_player_id uuid default null,p_reviewed boolean default false)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare e jsonb; p public.player_profiles%rowtype; linked uuid;
begin
 if not p_reviewed then raise exception 'Review the selected entry and duplicate names first'; end if;
 -- Serialize imports of the same entry, including archived copies.
 perform pg_advisory_xact_lock(hashtextextended(p_entry_id::text,0));
 select player_id into linked from player_entry_links where entry_id=p_entry_id;
 if found then
   if p_player_id is not null and linked=p_player_id then select * into p from player_profiles where id=linked; return to_jsonb(p); end if;
   raise exception 'Entry already linked; review the existing player';
 end if;
 select to_jsonb(entries) into e from entries where id=p_entry_id;
 if e is null then
   select item into e from coupon_archives a cross join lateral jsonb_array_elements(coalesce(a.snapshot->'entries','[]')) item
   where item->>'id'=p_entry_id::text order by a.created_at desc limit 1;
 end if;
 if e is null then raise exception 'Historical entry not found'; end if;
 if p_player_id is null then
   insert into player_profiles(name,department) values(btrim(e->>'name'),coalesce(e->>'department','')) returning * into p;
 else
   select * into strict p from player_profiles where id=p_player_id for update;
 end if;
 insert into player_entry_links(entry_id,player_id,user_id) values(p_entry_id,p.id,p.user_id);
 return to_jsonb(p);
end; $$;

create or replace function public.claim_player(p_user_id uuid,p_email text,p_token_hash text)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare c public.player_claims%rowtype; p public.player_profiles%rowtype;
begin
 -- Prevent competing claims and profile setup for one authenticated account.
 perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,0));
 select * into c from player_claims where token_hash=p_token_hash for update;
 if not found or c.claimed_at is not null or c.expires_at<=now() or lower(c.email)<>lower(p_email) then
   raise exception 'Invitation invalid, expired or for a different verified email';
 end if;
 if not exists(select 1 from auth.users where id=p_user_id and lower(email)=lower(p_email) and email_confirmed_at is not null) then raise exception 'Verified email required'; end if;
 select * into strict p from player_profiles where id=c.player_id for update;
 if p.user_id is not null or exists(select 1 from player_profiles where user_id=p_user_id) then raise exception 'Profile already claimed or account already has a profile; ask the admin'; end if;
 update player_profiles set user_id=p_user_id,updated_at=now() where id=p.id returning * into p;
 update player_entry_links set user_id=p_user_id where player_id=p.id;
 update player_claims set claimed_at=now() where player_id=p.id;
 -- Membership ID, payments and points remain intact. Increment revision to guard admin writes.
 update annual_league_seasons s set data=jsonb_set(s.data,'{members}',(
   select jsonb_agg(case when m->>'playerId'=p.id::text then m||jsonb_build_object('userId',p_user_id) else m end)
   from jsonb_array_elements(s.data->'members') m)), revision=revision+1
 where exists(select 1 from jsonb_array_elements(s.data->'members') m where m->>'playerId'=p.id::text);
 return to_jsonb(p);
end; $$;

create or replace function public.submit_player_entry(p_user_id uuid,p_week_id uuid,p_predictions jsonb)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare p public.player_profiles%rowtype; e public.entries%rowtype;
begin
 select * into strict p from player_profiles where user_id=p_user_id;
 insert into entries(week_id,name,department,predictions,paid,payment_method)
 values(p_week_id,p.name,p.department,p_predictions,false,'') returning * into e;
 insert into player_entry_links(entry_id,user_id,player_id) values(e.id,p_user_id,p.id);
 return to_jsonb(e);
end; $$;
revoke all on function public.import_historical_player(uuid,uuid,boolean),public.claim_player(uuid,text,text),public.submit_player_entry(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.import_historical_player(uuid,uuid,boolean),public.claim_player(uuid,text,text),public.submit_player_entry(uuid,uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
