import {useState} from 'react';
import {playerToken} from '../lib/playerAuth';
export default function ClaimPlayer({onClaim}) {
  const [code,setCode]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  return <form onSubmit={async e=>{e.preventDefault();setBusy(true);setMessage('');try{
    const token=await playerToken();
    const r=await fetch('/api/player-register',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({action:'claim',code:code.trim()})});
    const d=await r.json();if(!r.ok)throw Error(d.error);setCode('');onClaim();
  }catch(e){setMessage(e.message);}finally{setBusy(false);}}}>
    <h2>Already entered a coupon?</h2><p>Ask the admin for an invitation to claim your existing player profile before creating another. Sign in using the email address given to the admin.</p>
    <label>Private claim code<input required value={code} autoComplete="off" onChange={e=>setCode(e.target.value)} /></label>
    <button disabled={busy}>Claim my player profile</button>{message&&<p role="alert">{message}</p>}
  </form>;
}
