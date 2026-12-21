'use client';

import { useEffect, useState } from 'react';

type Msg = { role: 'assistant' | 'user'; text: string; vehicles?: { stockId: string; title: string; year: number; priceUsd: number | null; mileageKm?: number; href: string }[] };

export function DirectChatWidget() {
  const [open,setOpen] = useState(false);
  const [conversationId,setConversationId] = useState('');
  const [input,setInput] = useState('');
  const [busy,setBusy] = useState(false);
  const [messages,setMessages] = useState<Msg[]>([{role:'assistant',text:"Hello! I’m the Universal Motors virtual sales assistant. I can help you find cars, trucks or machinery, compare available stock and understand the buying process. Which country are you importing to?"}]);
  useEffect(() => {
    try {
      let id = localStorage.getItem('um_directchat_id_v1');
      if (!id) { id = crypto.randomUUID(); localStorage.setItem('um_directchat_id_v1', id); }
      setConversationId(id);
      const saved = localStorage.getItem('um_directchat_history_v1');
      if (saved) { const parsed = JSON.parse(saved); if (Array.isArray(parsed) && parsed.length) setMessages(parsed.slice(-40)); }
    } catch {}
  }, []);
  useEffect(() => { try { localStorage.setItem('um_directchat_history_v1', JSON.stringify(messages.slice(-40))); } catch {} }, [messages]);
  async function send(value = input) {
    const text = value.trim(); if (!text || busy) return;
    const next = [...messages,{role:'user' as const,text}]; setMessages(next); setInput(''); setBusy(true);
    try {
      const response = await fetch('/api/directchat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:text,conversationId,history:next.slice(-10).map(m=>({role:m.role,text:m.text}))})});
      const data = await response.json();
      const answer: Msg = {role:'assistant',text:data.reply || 'I could not process that request. Please try again.'};
      if (Array.isArray(data.vehicles)) answer.vehicles=data.vehicles;
      setMessages(m=>[...m,answer]);
    } catch { setMessages(m=>[...m,{role:'assistant',text:'I’m having trouble connecting right now. Please contact our team at csd@universalmotorsltd.com or use WhatsApp from the website.'}]); }
    finally { setBusy(false); }
  }
  return <div className="dc-root">
    {open && <section className="dc-panel" aria-label="Universal Motors DirectChat">
      <header className="dc-head"><div><strong>Universal Motors</strong><small>Virtual sales assistant · Online</small></div><button onClick={()=>setOpen(false)} aria-label="Close chat">×</button></header>
      <div className="dc-messages" aria-live="polite">
        {messages.map((m,i)=><div key={i} className={'dc-msg '+m.role}><p>{m.text}</p>{m.vehicles?.map(v=><a className="dc-car" href={v.href} key={v.stockId}><b>{v.year} {v.title}</b><span>{v.priceUsd == null ? 'Price on request' : 'USD $'+v.priceUsd.toLocaleString()} · {v.mileageKm == null ? 'Mileage not listed' : v.mileageKm.toLocaleString()+' km'}</span><small>Stock: {v.stockId} · View vehicle →</small></a>)}</div>)}
        {busy && <div className="dc-msg assistant"><p>Checking our inventory…</p></div>}
      </div>
      <div className="dc-suggestions">{['Show me SUVs','How does shipping work?','I want to speak to sales'].map(x=><button key={x} onClick={()=>send(x)}>{x}</button>)}</div>
      <form className="dc-compose" onSubmit={e=>{e.preventDefault();send();}}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask about vehicles or importing…" aria-label="Message" maxLength={1000}/><button disabled={!input.trim()||busy} aria-label="Send message">➤</button></form>
      <footer className="dc-foot">Automated assistant · Verify final price and availability with our team.</footer>
    </section>}
    <button className="dc-launch" onClick={()=>setOpen(v=>!v)} aria-label={open?'Close chat':'Chat with Universal Motors'}>{open?'×':<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 8 8 0 0 1-3.6-.85L4 19l.9-4.2A7.5 7.5 0 1 1 20 11.5Z"/><path d="M8 11.5h.01M12 11.5h.01M16 11.5h.01"/></svg>}</button>
    <style jsx>{`
      .dc-root{position:fixed;right:18px;bottom:18px;z-index:1101;font-family:inherit}
      .dc-launch{display:grid;place-items:center;width:48px;height:48px;padding:0;border:2px solid #FAB619;border-radius:50%;background:#25254E;color:#FAB619;box-shadow:0 5px 18px #15152e38;cursor:pointer;font-size:25px;line-height:1}.dc-launch svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
      .dc-dot{display:inline-block;width:8px;height:8px;background:#17A650;border-radius:50%;margin-right:9px}
      .dc-panel{position:absolute;right:0;bottom:64px;width:min(390px,calc(100vw - 28px));height:min(610px,calc(100dvh - 120px));background:#fff;border:1px solid #e4e7ee;border-radius:18px;box-shadow:0 18px 60px #14142d30;display:flex;flex-direction:column;overflow:hidden;color:#25254E}
      .dc-head{background:#25254E;color:white;padding:16px;display:flex;justify-content:space-between;align-items:center}.dc-head strong,.dc-head small{display:block}.dc-head small{font-size:11px;opacity:.75;margin-top:3px}.dc-head button{background:transparent;border:0;color:white;font-size:25px;cursor:pointer}
      .dc-messages{padding:14px;overflow:auto;flex:1;background:#f7f9fc}.dc-msg{max-width:92%;margin:0 0 12px auto}.dc-msg p{margin:0;background:#25254E;color:white;border-radius:14px 14px 3px 14px;padding:11px 13px;font-size:13px;line-height:1.5;white-space:pre-wrap}.dc-msg.assistant{margin:0 auto 12px 0}.dc-msg.assistant p{background:white;color:#29314a;border:1px solid #e8ebf1;border-radius:14px 14px 14px 3px}
      .dc-car{display:block;text-decoration:none;background:white;border:1px solid #e5e8ef;border-radius:10px;padding:10px;margin-top:7px;color:#25254E}.dc-car b,.dc-car span,.dc-car small{display:block}.dc-car span{font-size:12px;margin:4px 0}.dc-car small{font-size:11px;color:#16864b}
      .dc-suggestions{display:flex;gap:6px;overflow:auto;padding:8px 10px}.dc-suggestions button{white-space:nowrap;border:1px solid #e3e6ee;background:#fff;border-radius:99px;padding:7px 9px;font-size:10px;color:#25254E;cursor:pointer}
      .dc-compose{display:flex;padding:10px;border-top:1px solid #edf0f4;gap:8px}.dc-compose input{min-width:0;flex:1;border:1px solid #dfe3eb;border-radius:10px;padding:11px;font:inherit;font-size:13px;outline-color:#FAB619}.dc-compose button{width:42px;border:0;border-radius:10px;background:#FAB619;color:#25254E;font-weight:800;cursor:pointer}.dc-compose button:disabled{opacity:.5}.dc-foot{text-align:center;font-size:9px;color:#8b91a0;padding:0 8px 9px}
      @media(max-width:480px){.dc-root{right:14px;bottom:16px}.dc-launch{width:46px;height:46px}.dc-panel{right:-2px;bottom:56px}}
    `}</style>
  </div>;
}
