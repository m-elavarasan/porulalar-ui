import React, {useState,useEffect} from 'react';
import {apiClient} from '../lib/apiClient';
import {ShieldCheck} from 'lucide-react';

const actions = {setup:'Set up two-factor sign-in',enable:'Verify and enable',disable:'Disable two-factor sign-in',recovery:'Generate recovery code',password:'Change password',revoke:'Sign out other sessions'};
type Action = keyof typeof actions;
type Status = {enabled:boolean; sessions:number; recovery:boolean};
type Setup = {ticket:string; secret:string; qr:string};

export default function SecurityPanel(){
  const [status,setStatus]=useState<Status>();
  const [action,setAction]=useState<Action>();
  const [setup,setSetup]=useState<Setup>();
  const [backup,setBackup]=useState('');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [password,setPassword]=useState('');
  async function load(){
    try{setStatus(await apiClient.get<Status>('/api/security'))}
    catch{setMessage('Could not load account security. Sign in again.')}
  }
  useEffect(()=>{load()},[]);
  function select(next?:Action){
    setAction(next);setSetup(undefined);setBackup('');setPassword('');setMessage('');
  }
  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy)return;
    setBusy(true);setMessage('');
    const values=Object.fromEntries(new FormData(e.currentTarget));
    try{
      const data=await apiClient.post<Setup & {recoveryCode?:string}>('/api/security',{...values,password,action,ticket:setup?.ticket});
      if(action==='setup'){setSetup(data);setAction('enable');return}
      select();setBackup(data.recoveryCode || '');
      setMessage('Changes saved. Other sessions were signed out.');
      await load();
    }catch(e:any){setMessage(e.message)}finally{setBusy(false)}
  }
  return <section className="space-y-4">
    <h2 className="flex gap-2 items-center font-bold text-lg"><ShieldCheck className="text-emerald-700"/>Account security</h2>
    {status&&<>
      <p className="text-sm text-slate-600">Two-factor sign-in <b>{status.enabled?'on':'off'}</b> · {status.sessions} active session{status.sessions===1?'':'s'} · Recovery code {status.recovery?'set':'not set'}</p>
      {!action&&!backup&&<div className="flex flex-wrap gap-2">{([status.enabled?'disable':'setup','recovery','password','revoke'] as Action[]).map(a=>
        <button className="secondary-action" key={a} onClick={()=>select(a)}>{actions[a]}</button>)}</div>}
      {action&&<form key={action} className="entry-form" onSubmit={submit}>
        <h3 className="font-bold">{actions[action]}</h3>
        <p className="text-sm">Saving signs out other sessions. {action==='recovery'?'The new code replaces your old one. Keep it offline for password reset or a lost authenticator.':''}</p>
        {setup&&<div><p>Scan within ten minutes using your authenticator app.</p><img src={'data:image/png;base64,'+setup.qr} alt="Authenticator setup QR" width={210}/>
          <details><summary>Enter a setup key manually</summary><code className="break-all">{setup.secret}</code></details></div>}
        {!setup&&<label>Current password<input type="password" autoComplete="current-password" value={password} required onChange={e=>setPassword(e.target.value)}/></label>}
        {action==='password'&&<label>New password<input type="password" name="newPassword" minLength={8} autoComplete="new-password" required/></label>}
        {(setup||status.enabled)&&<label>Fresh authenticator code<input name="code" inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" required/></label>}
        <div className="flex gap-2 flex-wrap"><button className="primary-action" disabled={busy}>{action==='setup'?'Continue':actions[action]}</button><button className="secondary-action" type="button" disabled={busy} onClick={()=>select()}>Cancel</button></div>
      </form>}
    </>}
    {message&&<p role="status">{message}</p>}
    {backup&&<div className="entry-form"><strong>Save your one-time recovery code offline</strong><p>This code is shown once. Use it to reset your password, or with your password in place of a lost authenticator to turn off two-factor sign-in.</p><code className="break-all select-all">{backup}</code><button className="secondary-action" onClick={()=>select()}>I saved the code</button></div>}
  </section>
}

export function RecoveryForm({onBack}:{onBack:()=>void}){
 const [message,setMessage]=useState('');
 const [done,setDone]=useState(false);
 const [busy,setBusy]=useState(false);
 async function recover(e:React.FormEvent<HTMLFormElement>){
   e.preventDefault();setBusy(true);
   try{
    await apiClient.post('/api/auth/recover',Object.fromEntries(new FormData(e.currentTarget)));
    setDone(true);setMessage('Password reset. Sign in and generate a replacement recovery code in Settings.');
   }catch(err:any){setMessage(err.message)}finally{setBusy(false)}
 }
 return <div className="entry-form w-full max-w-md">
   <h1 className="text-xl font-bold">Recover your account</h1>
   {!done&&<form onSubmit={recover} className="space-y-3">
    <label>Email<input type="email" name="email" required autoComplete="username"/></label>
    <label>Saved recovery code<input name="recovery" type="password" autoComplete="off" required/></label>
    <label>Authenticator code if enabled<input name="code" inputMode="numeric" autoComplete="one-time-code"/></label>
    <label>New password<input name="newPassword" type="password" autoComplete="new-password" required minLength={8}/></label>
    <button disabled={busy} className="primary-action">Reset password</button>
   </form>}
   {message&&<p role="status">{message}</p>}
   <button onClick={onBack} className="secondary-action">Back to sign in</button>
 </div>
}
