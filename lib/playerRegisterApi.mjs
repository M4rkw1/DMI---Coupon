import {randomBytes,createHash} from 'node:crypto';
import {verifiedPlayer} from './playerIdentity.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const claimHash=code=>createHash('sha256').update(code).digest('hex');
export function historicalCandidates(entries,archives) {
  const result=new Map();
  for(const a of archives) for(const e of a.snapshot?.entries||[]) if(uuid.test(e.id))result.set(e.id,{id:e.id,name:e.name,department:e.department||'',source:a.week_title||a.id});
  for(const e of entries)result.set(e.id,{id:e.id,name:e.name,department:e.department||'',source:e.week_id});
  return [...result.values()];
}
async function rows(db,table,columns) {
  const all=[];
  for(let start=0;;start+=500){const r=await db.from(table).select(columns).order('id').range(start,start+499);if(r.error)throw r.error;all.push(...r.data);if(r.data.length<500)return all;}
}
export function createRegisterHandler({supabaseAdmin,isAdmin}) {
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  if(!['GET','POST'].includes(req.method))return res.status(405).end();
  try {
   const db=supabaseAdmin(),body=req.body||{};
   if(req.method==='POST'&&body.action==='claim') {
    const user=await verifiedPlayer(db,req.headers.authorization);
    if(!user)return res.status(401).json({error:'Sign in with your verified email first.'});
    if(!/^[a-f0-9]{64}$/.test(body.code||''))return res.status(400).json({error:'Enter the complete private claim code.'});
    const r=await db.rpc('claim_player',{p_user_id:user.id,p_email:user.email,p_token_hash:claimHash(body.code)});
    if(r.error)return res.status(409).json({error:'Unable to claim: invitation expired, already used, wrong email, or account already has a profile. Ask the admin to review it.'});
    return res.json({profile:r.data});
   }
   if(!isAdmin(req))return res.status(403).json({error:'Admin access required.'});
   if(req.method==='GET'){
    const [profiles,entries,archives,links]=await Promise.all([rows(db,'player_profiles','id,user_id,name,department,phone'),rows(db,'entries','id,week_id,name,department'),rows(db,'coupon_archives','id,week_title,snapshot'),(async()=>{const all=[];for(let start=0;;start+=500){const r=await db.from('player_entry_links').select('entry_id,player_id').order('entry_id').range(start,start+499);if(r.error)throw r.error;all.push(...r.data);if(r.data.length<500)return all;}})()]);
    return res.json({profiles,entries:historicalCandidates(entries,archives).map(e=>({...e,playerId:links.find(l=>l.entry_id===e.id)?.player_id||null}))});
   }
   if(body.action==='import'){
    if(!uuid.test(body.entryId||'')||(body.playerId&&!uuid.test(body.playerId))||body.reviewed!==true)return res.status(400).json({error:'Select an entry and explicitly review duplicate identities.'});
    const r=await db.rpc('import_historical_player',{p_entry_id:body.entryId,p_player_id:body.playerId||null,p_reviewed:true});
    if(r.error)return res.status(409).json({error:'Import could not be saved. Reload and check whether the entry is already linked.'});
    return res.json({profile:r.data});
   }
   if(body.action==='invite'){
    if(!uuid.test(body.playerId||'')||typeof body.email!=='string'||body.email.length>254||!/^\S+@\S+\.\S+$/.test(body.email.trim()))return res.status(400).json({error:'Choose a player and their real email address.'});
    const p=await db.from('player_profiles').select('id,user_id').eq('id',body.playerId).single();
    if(p.error||p.data.user_id)return res.status(409).json({error:'Player missing or already claimed.'});
    const code=randomBytes(32).toString('hex'),expires=new Date(Date.now()+48*3600000).toISOString();
    const r=await db.from('player_claims').upsert({player_id:body.playerId,email:body.email.trim().toLowerCase(),token_hash:claimHash(code),expires_at:expires,claimed_at:null});
    if(r.error)throw r.error;
    return res.json({code,expires,message:'Give this code privately to this player. They must verify the specified email. Any earlier code has been revoked.'});
   }
   return res.status(400).json({error:'Unknown action.'});
  }catch(e){return res.status(e.status||503).json({error:e.status?e.message:'Player register unavailable. Check the player-register migration and try again.'});}
 };
}
