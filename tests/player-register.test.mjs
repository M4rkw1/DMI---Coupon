import test from 'node:test';
import assert from 'node:assert/strict';
import {createRegisterHandler,historicalCandidates,claimHash} from '../lib/playerRegisterApi.mjs';
import {changeLeague,emptyLeague} from '../lib/annualLeague.mjs';
import {publicAnnualLeague} from '../lib/annualPublic.mjs';
import {passwordAccess} from '../lib/passwordAccess.mjs';
const id='11111111-1111-4111-8111-111111111111';
const other='22222222-2222-4222-8222-222222222222';
async function request(db,body,admin=false,authorization){
 const res={code:200,setHeader(){},status(n){this.code=n;return this;},json(body){this.body=body;return this;},end(){}};
 await createRegisterHandler({supabaseAdmin:()=>db,isAdmin:()=>admin})({method:'POST',body,headers:{authorization}},res);return res;
}
test('historical candidates retain distinct identical names and collapse live/archive copies by entry ID only',()=>{
 const entries=[{id,name:'Sam',department:'Deck',week_id:'live'}];
 const archives=[{id:'archive',snapshot:{entries:[{id,name:'Sam'},{id:other,name:'Sam',department:'Deck'}]}}];
 const result=historicalCandidates(entries,archives);assert.equal(result.length,2);assert.equal(result.find(e=>e.id===id).source,'live');
});
test('historical import requires admin and explicit identity review before RPC',async()=>{
 const calls=[];const db={rpc:async(...args)=>{calls.push(args);return {data:{id}};}};
 assert.equal((await request(db,{action:'import',entryId:id,reviewed:true})).code,403);
 assert.equal((await request(db,{action:'import',entryId:id},true)).code,400);
 assert.equal(calls.length,0);
 assert.equal((await request(db,{action:'import',entryId:id,playerId:other,reviewed:true},true)).code,200);
 assert.deepEqual(calls[0],['import_historical_player',{p_entry_id:id,p_player_id:other,p_reviewed:true}]);
});
test('claims require verified auth; client cannot choose user or email',async()=>{
 const calls=[];const db={auth:{getUser:async()=>({data:{user:{id,email:'real@example.com',email_confirmed_at:'now'}}})},rpc:async(...args)=>{calls.push(args);return {data:{id}};}};
 assert.equal((await request(db,{action:'claim',code:'a'.repeat(64)})).code,401);
 const r=await request(db,{action:'claim',code:'a'.repeat(64),user_id:other,email:'forged@example.com'},false,'Bearer token');
 assert.equal(r.code,200);assert.deepEqual(calls[0],['claim_player',{p_user_id:id,p_email:'real@example.com',p_token_hash:claimHash('a'.repeat(64))}]);
 db.auth.getUser=async()=>({data:{user:{id,email_confirmed_at:null}}});
 assert.equal((await request(db,{action:'claim',code:'a'.repeat(64)},false,'Bearer token')).code,401);
});
test('invitation stores a hash, expires and returns a high-entropy code only to admin',async()=>{
 let saved;const db={from(table){const q={select(){return q;},eq(){return q;},single:async()=>({data:{id,user_id:null}}),upsert:async body=>{saved=body;return {};}};return q;}};
 const r=await request(db,{action:'invite',playerId:id,email:'Real@Example.com'},true);
 assert.equal(r.code,200);assert.match(r.body.code,/^[a-f0-9]{64}$/);assert.equal(saved.token_hash,claimHash(r.body.code));assert.equal(saved.email,'real@example.com');assert.equal(JSON.stringify(saved).includes(r.body.code),false);
 assert.ok(Date.parse(saved.expires_at)>Date.now());
});
test('unclaimed players can enrol unpaid, re-enrol idempotently, and keep private IDs out of public data',()=>{
 const context={id:'member',now:'now',profile:{id,name:'Sam',department:'Deck',user_id:null}};
 const next=changeLeague(emptyLeague(),'enrolPlayer',{paid:false},context);
 assert.equal(next.members[0].playerId,id);assert.equal(next.members[0].userId,undefined);assert.equal(next.members[0].paid,false);
 assert.equal(changeLeague(next,'enrolPlayer',{paid:false},context).members.length,1);
 const publicData=publicAnnualLeague({...next,released:true,selfServiceReleased:true});assert.equal(JSON.stringify(publicData).includes(id),false);
});
test('duplicate membership resolution is explicit and preserves existing scores',()=>{
 const initial={...emptyLeague(),members:[{id:'old',name:'Sam',paid:true}],weeks:{1:{finalised:true,scores:[{memberId:'old',bonus:5}]}}};
 const context={id:'new',now:'now',profile:{id,name:'Sam'}};
 assert.throws(()=>changeLeague(initial,'enrolPlayer',{paid:false},context),/Review/);
 const linked=changeLeague(initial,'enrolPlayer',{paid:true,memberId:'old'},context);
 assert.equal(linked.members[0].id,'old');assert.deepEqual(linked.weeks,initial.weeks);
 const distinct=changeLeague(initial,'enrolPlayer',{paid:false,distinctPerson:true},context);assert.equal(distinct.members.length,2);
 assert.throws(()=>changeLeague(linked,'enrolPlayer',{paid:true,memberId:'old'},{...context,profile:{id:other,name:'Sam'}}),/unlinked/);
});
test('password registration, login, recovery and reset call Supabase with correct callback and propagate failures',async()=>{
 const calls=[];const auth=Object.fromEntries(['signUp','signInWithPassword','resetPasswordForEmail','updateUser'].map(name=>[name,async(...args)=>{calls.push([name,...args]);return {data:{ok:true}};}]));
 const values={email:' player@example.com ',password:'unique-long-password',origin:'https://coupon.test'};
 for(const mode of ['register','login','recover','update'])await passwordAccess(auth,mode,values);
 assert.deepEqual(calls[0],['signUp',{email:'player@example.com',password:values.password,options:{emailRedirectTo:'https://coupon.test/account'}}]);
 assert.equal(calls[1][0],'signInWithPassword');assert.deepEqual(calls[2],['resetPasswordForEmail','player@example.com',{redirectTo:'https://coupon.test/account'}]);assert.deepEqual(calls[3],['updateUser',{password:values.password}]);
 await assert.rejects(passwordAccess(auth,'register',{...values,password:'short'}),/12 characters/);
 auth.signInWithPassword=async()=>({error:Error('Invalid login')});await assert.rejects(passwordAccess(auth,'login',values),/Invalid login/);
});
