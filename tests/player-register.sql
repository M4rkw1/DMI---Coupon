-- Run ONLY in an isolated Supabase staging database after the migration.
-- This transaction rolls back every fixture. It does not send email.
begin;
do $$
declare
 u uuid:=gen_random_uuid(); u2 uuid:=gen_random_uuid(); w uuid:=gen_random_uuid();
 e uuid:=gen_random_uuid(); e2 uuid:=gen_random_uuid(); p jsonb; p2 jsonb; original jsonb; result jsonb;
 rejected boolean;
begin
 insert into auth.users(id,email,email_confirmed_at) values(u,'rig-staging-one@example.invalid',now()),(u2,'rig-staging-two@example.invalid',now());
 insert into public.coupon_weeks(id,title,is_current,is_published) values(w,'Rollback-only account test',false,false);
 insert into public.entries(id,week_id,name,department,predictions,paid) values(e,w,'Same Name','Deck','{"fixture":{"home":1,"away":0}}',true),(e2,w,'Same Name','Deck','{}',false);
 select to_jsonb(entries) into original from public.entries where id=e;
 rejected:=false;
 begin perform public.import_historical_player(e,null,false); exception when others then rejected:=true; end;
 if not rejected then raise exception 'Import accepted without manual review'; end if;
 p:=public.import_historical_player(e,null,true);
 p2:=public.import_historical_player(e2,null,true);
 if p->>'id'=p2->>'id' then raise exception 'Duplicate names silently merged'; end if;
 if (select to_jsonb(entries) from public.entries where id=e)<>original then raise exception 'Historical entry changed'; end if;
 rejected:=false;
 begin perform public.import_historical_player(e,(p2->>'id')::uuid,true); exception when others then rejected:=true; end;
 if not rejected then raise exception 'Already linked entry reassigned'; end if;
 insert into public.player_claims(player_id,email,token_hash,expires_at) values((p->>'id')::uuid,'rig-staging-one@example.invalid',repeat('a',64),now()+interval '1 day');
 rejected:=false;
 begin perform public.claim_player(u2,'rig-staging-two@example.invalid',repeat('a',64)); exception when others then rejected:=true; end;
 if not rejected then raise exception 'Wrong email claimed player'; end if;
 update public.player_claims set expires_at=now()-interval '1 minute' where player_id=(p->>'id')::uuid;
 rejected:=false;
 begin perform public.claim_player(u,'rig-staging-one@example.invalid',repeat('a',64)); exception when others then rejected:=true; end;
 if not rejected then raise exception 'Expired invitation accepted'; end if;
 update public.player_claims set expires_at=now()+interval '1 day' where player_id=(p->>'id')::uuid;
 result:=public.claim_player(u,'rig-staging-one@example.invalid',repeat('a',64));
 if result->>'user_id'<>u::text then raise exception 'Claim did not attach account'; end if;
 if not exists(select 1 from public.player_entry_links where entry_id=e and user_id=u and player_id=(p->>'id')::uuid) then raise exception 'Historical link lost'; end if;
 rejected:=false;
 begin perform public.claim_player(u,'rig-staging-one@example.invalid',repeat('a',64)); exception when others then rejected:=true; end;
 if not rejected then raise exception 'Invitation replay accepted'; end if;
 result:=public.submit_player_entry(u,w,'{}');
 if result->>'name'<>'Same Name' or result->>'department'<>'Deck' then raise exception 'Saved profile not used'; end if;
 delete from auth.users where id=u;
 if not exists(select 1 from public.player_profiles where id=(p->>'id')::uuid and user_id is null) then raise exception 'Identity deleted with auth'; end if;
 if not exists(select 1 from public.player_entry_links where entry_id=e and player_id=(p->>'id')::uuid) then raise exception 'History link deleted with auth'; end if;
 if has_table_privilege('anon','public.player_profiles','SELECT') or has_table_privilege('authenticated','public.player_claims','SELECT') or has_table_privilege('authenticated','public.player_entry_links','UPDATE') then raise exception 'Private tables accessible'; end if;
 if has_function_privilege('authenticated','public.claim_player(uuid,text,text)','EXECUTE') or has_function_privilege('anon','public.import_historical_player(uuid,uuid,boolean)','EXECUTE') then raise exception 'Private RPC executable'; end if;
 raise notice 'All staging player-register checks passed; rolling back fixtures';
end $$;
rollback;
