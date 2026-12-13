import test from 'node:test';
import assert from 'node:assert/strict';
import {observePlayerAccount} from '../lib/playerAccountSession.mjs';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function harness(request){
 let listener,unsubscribed=false,state;const states=[];
 const auth={onAuthStateChange(fn){listener=fn;return {data:{subscription:{unsubscribe(){unsubscribed=true;}}}};}};
 const observer=observePlayerAccount(auth,s=>{state=s;states.push(s);},request);
 return {observer,event:(...args)=>listener(...args),get state(){return state;},states,get unsubscribed(){return unsubscribed;}};
}
const session=(id='player',token='first')=>({user:{id},access_token:token});
test('stored session hydrates profile; refresh keeps identity; logout clears it; re-login restores it',async()=>{
 let calls=0;const h=harness(async(url,opts)=>{calls++;assert.equal(url,'/api/player-profile');assert.match(opts.headers.Authorization,/Bearer /);return {ok:true,json:async()=>({profile:{name:'Sam',department:'Deck'}})};});
 h.event('INITIAL_SESSION',session());await tick();assert.equal(h.state.profile.name,'Sam');assert.equal(h.state.profile.department,'Deck');assert.equal(h.state.loading,false);
 h.event('TOKEN_REFRESHED',session('player','new'));await tick();assert.equal(calls,1);assert.equal(h.state.profile.name,'Sam');assert.equal(h.state.loading,false);
 h.event('SIGNED_OUT',null);assert.equal(h.state.profile,null);assert.equal(h.state.session,null);
 h.event('SIGNED_IN',session());await tick();assert.equal(calls,2);assert.equal(h.state.profile.name,'Sam');
 h.observer.dispose();assert.equal(h.unsubscribed,true);
 // A new page mount receives Supabase's persisted INITIAL_SESSION.
 const reloaded=harness(async()=>({ok:true,json:async()=>({profile:{name:'Sam',department:'Deck'}})}));reloaded.event('INITIAL_SESSION',session());await tick();assert.equal(reloaded.state.profile.name,'Sam');reloaded.observer.dispose();
});
test('late profile response cannot restore identity after logout or overwrite another player',async()=>{
 const pending=[];const h=harness(()=>new Promise(resolve=>pending.push(resolve)));
 h.event('SIGNED_IN',session('one'));await tick();h.event('SIGNED_OUT',null);h.event('SIGNED_IN',session('two'));await tick();
 pending[1]({ok:true,json:async()=>({profile:{name:'Two'}})});await tick();pending[0]({ok:true,json:async()=>({profile:{name:'One'}})});await tick();assert.equal(h.state.profile.name,'Two');h.observer.dispose();
});
test('profile failure is distinct from missing profile, supports retry, and recovery event remains visible across refresh',async()=>{
 let failed=true;const h=harness(async()=>({ok:!failed,json:async()=>failed?{error:'Storage unavailable'}:{profile:{name:'Recovered'}}}));
 h.event('PASSWORD_RECOVERY',session());await tick();assert.equal(h.state.error,'Storage unavailable');assert.equal(h.state.recovery,true);
 h.event('TOKEN_REFRESHED',session());assert.equal(h.state.recovery,true);failed=false;await h.observer.reload();assert.equal(h.state.profile.name,'Recovered');assert.equal(h.state.error,'');h.observer.finishRecovery();assert.equal(h.state.recovery,false);h.observer.dispose();
});

test('an incorrect admin-list response is an error rather than a missing player profile',async()=>{
 const h=harness(async()=>({ok:true,json:async()=>({profiles:[{name:'Someone else'}]})}));
 h.event('SIGNED_IN',session());await tick();assert.match(h.state.error,/player profile/);assert.equal(h.state.profile,null);h.observer.dispose();
});
