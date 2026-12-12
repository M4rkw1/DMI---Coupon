import {useState} from 'react';
export default function HistoricalPlayersAdmin({admin}) {
 const [data,setData]=useState(null),[league,setLeague]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [entryId,setEntryId]=useState(''),[playerId,setPlayerId]=useState(''),[reviewed,setReviewed]=useState(false),[search,setSearch]=useState('');
 const [email,setEmail]=useState(''),[invite,setInvite]=useState(null),[memberId,setMemberId]=useState(''),[paid,setPaid]=useState(false),[distinct,setDistinct]=useState(false);
 const headers={'Content-Type':'application/json','x-admin-pass':admin};
 async function api(url,body){const r=await fetch(url,{method:body?'POST':'GET',headers,cache:'no-store',...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw Error(d.error);return d;}
 async function load(){setInvite(null);const [d,l]=await Promise.all([api('/api/player-register'),api('/api/annual-league')]);setData(d);setLeague(l);}
 async function run(fn){setBusy(true);setError('');try{await fn();}catch(e){setError(e.message);}finally{setBusy(false);}}
 const selected=data?.profiles.find(p=>p.id===playerId);
 const member=league?.data.members.find(m=>m.playerId===playerId||(selected?.user_id&&m.userId===selected.user_id));
 return <section className="card"><h3>Historical player register</h3>
  <p>Create a player from a selected coupon entry without creating login credentials. Review names and departments manually; equal names do not establish identity. Historical coupons and scores remain unchanged.</p>
  <button disabled={busy} onClick={()=>run(load)}>Load / reload player register</button>
  {error&&<p role="alert">{error}</p>}
  {data&&<>
   <label>Find historical entries<input value={search} onChange={e=>setSearch(e.target.value)} /></label>
   <label>Historical entry<select value={entryId} onChange={e=>{setEntryId(e.target.value);setReviewed(false);}}><option value="">Choose one entry</option>{data.entries.filter(e=>`${e.name} ${e.department}`.toLowerCase().includes(search.toLowerCase())).map(e=><option key={e.id} value={e.id} disabled={!!e.playerId}>{e.name} · {e.department||'No department'} · {e.source} · {e.id.slice(0,8)}{e.playerId?' (linked)':''}</option>)}</select></label>
   <label>Player identity<select value={playerId} onChange={e=>{setPlayerId(e.target.value);setReviewed(false);setInvite(null);setEmail('');setMemberId('');setPaid(false);setDistinct(false);}}><option value="">Create a separate player from selected entry</option>{data.profiles.map(p=><option key={p.id} value={p.id}>{p.name} · {p.department||'No department'} · {p.id.slice(0,8)} · {p.user_id?'claimed':'unclaimed'}</option>)}</select></label>
   <label><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)} />I reviewed duplicate names and confirm this entry belongs to the selected player, or to a separate new player.</label>
   <button disabled={busy||!entryId||!reviewed} onClick={()=>run(async()=>{const d=await api('/api/player-register',{action:'import',entryId,playerId,reviewed});await load();setPlayerId(d.profile.id);setEntryId('');setReviewed(false);})}>Import / link selected entry</button>
   {selected&&<>
    <h4>{selected.name} · {selected.department}</h4>
    {!selected.user_id&&<><label>Player’s real email<input type="email" value={email} onChange={e=>{setEmail(e.target.value);setInvite(null);}} /></label><button disabled={busy||!email} onClick={()=>run(async()=>setInvite(await api('/api/player-register',{action:'invite',playerId,email})))}>Create / replace private invitation</button>
    {invite&&<div role="status"><p>{invite.message}</p><p>Expires {invite.expires}</p><code style={{overflowWrap:'anywhere'}}>{invite.code}</code><p>Open My account, sign in with {email}, then enter this code under “Claim my player profile”. No email has been sent.</p></div>}</>}
    <h4>Champions League registration</h4>
    <p>{member?`Registered · payment ${member.paid?'confirmed':'pending'}`:'Not yet registered'}. Registration does not require an auth account.</p>
    {!member&&<label>Existing membership<select value={memberId} onChange={e=>{setMemberId(e.target.value);setPaid(!!league.data.members.find(m=>m.id===e.target.value)?.paid);}}><option value="">New membership</option>{league.data.members.filter(m=>!m.playerId&&!m.userId).map(m=><option key={m.id} value={m.id}>{m.name} · {m.paid?'paid':'unpaid'}</option>)}</select></label>}
    {!member&&<label><input type="checkbox" checked={distinct} onChange={e=>setDistinct(e.target.checked)} />Any same-name membership belongs to a different person (manually verified).</label>}
    <label><input type="checkbox" checked={paid} onChange={e=>setPaid(e.target.checked)} />Annual payment received (leave unchecked to register unpaid)</label>
    <button disabled={busy||!!member} onClick={()=>run(async()=>{setLeague(await api('/api/annual-league',{action:'enrolPlayer',revision:league.revision,payload:{playerId,memberId,paid,distinctPerson:distinct}}));})}>Register player in Champions League</button>
    {member&&<p>Use Annual League → Members &amp; payments for payment corrections.</p>}
   </>}
  </>}
 </section>;
}
