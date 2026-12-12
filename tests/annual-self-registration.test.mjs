import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyLeague, changeLeague } from '../lib/annualLeague.mjs';
import { publicAnnualLeague } from '../lib/annualPublic.mjs';
import { createAnnualMembershipHandler } from '../lib/annualMembershipApi.mjs';

const profile={user_id:'verified-account',name:'Player',department:'Deck'};
const context={id:'member',now:'2026-12-09T12:00:00Z',profile};
const released=()=>({...emptyLeague(),released:true,selfServiceReleased:true});
test('self-registration is blocked before release and ignores forged payment or identity',()=>{
 assert.throws(()=>changeLeague(emptyLeague(),'join',{accepted:true},context),/not open/);
 assert.throws(()=>changeLeague(released(),'join',{accepted:false},context),/Confirm/);
 const d=changeLeague(released(),'join',{accepted:true,paid:true,userId:'other',name:'Other'},context);
 assert.deepEqual(d.members,[{id:'member',userId:profile.user_id,name:'Player',department:'Deck',paid:false,joinedAt:context.now}]);
 assert.equal(changeLeague(d,'join',{accepted:true},context).members.length,1);
 assert.equal(d.audit.length,1);
});
test('legacy memberships require an admin link instead of a name takeover',()=>{
 const d={...released(),members:[{id:'old',name:'Player',paid:true}]};
 assert.throws(()=>changeLeague(d,'join',{accepted:true},context),/unlinked membership/);
 assert.equal(d.members[0].userId,undefined);
});
test('weekly public projection contains only score data, 0 for absent finalised entry, null for pending',()=>{
 const d={...released(),members:[{id:'m',userId:'private-account',name:'One',paid:true,department:'private'}],audit:[{detail:'secret'}],weeks:{1:{finalised:true,scores:[{memberId:'m',bonus:5}]},2:{finalised:true,scores:[]},3:{finalised:false,scores:[]}}};
 const p=publicAnnualLeague(d);
 assert.equal(p.standings[0].weeklyPoints.length,52);assert.deepEqual(p.standings[0].weeklyPoints.slice(0,3),[6,0,null]);
 assert.equal(p.standings[0].userId,undefined);assert.equal(p.standings[0].id,undefined);assert.equal(p.audit,undefined);assert.equal(p.standings[0].department,undefined);
 assert.deepEqual(publicAnnualLeague({...d,released:false}),{released:false});
});
function database({visible=true,conflicts=0}={}) {
 const db={row:{year:2027,revision:1,data:visible?released():emptyLeague()},writes:0,from(table){let body,revision;const q={select(){return q},eq(field,value){if(field==='revision')revision=value;return q},update(v){body=v;return q},async single(){return {data:structuredClone(db.row)}},async maybeSingle(){if(table==='player_profiles')return {data:profile};if(conflicts-->0){db.row.revision++;return {data:null}}assert.equal(revision,db.row.revision);db.writes++;db.row={...db.row,...body};return {data:db.row}}};return q}};return db;
}
async function call(db,{method='POST',user={id:profile.user_id},body={accepted:true,paid:true,userId:'forged'}}={}) {
 const res={code:200,setHeader(){},status(code){this.code=code;return this},json(value){this.body=value;return this}};
 await createAnnualMembershipHandler({supabaseAdmin:()=>db,verify:async()=>user})({method,headers:{},body},res);return res;
}
test('hidden GET reveals only visibility and direct join is denied',async()=>{
 const db=database({visible:false});assert.deepEqual((await call(db,{method:'GET'})).body,{released:false});assert.equal((await call(db)).code,403);assert.equal(db.writes,0);
});
test('guest join is rejected; verified join is unpaid, repeated requests cannot duplicate or mark paid',async()=>{
 const db=database();assert.equal((await call(db,{user:null})).code,401);
 assert.equal((await call(db)).code,200);assert.equal(db.row.data.members[0].userId,profile.user_id);assert.equal(db.row.data.members[0].paid,false);
 assert.equal((await call(db)).code,200);assert.equal(db.writes,1);assert.equal(db.row.data.members.length,1);
});
test('registration retries concurrent writes without losing other changes',async()=>{
 const db=database({conflicts:1});assert.equal((await call(db)).code,200);assert.equal(db.row.revision,3);assert.equal(db.row.data.members.length,1);
 assert.equal((await call(database({conflicts:5}))).code,409);
});
test('older released settings cannot publish signup or weekly points until the new release control is used',()=>{
 const old={...emptyLeague(),released:true};delete old.selfServiceReleased;
 assert.deepEqual(publicAnnualLeague(old),{released:false});
 assert.throws(()=>changeLeague(old,'join',{accepted:true},context),/not open/);
 const open=changeLeague(old,'release',{released:true},{now:'now'});
 assert.equal(publicAnnualLeague(open).released,true);
 assert.equal(changeLeague(open,'join',{accepted:true},context).members.length,1);
 const hidden=changeLeague(open,'release',{released:false},{now:'later'});
 assert.deepEqual(publicAnnualLeague(hidden),{released:false});
});

test('claimed player finds pre-signup membership by stable ID even if auth-link update raced enrolment',async()=>{
 const db=database();profile.id='stable-player';
 try {
  db.row.data.members=[{id:'existing',playerId:profile.id,name:'Player',paid:true}];
  const result=await call(db);assert.equal(result.code,200);assert.equal(result.body.membership.paid,true);assert.equal(db.writes,0);assert.equal(db.row.data.members.length,1);
 }finally{delete profile.id;}
});
