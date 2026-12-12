import {useState} from 'react';
import {playerAuth} from '../lib/playerAuth';
import {passwordAccess} from '../lib/passwordAccess.mjs';
export default function PasswordAccess({recovery=false,onComplete}) {
  const [mode,setMode]=useState(recovery?'update':'login');
  const [email,setEmail]=useState(''),[password,setPassword]=useState('');
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  return <form onSubmit={async e=>{e.preventDefault();setBusy(true);setMessage('');try {
    await passwordAccess(playerAuth().auth,mode,{email,password,origin:window.location.origin});
    setPassword('');
    setMessage(mode==='register'?'Check your email to verify your account, then sign in and save your player details.':mode==='recover'?'If this email has an account, a recovery email will arrive shortly.':'Password saved.');
    if(mode==='update')onComplete?.();
  }catch(e){setMessage(e.message);}finally{setBusy(false);}}}>
    <h2>{mode==='register'?'Register':mode==='recover'?'Recover your password':mode==='update'?'Set a new password':'Sign in'}</h2>
    {mode!=='update'&&<label>Email<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} /></label>}
    {mode!=='recover'&&<label>Password<input type="password" required minLength={mode==='login'?1:12} autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} /></label>}
    <button disabled={busy}>{busy?'Please wait…':mode==='recover'?'Send recovery email':mode==='register'?'Create account':mode==='update'?'Save password':'Sign in'}</button>
    {!recovery&&[['login','Sign in'],['register','Register'],['recover','Forgot password?']].filter(([value])=>value!==mode).map(([value,label])=><button key={value} type="button" disabled={busy} onClick={()=>{setMode(value);setPassword('');setMessage('');}}>{label}</button>)}
    {message&&<p role="status">{message}</p>}
  </form>;
}
