import { ANNUAL_FEE_LABEL } from '../lib/annualConfig.mjs';
import { useEffect, useState } from 'react';
import { playerToken } from '../lib/playerAuth';
import { publicAnnualLeague } from '../lib/annualPublic.mjs';

export function WeeklyLeagueTable({league}) {
  return <section className="championsWeekly"><h2>Champions League · Weekly points</h2><p>2027 · Weeks 1–52 · Each cell shows that player’s league points for the week. — awaits final results; 0 means no qualifying entry.</p><div className="annualScroll"><table><caption className="sr-only">Champions League points per player for each of the 52 weeks, with overall position and season total</caption><thead><tr><th scope="col">Player</th><th scope="col">Total</th>{Array.from({length:52},(_,i)=><th scope="col" key={i}>W{i+1}</th>)}</tr></thead><tbody>{league.standings.map((m,i)=><tr key={m.id||`${m.name}:${i}`}><th scope="row">{m.position}. {m.name}</th><td><strong>{m.points}</strong></td>{m.weeklyPoints.map((points,w)=><td key={w} className={points>1?'championsBonus':''}>{points??'—'}</td>)}</tr>)}</tbody></table></div>{!league.standings.length&&<p>No paid league members yet.</p>}</section>;
}
export function AdminWeeklyLeagueTable({data}) {
  return <WeeklyLeagueTable league={publicAnnualLeague({...data,released:true,selfServiceReleased:true})}/>;
}
export function AnnualSignup({account,onNavigate}) {
  const [status,setStatus]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[accepted,setAccepted]=useState(false);
  async function refresh(){
    setError('');
    try {const token=account.session?await playerToken():null;const r=await fetch('/api/annual-membership',{cache:'no-store',headers:token?{Authorization:`Bearer ${token}`}:{}});const j=await r.json();if(!r.ok)throw Error(j.error);setStatus(j);}catch(e){setError(e.message);}
  }
  useEffect(()=>{let active=true;setStatus(null);setError('');(async()=>{try{const token=account.session?await playerToken():null;const r=await fetch('/api/annual-membership',{cache:'no-store',headers:token?{Authorization:`Bearer ${token}`}:{}});const j=await r.json();if(active){if(!r.ok)throw Error(j.error);setStatus(j);}}catch(e){if(active)setError(e.message);}})();return()=>{active=false}},[account.session]);
  if(!status?.released)return error?<p role="alert">{error} <button onClick={refresh}>Retry</button></p>:null;
  async function join(){setBusy(true);setError('');try{const token=await playerToken();const r=await fetch('/api/annual-membership',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({accepted})});const j=await r.json();if(!r.ok)throw Error(j.error);setStatus(j);}catch(e){setError(e.message)}finally{setBusy(false)}}
  return <section className="playerPanel annualSignup"><h2>Join the 2027 Champions League</h2>{status.membership?<><p role="status"><strong>{status.membership.paid?`Membership active · ${ANNUAL_FEE_LABEL} received`:`Registered · Awaiting ${ANNUAL_FEE_LABEL} payment confirmation`}</strong></p><p>Submit your normal weekly coupon while signed in. Your entries link automatically and league points update when the results are final.</p><button onClick={refresh}>Refresh payment status</button></>:<><p>{ANNUAL_FEE_LABEL} for the 52-week season. Annual payment is confirmed by the admin. Normal weekly coupon fees are separate. Paid annual members earn +1 per paid weekly entry, plus +5 for first, +3 for second and +2 for third.</p>{!account.session?<button className="primary" onClick={()=>onNavigate('account')}>Sign in to join</button>:!account.profile?<button onClick={()=>onNavigate('account')}>Complete My account to join</button>:<><p>Joining as <strong>{account.profile.name}</strong>{account.profile.department?` · ${account.profile.department}`:''}.</p><label className="annualJoinConsent"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/> I want to join the 2027 league for {ANNUAL_FEE_LABEL}. I understand points start only after the admin confirms payment.</label><button className="primary" disabled={busy||!accepted} onClick={join}>{busy?'Registering…':'Register for the league'}</button></>}</>}{error&&<p role="alert">{error}</p>}</section>;
}
export default function ChampionsLeague({account,onNavigate}) {
  const [league,setLeague]=useState(null),[error,setError]=useState('');
  useEffect(()=>{let active=true;async function load(){try{const r=await fetch('/api/annual-league?view=public',{cache:'no-store'});const j=await r.json();if(!r.ok)throw Error(j.error||'Unable to load the league.');if(active){setLeague(j);setError('')}}catch(e){if(active)setError(e.message)}}load();const timer=setInterval(load,60000);return()=>{active=false;clearInterval(timer)}},[]);
  if(error)return <section className="playerPanel"><p role="alert">{error}</p></section>;
  if(!league)return <section className="playerPanel"><p>Loading league…</p></section>;
  if(!league.released)return <section className="playerPanel"><p>This competition is not open yet.</p></section>;
  return <><AnnualSignup account={account} onNavigate={onNavigate}/><section className="playerPanel"><WeeklyLeagueTable league={league}/></section></>;
}
