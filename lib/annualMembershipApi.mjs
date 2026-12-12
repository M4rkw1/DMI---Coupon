import { ANNUAL_MEMBERSHIP_FEE } from './annualConfig.mjs';
import { randomUUID } from 'node:crypto';
import { SEASON, changeLeague, leagueIsReleased } from './annualLeague.mjs';
import { verifiedPlayer } from './playerIdentity.mjs';

export function createAnnualMembershipHandler({supabaseAdmin,verify=verifiedPlayer}) {
  return async function handler(req,res) {
    res.setHeader('Cache-Control','private, no-store');
    if (!['GET','POST'].includes(req.method)) return res.status(405).json({error:'Method not allowed'});
    try {
      const db=supabaseAdmin();
      let user;
      for(let attempt=0;attempt<3;attempt++) {
        const league=await db.from('annual_league_seasons').select('*').eq('year',SEASON).single();
        if(league.error) throw league.error;
        const row=league.data;
        // Fail closed even for direct POSTs and signed-in players before release.
        if(!leagueIsReleased(row.data)) return res.status(req.method==='GET'?200:403).json(req.method==='GET'?{released:false}:{error:'League registration is not open yet.'});
        user=await verify(db,req.headers.authorization);
        if(!user && req.method==='POST') return res.status(401).json({error:'Sign in to your player account before joining.'});
        const profile=user ? await db.from('player_profiles').select('id,user_id,name,department').eq('user_id',user.id).maybeSingle() : {data:null};
        if(profile.error)throw profile.error;
        const member=user ? row.data.members.find(m=>m.userId===user.id || (profile.data?.id && m.playerId===profile.data.id)) : null;
        if(req.method==='GET' || member) return res.status(200).json({released:true,year:SEASON,membershipFee:ANNUAL_MEMBERSHIP_FEE,membership:member?{name:member.name,paid:member.paid}:null});
        let data;
        try {data=changeLeague(row.data,'join',{accepted:req.body?.accepted},{id:randomUUID(),now:new Date().toISOString(),profile:profile.data});}
        catch(e){return res.status(400).json({error:e.message});}
        const saved=await db.from('annual_league_seasons').update({data,revision:row.revision+1}).eq('year',SEASON).eq('revision',row.revision).select().maybeSingle();
        if(saved.error)throw saved.error;
        if(saved.data) return res.status(200).json({released:true,year:SEASON,membershipFee:ANNUAL_MEMBERSHIP_FEE,membership:{name:profile.data.name,paid:false}});
      }
      return res.status(409).json({error:'Membership is being updated. Please try joining again.'});
    } catch(e) {
      return res.status(e.status||503).json({error:e.status?e.message:'Unable to load annual membership. Please try again.'});
    }
  };
}
