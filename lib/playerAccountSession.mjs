// Keep identity stable across token refresh/focus events, and discard responses
// from an account that has signed out or been replaced while a request ran.
export function observePlayerAccount(auth, onChange, request=fetch) {
 let state={session:null,profile:null,loading:true,error:'',recovery:false};
 let generation=0,disposed=false,controller;
 const publish=patch=>{state={...state,...patch};if(!disposed)onChange(state);};
 async function load(){
  const session=state.session;if(!session)return;
  const current=++generation;controller?.abort();controller=new AbortController();
  const activeController=controller;
  const timeout=setTimeout(()=>activeController.abort(),12000);
  publish({loading:true,error:''});
  try {
   const r=await request('/api/player-profile',{headers:{Authorization:`Bearer ${session.access_token}`},cache:'no-store',signal:controller.signal});
   const data=await r.json();if(!r.ok)throw Error(data.error||'Unable to load player details.');
   if(!Object.prototype.hasOwnProperty.call(data,'profile'))throw Error('Unable to load your player profile. Please retry.');
   if(current===generation&&!disposed)publish({profile:data.profile,loading:false,error:''});
  }catch(e){if(current===generation&&!disposed)publish({loading:false,error:e.name==='AbortError'?'Loading your profile timed out. Please retry.':e.message});}
  finally {clearTimeout(timeout);}
 }
 const {data:{subscription}}=auth.onAuthStateChange((event,session)=>{
  const changed=state.session?.user?.id!==session?.user?.id;
  if(!session){generation++;controller?.abort();publish({session:null,profile:null,loading:false,error:'',recovery:false});return;}
  publish({session,recovery:event==='PASSWORD_RECOVERY'||state.recovery,...(changed?{profile:null,loading:true,error:''}:{})});
  if(changed)queueMicrotask(()=>{if(!disposed&&state.session?.user.id===session.user.id)load();});
 });
 return {reload:load,finishRecovery:()=>publish({recovery:false}),dispose(){disposed=true;generation++;controller?.abort();subscription.unsubscribe();}};
}
