// ═══════════════════════════════════════════════════════════════
// EMAIL REPORT (via Supabase Edge Function)
// ═══════════════════════════════════════════════════════════════
async function sendReport(type){
  const btnId='btn-send-'+type;const btn=$('#'+btnId);
  const statusEl=$('#email-send-status');const origText=btn?btn.textContent:'';
  if(btn){btn.disabled=true;btn.textContent=type==='test'?'Testing…':'Sending…';}
  if(statusEl){statusEl.style.color='var(--amber)';statusEl.textContent=type==='test'?'Testing the connection…':'Writing and sending your report…';}
  try{
    const res=await fetch('https://ttedkebbdxxltclumfyr.supabase.co/functions/v1/send-report',{
      method:'POST',headers:await fnHeaders(),
      body:JSON.stringify({type})
    });
    let result;const rawText=await res.text();
    try{result=JSON.parse(rawText);}catch(pe){throw new Error('Edge fn non-JSON: '+rawText.slice(0,120));}
    if(!res.ok)throw new Error(result.error||result.message||'HTTP '+res.status);
    if(statusEl){statusEl.style.color='var(--green)';statusEl.textContent=type==='test'?'It works. Check your inbox.':'Your '+type+' report is on its way to your inbox.';}
    toast(type==='test'?'Test email sent':'Report sent','good');
  }catch(e){
    if(statusEl){statusEl.style.color='var(--red)';statusEl.textContent=e.message;}
    toast('Failed: '+e.message,'bad');
    console.error('sendReport:',e);
  }finally{if(btn){btn.disabled=false;btn.textContent=origText;}}
}
