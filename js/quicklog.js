// ═══════════════════════════════════════════════════════════════
// QUICK LOG — type, speak or paste; the app does the form filling
// ═══════════════════════════════════════════════════════════════
const QL_CATS=['Food','Travel','Home Expense','Pocket Money','EMI','Recharge','Cloth Shopping','Health','Education','Entertainment','Utilities','Other'];
const QL_TAGS=['Need','Waste','Investment'];
const QL_RULES=[
  ['EMI',/\b(emi|loan|credit card bill|bajaj)\b/i],
  ['Recharge',/\b(recharge|jio|airtel|vi|bsnl|wifi|broadband|data pack)\b/i],
  ['Utilities',/\b(electricity|current bill|power bill|water bill|tgspdcl|tsspdcl|gas bill)\b/i],
  ['Travel',/\b(auto|uber|ola|rapido|metro|mmts|bus|train|irctc|cab|taxi|petrol|diesel|fuel|toll|parking|flight|redbus|bike service|puncture)\b/i],
  ['Food',/\b(chai|tea|coffee|biryani|biriyani|dosa|idli|vada|tiffin|tiffins|breakfast|lunch|dinner|snacks?|swiggy|zomato|juice|samosa|curry|meals?|pizza|burger|restaurant|hotel|canteen|bakery|cake|ice ?cream|maggi|eggs?|chicken|paneer|noodles|fried rice|curd|water bottle|food|domino'?s|kfc|mcdonald'?s)\b/i],
  ['Home Expense',/\b(rent|grocer(?:y|ies)|milk|vegetables?|veggies|fruits?|blinkit|zepto|bigbasket|instamart|dmart|kirana|rice bag|oil|soap|detergent|cylinder|gas|maid|plumber|electrician)\b/i],
  ['Health',/\b(medicines?|tablets?|pharmacy|apollo|medplus|doctor|hospital|clinic|lab test|gym|protein|haircut|salon)\b/i],
  ['Education',/\b(course|udemy|coursera|exam|books?|stationery|college|tuition|application fee|certification|xerox|print(?:out|s)?)\b/i],
  ['Entertainment',/\b(movie|cinema|pvr|inox|netflix|hotstar|prime video|spotify|youtube|game|bookmyshow|party|outing)\b/i],
  ['Cloth Shopping',/\b(shirts?|t-?shirts?|jeans|pants?|shoes|dress|clothes|myntra|ajio|zudio|trends|slippers)\b/i],
  ['Pocket Money',/\b(mom|mummy|amma|dad|nanna|sister|brother|pocket money|family)\b/i],
];
const QL_INVEST=/\b(sip|mutual funds?|gold|zerodha|groww|stocks?|fd|rd|ppf|nps|investment)\b/i;
const QL_MON={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
let qlItems=[],qlDate='',qlUndo=[],qlRec=null;

const qlEsc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const qlClean=s=>String(s||'').replace(/[<>`]/g,'').replace(/\s+/g,' ').trim().slice(0,80);
const qlNum=s=>parseFloat(String(s).replace(/,/g,''));
const qlDay=ds=>ds===today()?'Today':ds===ymdLocal(daysAgo(1))?'Yesterday':new Date(ds+'T12:00').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'});

function qlMakeDate(d,m,y){
  const now=new Date();let yr=y==null?now.getFullYear():(+y<100?2000+ +y:+y);
  let dt=new Date(yr,m,+d);
  if(dt.getMonth()!==m||dt.getDate()!==+d)return null;
  if(y==null&&dt>now)dt=new Date(yr-1,m,+d);
  return dt>now?null:ymdLocal(dt);
}
// Finds a date in the text and returns it with the date words removed
function qlTakeDate(s){
  let m;
  if((m=s.match(/\bday before yesterday\b/i)))return{date:ymdLocal(daysAgo(2)),rest:s.replace(m[0],' ')};
  if((m=s.match(/\byesterday\b/i)))return{date:ymdLocal(daysAgo(1)),rest:s.replace(m[0],' ')};
  if((m=s.match(/\btoday\b/i)))return{date:today(),rest:s.replace(m[0],' ')};
  if((m=s.match(/\b(\d{1,2})(?:st|nd|rd|th)?[-\s/]?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:[-\s/]?(20\d{2}|\d{2}(?=\D|$)))?/i))){
    // "22 dec 60" without a separator is a date then an amount, so a loose 2-digit year is ignored
    let y=m[3],hit=m[0];
    if(y&&y.length===2&&/\s\d{2}$/.test(hit)){hit=hit.replace(/\s\d{2}$/,'');y=null;}
    const d=qlMakeDate(m[1],QL_MON[m[2].toLowerCase()],y);
    if(d)return{date:d,rest:s.replace(hit,' ')};
  }
  if((m=s.match(/\b(\d{1,2})[-/](\d{1,2})(?:[-/](\d{4}|\d{2}))?\b/))&&+m[2]<=12){
    const d=qlMakeDate(m[1],+m[2]-1,m[3]);if(d)return{date:d,rest:s.replace(m[0],' ')};
  }
  if((m=s.match(/\b(?:last |on )?(sun|mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?)day\b/i))){
    const t=['sun','mon','tue','wed','thu','fri','sat'].indexOf(m[1].slice(0,3).toLowerCase());
    let n=(new Date().getDay()-t+7)%7||7;
    return{date:ymdLocal(daysAgo(n)),rest:s.replace(m[0],' ')};
  }
  return{date:null,rest:s};
}

// Past choices win over the built-in word list
function qlGuess(desc){
  const key=desc.toLowerCase().trim(),rule=(DB.rules||[]).find(r=>key.includes(r.has.toLowerCase()));
  if(rule)return{cat:rule.cat,tag:rule.tag,sure:true};
  if(key){
    const past=DB.expenses;
    for(let i=past.length-1;i>=0&&i>past.length-1500;i--){
      if((past[i].desc||'').toLowerCase().trim()===key&&past[i].cat&&!(past[i].cat==='Other'))return{cat:past[i].cat,tag:past[i].tag||'Need',sure:true};
    }
  }
  if(QL_INVEST.test(desc))return{cat:'Other',tag:'Investment',sure:true};
  for(const[c,re]of QL_RULES)if(re.test(desc))return{cat:c,tag:'Need',sure:true};
  return{cat:'Other',tag:'Need',sure:false};
}
function qlItem(desc,amount,date,ref){
  desc=qlClean(desc);const g=qlGuess(desc);
  const it={desc:desc?desc[0].toUpperCase()+desc.slice(1):'Expense',amount:Math.round(amount*100)/100,date:date||qlDate||today(),cat:g.cat,tag:g.tag,sure:g.sure,on:true,dup:''};
  if(ref)it.ref=ref;
  return it;
}

const QL_BANK=/\b(debited|credited|a\/c|acct|avl (?:bal|lmt)|card (?:xx|ending|no)\w*|vpa|upi ref|txn|sent rs)\b/i;
function qlParseBank(text){
  const amt=/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d+)?)/i,verb=/\b(debited|credited|sent|spent|paid|received|withdrawn|purchase|declined|otp)\b/i;
  const chunks=[];let cur='';
  const full=c=>(amt.test(c)||/debited by\s*\d/i.test(c))&&verb.test(c);
  text.replace(/\r/g,'').split('\n').forEach(line=>{
    if(!line.trim()){if(cur.trim())chunks.push(cur);cur='';return;}
    if(full(cur)&&(full(line)||/^\s*(sent|dear|rs|inr|your|alert|a\/c)\b/i.test(line)&&amt.test(line))){chunks.push(cur);cur='';}
    cur+=line+'\n';
  });
  if(cur.trim())chunks.push(cur);
  const out=[];let skipped=0;
  chunks.forEach(c=>{
    const s=c.replace(/\s+/g,' ');
    const isOut=/\b(debited|sent|spent|paid|withdrawn|purchase)\b/i.test(s);
    if(!isOut||/\b(otp|declined|failed|unsuccessful|reversed|refund|will be debited|is due|due on|requested)\b/i.test(s)||(/\breceived\b/i.test(s)&&!/debited/i.test(s))){skipped++;return;}
    const a=s.match(/debited (?:by|for|with)\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d+)?)/i)||s.match(amt);
    const n=a?qlNum(a[1]):0;if(!n){skipped++;return;}
    const who=s.match(/trf to\s+(.+?)\s+ref/i)||s.match(/;\s*([^;]+?)\s+credited/i)||s.match(/\b(?:to|at|towards)\s+(?:vpa\s+)?([A-Za-z][\w.@&' -]*?)(?=\s+on\b|\s+ref|\s+upi|\s+via|\s+using|\s*[,;(]|\.\s|\.?$)/i);
    let desc=who?who[1]:(/withdrawn/i.test(s)?'Cash withdrawal':'Bank payment');
    desc=desc.replace(/@.*$/,'').replace(/[._]+/g,' ');
    if(/qr\s?\w*\d{3}|^q?\d{6,}/i.test(desc))desc='UPI payment';
    if(desc===desc.toUpperCase())desc=desc.toLowerCase();
    const ref=(s.match(/(?:ref(?:erence)?\.?\s*(?:no|number)?|refno|upi)[.:\s-]*(\d{9,})/i)||[])[1];
    out.push(qlItem(desc,n,qlTakeDate(s).date||qlDate||today(),ref));
  });
  return{items:out,skipped};
}

function qlParseText(text){
  const out=[];let carry=null,pending='';
  // keep 1,200 and 1,20,000 together, then split on commas, lines, "and", "+"
  const parts=text.replace(/\b\d{1,3}(?:,\d{2,3})*,\d{3}\b(?!,\d)/g,m=>m.replace(/,/g,'')).split(/[,;\n]+|\s+(?:and|plus)\s+|\s\+\s/i);
  parts.forEach(p=>{
    const td=qlTakeDate((pending?pending+' ':'')+p);if(td.date)carry=td.date;
    let s=td.rest.replace(/(\d)\s*(?:rs|rupees?|inr|bucks|\/-)(?![a-z])/gi,'$1 ').replace(/(?:₹|\brs\.?|\binr)\s*(?=\d)/gi,' ')
      .replace(/(\d+(?:\.\d+)?)\s*k\b/gi,(_,n)=>String(n*1000))
      .replace(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+)\b/gi,(_,a,b)=>String(a*b))
      .replace(/\b(i|spent|paid|gave|bought|have|for|on|to|at|of|the|was|cost|rupees?)\b/gi,' ');
    const tok=[];const re=/(\d+(?:\.\d+)?)(?![\w.])|([^\d\s]\S*|\d\S*)/g;let m;
    while((m=re.exec(s))){
      if(m[1]!=null&&m.index+m[1].length<=s.length)tok.push({n:+m[1]});
      else if(tok.length&&tok[tok.length-1].w)tok[tok.length-1].w+=' '+m[2];
      else tok.push({w:m[2]});
    }
    const nums=tok.filter(t=>t.n!=null).length,words=tok.length-nums;
    if(!nums){pending=((pending?pending+' ':'')+p).trim();return;}
    pending='';
    if(nums===1){const n=tok.find(t=>t.n!=null).n;if(n>0)out.push(qlItem(tok.filter(t=>t.w).map(t=>t.w).join(' '),n,carry));return;}
    if(!words){tok.forEach(t=>t.n>0&&out.push(qlItem('',t.n,carry)));return;}
    let buf='';
    if(tok[0].n!=null&&tok[tok.length-1].n==null){           // "20 chai 60 auto"
      let n=null;tok.forEach(t=>{if(t.n!=null){n=t.n;}else if(n){out.push(qlItem(t.w,n,carry));n=null;}});
    }else{                                                     // "chai 20 auto 60", "2 chai 40"
      tok.forEach((t,i)=>{
        if(t.w){buf=(buf+' '+t.w).trim();return;}
        if(i===0){buf=String(t.n);return;}
        if(buf&&t.n>0)out.push(qlItem(buf,t.n,carry));buf='';
      });
    }
  });
  return{items:out,skipped:0};
}
function qlParse(text){
  const sp=QL_BANK.test(text)?{t:text,n:0}:spText(text);if(sp.n)text=sp.t;
  const r=QL_BANK.test(text)&&/\d/.test(text)?qlParseBank(text):qlParseText(text);if(sp.n&&r.items.length===1)r.items[0].split=sp.n;
  r.bank=QL_BANK.test(text);
  r.items.forEach((it,i)=>{
    const same=e=>(it.ref&&e.ref===it.ref)||(e.date===it.date&&e.amount===it.amount&&(r.bank||(e.desc||'').toLowerCase()===it.desc.toLowerCase()));
    const refSeen=it.ref&&r.items.slice(0,i).some(e=>e.ref===it.ref);
    if(refSeen||(r.bank&&DB.expenses.some(same))){it.on=false;it.dup='Looks already logged. Tick it to add anyway.';}
  });
  return r;
}

// ── Saving ─────────────────────────────────────────────────────
function addExpenses(list){
  const ids=[];const before=DB.settings.balance||0;
  list.forEach(x=>{
    const e={id:x.id||uid(),date:x.date,amount:x.amount,tag:x.tag,desc:x.desc,cat:x.cat};
    if(x.ref)e.ref=x.ref;if(x.auto)e.auto=true;
    DB.expenses.push(e);ids.push(e.id);
    if(DB.settings.balance>0)DB.settings.balance=Math.max(0,DB.settings.balance-e.amount);
    if(DB.noSpendDays)DB.noSpendDays=DB.noSpendDays.filter(d=>d!==e.date);
  });
  qlUndo={ids,delta:before-(DB.settings.balance||0)};
  saveDB();qlRefresh();
  return ids;
}
function undoExpenses(){
  if(!qlUndo.ids)return;
  const s=new Set(qlUndo.ids);DB.expenses=DB.expenses.filter(e=>!s.has(e.id));
  DB.settings.balance=(DB.settings.balance||0)+qlUndo.delta;qlUndo=[];
  saveDB();qlRefresh();toast('Removed','info');
}
function qlRefresh(){renderExpenses();renderDashboard();}
function qlToast(msg){
  toast(msg,'good');const t=document.getElementById('toast');
  const b=document.createElement('button');b.textContent='Undo';b.onclick=()=>undoExpenses();t.appendChild(b);
}
function qlSaved(list){
  const all=list;list=phTyped(list);if(!list.length){saveDB();qlRefresh();toast(all.length===1?all[0].desc+' matched with your bank message':'Matched with your bank messages','good');return;}
  const tot=list.reduce((a,e)=>a+e.amount,0);
  const ids=addExpenses(list),spl=list.some((x,i)=>x.split&&(spQuick(ids[i],x.split),1));if(spl){saveDB();spRefresh();}
  qlToast((list.length===1?list[0].desc+' '+fmt(tot)+' logged':list.length+' expenses logged, '+fmt(tot))+(spl?', split by '+list.find(x=>x.split).split:'')+taxNote());if(list.length===1&&!spl)spToast(ids[0]);
  const unsure=list.map((e,i)=>({id:ids[i],desc:e.desc,cat:e.cat,sure:e.sure})).filter(e=>!e.sure&&e.cat==='Other'&&!/^(expense|bank payment|upi payment|cash withdrawal)$/i.test(e.desc));
  if(unsure.length)qlAiSort(unsure);
}

// ── Mommo sorts anything the word list doesn't know ────────────
async function qlAsk(question,context){
  const res=await fetch(MOMMO_FN_URL,{method:'POST',headers:await fnHeaders(),body:JSON.stringify({question,context,history:[]})});
  const d=await res.json();if(!d.answer)throw new Error(d.error||'No answer');
  return cleanMommoText(d.answer);
}
async function qlAiSort(list){
  try{
    const ans=await qlAsk('Sort these expenses from India into categories. Allowed categories: '+QL_CATS.join(', ')+'.\n'+list.map((e,i)=>(i+1)+'. '+e.desc).join('\n')+'\nReply with one line per expense in the form number=category. No other words.',{});
    let n=0;
    ans.split('\n').forEach(l=>{
      const m=l.match(/(\d+)\s*[=:.\-]\s*(.+)/);if(!m)return;
      const item=list[+m[1]-1],cat=QL_CATS.find(c=>c.toLowerCase()===m[2].trim().toLowerCase());
      const e=item&&DB.expenses.find(x=>x.id===item.id);
      if(e&&cat&&cat!=='Other'&&e.cat==='Other'){e.cat=cat;n++;}
    });
    if(n){saveDB();qlRefresh();}
  }catch(e){console.warn('AI sort skipped:',e.message);}
}
let qlAiBusy=false;
async function moneyAsk(q,btn){
  const out=$('#money-ai-out');if(!out||qlAiBusy)return;
  qlAiBusy=true;out.hidden=false;out.textContent='Mommo is reading your numbers…';if(btn)btn.classList.add('on');
  try{out.textContent=await qlAsk(q,buildMommoContext());}
  catch(e){out.textContent=_isTransient(e.message)?'Mommo has hit the free Gemini limit. Try again in a minute.':'Mommo could not answer: '+e.message;}
  qlAiBusy=false;if(btn)btn.classList.remove('on');
}

// ── Sheet ──────────────────────────────────────────────────────
function openQuickLog(text,date){
  closeSidebar();qlDate=date||'';
  $('#ql-overlay').classList.add('open');
  const t=$('#ql-text');t.value=text||'';
  $('#ql-title').textContent=date&&date!==today()?'Expenses for '+qlDay(date):'Log expenses';
  qlUpdate();t.focus({preventScroll:true});
}
function closeQuickLog(){$('#ql-overlay').classList.remove('open');if(qlRec){qlRec.stop();}}
function qlUpdate(){
  const text=$('#ql-text').value;const r=text.trim()?qlParse(text):{items:[],skipped:0};
  qlItems=r.items;
  const hint=$('#ql-hint');
  hint.textContent=!text.trim()?'Write what it was and the amount. Put several on one line, or paste your bank SMS.'
    :!qlItems.length?(r.skipped?'No payments found in that message. Credits, OTPs and failed payments are skipped.':'Add an amount after it.')
    :r.skipped?r.skipped+' message'+(r.skipped>1?'s':'')+' skipped (credit, OTP or failed payment).':'';
  hint.hidden=!hint.textContent;
  $('#ql-extra').hidden=!!text.trim();
  if(!text.trim()){$('#ql-repeat').innerHTML=qlChipsHTML();$('#ql-repeat-wrap').hidden=!$('#ql-repeat').innerHTML;$('#ql-gaps').innerHTML=qlGapsHTML();}
  const opt=(a,v)=>(a.includes(v)?a:[v,...a]).map(o=>`<option${o===v?' selected':''}>${qlEsc(o)}</option>`).join('');
  $('#ql-items').innerHTML=qlItems.map((e,i)=>`<div class="ql-item${e.on?'':' off'}">
    <input type="checkbox" ${e.on?'checked':''} aria-label="Include" onchange="qlEdit(${i},'on',this.checked)"/>
    <input value="${qlEsc(e.desc)}" aria-label="What for" onchange="qlEdit(${i},'desc',this.value)"/>
    <input class="amt" type="number" inputmode="decimal" step="any" value="${e.amount}" aria-label="Amount" onchange="qlEdit(${i},'amount',this.value)"/>
    <div class="ql-row2"><select aria-label="Category" onchange="qlEdit(${i},'cat',this.value)">${opt(QL_CATS,isOwn(e.cat)?'Other':e.cat)}</select>
    <select aria-label="Tag" onchange="qlEdit(${i},'tag',this.value)">${opt(QL_TAGS,e.tag)}</select>
    <input type="date" aria-label="Date" max="${today()}" value="${e.date}" onchange="qlEdit(${i},'date',this.value)"/></div>
    <div class="ql-own">${qlOwnHTML(i)}</div>
    ${e.dup?`<div class="ql-dup">${e.dup}</div>`:''}</div>`).join('');
  qlFoot();
}
// Your own category, for anything under Other. The same name in different letters is the same category.
function ownCat(v){v=qlClean(v).slice(0,30).trim();if(!v)return'Other';return[...QL_CATS,...customCats()].find(c=>c.toLowerCase()===v.toLowerCase())||v[0].toUpperCase()+v.slice(1);}
const isOwn=c=>!QL_CATS.includes(c)||c==='Other';
function qlOwnHTML(i){
  const e=qlItems[i];if(!isOwn(e.cat))return'';
  return`<input maxlength="30" autocomplete="off" enterkeyhint="done" value="${e.cat==='Other'?'':qlEsc(e.cat)}" placeholder="Your own category (optional)" aria-label="Your own category" oninput="qlOwn(${i},this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();qlSave();}"/><div class="ql-chips">${customCats().filter(c=>c!=='Other'&&!isPrivate(c)).slice(0,6).map(c=>`<button type="button" class="ql-chip${c===e.cat?' on':''}" onclick="qlOwnPick(${i},this)">${qlEsc(c)}</button>`).join('')}</div>`;
}
function qlOwn(i,v){const e=qlItems[i];e.cat=ownCat(v);e.sure=e.cat!=='Other';$$('.ql-own')[i].querySelectorAll('.ql-chip').forEach(b=>b.classList.toggle('on',b.textContent===e.cat));}
function qlOwnPick(i,b){const f=$$('.ql-own')[i].querySelector('input'),on=b.classList.contains('on');f.value=on?'':b.textContent;qlOwn(i,f.value);}
function qlFoot(){
  const on=qlItems.filter(e=>e.on&&e.amount>0),b=$('#ql-save');
  b.disabled=!on.length;
  b.textContent=on.length?'Log '+(on.length>1?on.length+' expenses, ':'')+fmt(on.reduce((a,e)=>a+e.amount,0)):'Log';
}
function qlEdit(i,k,v){
  const e=qlItems[i];if(!e)return;
  if(k==='amount')e.amount=Math.max(0,parseFloat(v)||0);else if(k==='desc')e.desc=qlClean(v)||'Expense';else if(k==='date')e.date=v||today();else e[k]=v;
  if(k==='cat'){e.sure=true;const o=$$('.ql-own')[i];o.innerHTML=qlOwnHTML(i);if(v==='Other')o.querySelector('input').focus({preventScroll:true});}
  if(k==='on')$$('.ql-item')[i].classList.toggle('off',!v);
  qlFoot();
}
function qlSave(){
  const on=qlItems.filter(e=>e.on&&e.amount>0);if(!on.length)return;
  closeQuickLog();$('#ql-text').blur();qlSaved(on);
}
function qlKey(ev){if(ev.key==='Enter'&&!ev.shiftKey&&!QL_BANK.test(ev.target.value)){ev.preventDefault();qlSave();}}
function qlMic(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return;
  if(qlRec){qlRec.stop();return;}
  qlRec=new SR();qlRec.lang='en-IN';qlRec.interimResults=true;
  const base=$('#ql-text').value.trim();$('#ql-mic').classList.add('live');
  qlRec.onresult=e=>{$('#ql-text').value=(base?base+', ':'')+[...e.results].map(r=>r[0].transcript).join(' ');qlUpdate();};
  qlRec.onerror=e=>toast(e.error==='not-allowed'?'Allow the microphone for this site to speak expenses':'Did not catch that. Try again.','bad');
  qlRec.onend=()=>{qlRec=null;$('#ql-mic').classList.remove('live');};
  qlRec.start();
}

// ── One-tap repeats ────────────────────────────────────────────
function qlRepeats(){
  const since=ymdLocal(daysAgo(60)),m={};
  DB.expenses.forEach(e=>{
    if(!e.date||e.date<since||e.auto||!e.desc||e.cat==='EMI'||isPrivate(e.desc)||/^(quick expense|expense|bank payment|upi payment|cash withdrawal)$/i.test(e.desc))return;
    const k=e.desc.toLowerCase()+'|'+e.amount;(m[k]=m[k]||{n:0}).n++;m[k].e=e;
  });
  return Object.values(m).filter(x=>x.n>1).sort((a,b)=>b.n-a.n).slice(0,6).map(x=>x.e);
}
function qlChipsHTML(){return qlRepeats().map(e=>`<button class="ql-chip" onclick="qlAgain('${qlEsc(e.id)}')">${qlEsc(e.desc)} <b>${fmt(e.amount)}</b></button>`).join('');}
function qlAgain(id){
  const e=DB.expenses.find(x=>x.id===id);if(!e)return;
  const d=qlDate||today();closeQuickLog();
  qlSaved([{desc:e.desc,amount:e.amount,cat:e.cat,tag:e.tag,date:d,sure:true}]);
}

// ── Days you missed ────────────────────────────────────────────
function qlGapDays(){
  if(!DB.expenses.length)return[];
  const have=new Set(DB.expenses.map(e=>e.date).concat(DB.noSpendDays||[])),out=[];
  for(let i=1;i<=7;i++){const d=ymdLocal(daysAgo(i));if(!have.has(d))out.push(d);}
  return out;
}
function qlGapsHTML(){
  const g=qlGapDays();if(!g.length)return'';
  return `<div class="ql-sub">Nothing logged on these days. Tap one to fill it in.</div><div class="ql-chips">${g.map(d=>`<button class="ql-chip" onclick="openQuickLog('','${d}')">${qlDay(d)}</button>`).join('')}<button class="ql-chip" onclick="qlNoSpend()">I spent nothing on ${g.length>1?'them':'it'}</button></div>`;
}
function qlNoSpend(){DB.noSpendDays=(DB.noSpendDays||[]).concat(qlGapDays()).slice(-120);saveDB();qlRefresh();qlUpdate();toast('Marked as no-spend','good');}

// ── Bills that log themselves ──────────────────────────────────
const billDue=(ym,day)=>{const[y,m]=ym.split('-').map(Number);return ym+'-'+String(Math.min(day,new Date(y,m,0).getDate())).padStart(2,'0');};
const nextYM=ym=>{const[y,m]=ym.split('-').map(Number);const d=new Date(y,m,1);return ymdLocal(d).slice(0,7);};
function runBills(){
  const add=[],t=today();
  (DB.bills||[]).forEach(b=>{
    if(b.off)return;
    let ym=nextYM(b.last),guard=0;
    while(billDue(ym,b.day)<=t&&guard++<24){
      const id='bill-'+b.id+'-'+ym;
      if(!DB.expenses.some(e=>e.id===id))add.push({id,desc:b.desc,amount:b.amount,cat:b.cat,tag:b.tag,date:billDue(ym,b.day),auto:true});
      b.last=ym;ym=nextYM(ym);
    }
  });
  if(add.length){addExpenses(add);qlToast(add.map(a=>a.desc).join(', ')+' logged automatically');}
}
function renderBills(){
  const el=$('#bill-list');if(!el)return;const l=[...(DB.bills||[])].sort((a,b)=>a.day-b.day);
  el.innerHTML=l.length?l.map(b=>autoRow(b,b.day,[qlEsc(b.desc),qlEsc(b.cat)],b.amount,`autoEdit('bills','${b.id}')`,`autoToggle('bills','${b.id}')`)).join(''):'<div class="text-dim">Add rent, recharge or subscriptions once. They log themselves every month.</div>';
}

// ── Safe to spend ──────────────────────────────────────────────
function safeToSpend(){
  const t=today(),pfx=t.slice(0,7),d=new Date(),left=new Date(d.getFullYear(),d.getMonth()+1,0).getDate()-d.getDate()+1;
  const budget=DB.settings.budget||0,sum=a=>a.reduce((x,e)=>x+e.amount,0);
  const month=DB.expenses.filter(e=>e.date&&e.date.startsWith(pfx)&&e.date<=t&&!e.fund),spentToday=sum(month.filter(e=>e.date===t)),spent=sum(month);
  // Bills still to come this month are set aside first
  const bills=sum((DB.bills||[]).filter(b=>!b.off&&b.last<pfx&&billDue(pfx,b.day)>t));
  // Tax money sits in the LifeGram purse, so it is not free to spend. What the purse pays for was counted when it was collected.
  const tax=purseIn(pfx+'-01',t),taxToday=purseIn(t,t);
  const pool=budget-(spent-spentToday)-bills-(tax-taxToday);
  return{budget,spent,spentToday,bills,tax,left,remain:budget-spent-bills-tax,safe:Math.floor(pool/left-spentToday-taxToday)};
}
// One bar per day of the month. The line is the even daily share of the budget. Tap a day to add to it.
function skylineHTML(budget){
  const t=today(),pfx=t.slice(0,7),d=new Date(),n=new Date(d.getFullYear(),d.getMonth()+1,0).getDate(),by={};
  DB.expenses.forEach(e=>{if(e.date&&e.date.startsWith(pfx))by[e.date]=(by[e.date]||0)+e.amount;});
  const lim=budget/n,vals=Object.values(by).sort((a,b)=>a-b),p90=vals[Math.floor(vals.length*.9)]||0;
  const top=Math.max(lim*1.6,p90*1.1,1),H=v=>Math.min(100,v/top*100);   // one huge day must not flatten the rest
  let o='';
  for(let i=1;i<=n;i++){
    const ds=pfx+'-'+String(i).padStart(2,'0'),v=by[ds]||0,fut=ds>t;
    o+=fut?`<i class="fut"><b></b><span>${i%7===1?i:''}</span></i>`
      :`<i class="${ds===t?'now':''}${v>lim&&lim?' over':''}" role="button" tabindex="0" title="${qlDay(ds)}: ${fmt(v)}" aria-label="${qlDay(ds)}, ${fmt(v)}" onclick="openQuickLog('','${ds}')" onkeydown="if(event.key==='Enter')openQuickLog('','${ds}')"><b style="height:${v?Math.max(4,H(v)).toFixed(1):0}%"></b><span>${i%7===1||ds===t?i:''}</span></i>`;
  }
  return (lim?`<div class="sky-lim" style="bottom:calc(20px + (100% - 20px)*${(H(lim)/100).toFixed(3)})"><em>${fmt(Math.round(lim))} a day</em></div>`:'')+o;
}
function renderQuickHero(){
  $$('.ql-hero').forEach(h=>{
    const s=safeToSpend(),v=h.querySelector('.ql-safe'),l=h.querySelector('.ql-safe-label'),b=h.querySelector('.ql-safe-sub');
    l.textContent=s.safe>=0?'Safe to spend today':'Over today’s limit by';
    v.textContent=fmt(Math.abs(s.safe));
    b.textContent=(s.remain>=0?fmt(Math.round(s.remain))+' left of '+fmt(s.budget):fmt(Math.round(-s.remain))+' over your '+fmt(s.budget)+' budget')+', '+s.left+' day'+(s.left>1?'s':'')+' to go'+(s.bills?'. '+fmt(Math.round(s.bills))+' set aside for bills.':'')+(s.tax?(s.bills?' ':'. ')+fmt(s.tax)+' in the tax purse.':'');
    h.querySelector('.sky').innerHTML=skylineHTML(s.budget);
  });
  const g=$('#money-gaps');if(g){g.innerHTML=qlGapsHTML();g.hidden=!g.innerHTML;}
  renderBills();
}

// ── Start-up ───────────────────────────────────────────────────
function initQuickLog(){
  $('#ql-mic').hidden=!(window.SpeechRecognition||window.webkitSpeechRecognition);
  if($('#ql-mic').hidden)$('#ql-mic').style.display='none';
  $('#ql-overlay').addEventListener('mousedown',e=>{if(e.target.id==='ql-overlay')closeQuickLog();});
  document.addEventListener('keydown',e=>{
    if($('#lock-screen').style.display!=='none')return;
    if(e.key==='Escape'){closeQuickLog();closeCmd();closeModal();}
    else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openCmd();}
    else if(e.key.toLowerCase()==='e'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();openQuickLog();}
  });
  window.addEventListener('hashchange',qlFromLink);
  renderQuickHero();qlFromLink();
}
// Lets an iPhone Shortcut open the app with a bank SMS filled in: .../#log=TEXT
function qlFromLink(){
  const m=location.hash.match(/^#log=(.+)/);if(!m)return;
  let t=m[1];try{t=decodeURIComponent(t);}catch(e){}
  history.replaceState(null,'',location.pathname);openQuickLog(t.slice(0,8000));
}
