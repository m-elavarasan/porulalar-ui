import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Check, Send, Sparkles } from 'lucide-react';
import { aiService } from '../services/aiService';
import { porulalarStore } from '../lib/store';
import { buildRecord, destinations, Draft, Kind, parseEntry } from '../lib/chatEntries';

type Message = {text:string; mine?:boolean; link?:string};
const examples = ['Spent ₹240 on lunch via UPI','Received ₹45,000 salary','Lent ₹500 to Maya','Invested ₹2,000 in index fund','Goal ₹80,000 for travel','Show net worth'];

export default function AIPanel(){
  const [params] = useSearchParams();
  const [input,setInput]=useState(params.get('q') || '');
  const [messages,setMessages]=useState<Message[]>([]);
  const [draft,setDraft]=useState<Draft|null>(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const scroll=useRef<HTMLDivElement>(null);
  const append=(m:Message)=>setMessages(prev=>[...prev,m]);
  useEffect(()=>{const el=scroll.current;if(el)el.scrollTop=el.scrollHeight},[messages,draft?.kind,error]);

  async function send(text:string){
    text=text.trim();
    if (!text || busy || draft) return;
    append({mine:true,text});setInput('');setError('');
    const proposal=parseEntry(text);
    if (typeof proposal==='string') return append({text:proposal});
    if (proposal) {setDraft(proposal);return}
    setBusy(true);
    try {
      const data=await aiService.sendMessage(text,{});
      append({text:data.response || 'Please rephrase your question.'});
    } catch {append({text:'The advisor is unavailable. You can still record entries here.'})}
    finally {setBusy(false)}
  }
  async function save(e:React.FormEvent){
    e.preventDefault();
    if (!draft || lock.current) return;
    lock.current=true;setBusy(true);setError('');
    try {
      const record=buildRecord(draft);
      const dest=draft.kind==='lent'||draft.kind==='borrowed'?'borrows':draft.kind;
      if ('limit' in record) {
        const existing=await porulalarStore.fetchCollection('budgets',true);
        if (existing.some(b=>b.category.toLowerCase()===record.category.toLowerCase()&&b.month===record.month&&b.year===record.year))
          throw Error('This category already has a budget. Edit it in Expenses.');
      }
      await porulalarStore.addRecord(dest,record);
      const [label,link]=destinations[draft.kind];
      append({text:'Saved to '+label+' · '+draft.name+' · ₹'+Number(draft.amount).toLocaleString('en-IN')+' · '+draft.date,link});
      setDraft(null);
    } catch(e:any){setError(e.message || 'Could not save. Check the entry.')}
    finally {lock.current=false;setBusy(false)}
  }
  const field=(label:string, key:keyof Draft, type='text')=>draft && <label>{label}
    <input required type={type} min={type==='number'?'0.01':undefined} step={type==='number'?'0.01':undefined}
      value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/>
  </label>;
  return <section className="chat-shell v2-card" id="ai-manager-panel">
    <div ref={scroll} className="chat-log">
      <div className="flex items-center gap-2 text-emerald-800 font-bold"><Sparkles size={18}/> Ask or record</div>
      <p className="text-sm text-slate-600">Enter one amount and what it was for. Review the draft before saving. Use yesterday or YYYY-MM-DD for past entries.</p>
      {!messages.length && <div className="grid sm:grid-cols-2 gap-2">{examples.map(t=><button key={t} onClick={()=>setInput(t)} className="flex items-center justify-between rounded-xl bg-white border border-slate-200 text-sm p-3 text-left">{t}<ArrowUpRight size={16}/></button>)}</div>}
      <div role="log" className="space-y-3">{messages.map((m,i)=><div key={i} className={'chat-message '+(m.mine?'mine':'')}>{m.text}
        {m.link && <Link className="block mt-1 font-semibold underline text-emerald-800" to={m.link}>View records</Link>}
      </div>)}</div>
      {busy&&!draft&&<p role="status">Checking your figures…</p>}
      {draft&&<form className="entry-form" onSubmit={save}>
        <h2 className="font-bold">Review entry</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <label>Save to<select value={draft.kind} onChange={e=>setDraft({...draft,kind:e.target.value as Kind})}>{Object.entries(destinations).map(([key,[label]])=><option key={key} value={key}>{label}</option>)}</select></label>
          {field('Amount (₹)','amount','number')}
          {field(({lent:'Person',borrowed:'Person',budgets:'Budget category',income:'Income source'} as Record<string,string>)[draft.kind]||'Description','name')}
          {field(draft.kind==='goals'?'Target date':draft.kind==='recurringTransactions'?'First due date':draft.kind==='budgets'?'Date in budget month':'Date','date','date')}
          {['expenses','recurringTransactions'].includes(draft.kind)&&field('Category','category')}
          {draft.kind==='expenses'&&field('Payment method','method')}
        </div>
        <p className="text-xs text-slate-600">{draft.kind==='recurringTransactions'?'Creates an active monthly schedule.':draft.kind==='investments'||draft.kind==='assets'?'Uses this amount for both cost and current value.':'This records an entry without moving funds or adjusting a bank balance.'}</p>
        {error&&<p role="alert" className="text-rose-700">{error}</p>}
        <div className="flex gap-2"><button disabled={busy} className="primary-action"><Check size={16}/>Save entry</button>
          <button type="button" disabled={busy} className="px-3 text-sm" onClick={()=>{setDraft(null);append({text:'Draft cancelled. Nothing saved.'})}}>Cancel</button></div>
      </form>}
    </div>
    {!draft&&<form className="p-3 space-y-2" onSubmit={e=>{e.preventDefault();send(input)}}>
      <div className="flex gap-2"><input aria-label="Message" className="flex-1 min-w-0 p-3 text-sm" value={input} onChange={e=>setInput(e.target.value)} placeholder="Spent ₹240 on lunch…" maxLength={600}/>
      <button disabled={busy||!input.trim()} className="primary-action" aria-label="Send message"><Send size={18}/></button></div>
      <p className="text-xs text-slate-500">Entry drafts are parsed locally. Advisor questions may share your financial summary with Gemini.</p>
    </form>}
  </section>
}
