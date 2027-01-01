// ═══════════════════════════════════════════════════════════════
// PHONE — bank messages that log themselves
//
// An iPhone Shortcut sends each Kotak message to a private inbox. The app picks them up here,
// writes the expense or the income, and asks "what was it?" only when the name says nothing.
// ═══════════════════════════════════════════════════════════════
const PHONE_URL=SUPA_URL+'/functions/v1/phone-log',PHONE_WORDS='Kotak';
const PHONE_ASK=`When I receive a message that contains "${PHONE_WORDS}", from any sender, run immediately without asking. Get contents of the URL ${PHONE_URL} using method POST, with a JSON request body that has two text fields: key, set to PASTE-KEY-HERE, and text, set to the content of the received message. Do not show any result.`;
let phBusy=false,phState=null,phKey='';
// iOS may reload the app while you are in Shortcuts, so the key waits on this phone for an hour, or until it works
try{const k=JSON.parse(localStorage.getItem('lifeos_phkey'));if(k&&Date.now()-k.t<36e5)phKey=k.k;else localStorage.removeItem('lifeos_phkey');}catch(e){}
const phKeep=k=>{phKey=k;try{k?localStorage.setItem('lifeos_phkey',JSON.stringify({k,t:Date.now()})):localStorage.removeItem('lifeos_phkey');}catch(e){}};
const phName=s=>{s=qlClean(String(s||'').replace(/@.*$/,'').replace(/[._]+/g,' '));if(!s||/^(q|paytmqr|gpay|bharatpe)?\s?\w*\d{5,}/i.test(s))return'';if(/^atm\b/i.test(s))return'Cash withdrawal';return s===s.toUpperCase()?s.toLowerCase().replace(/(^|\s)\S/g,x=>x.toUpperCase()):s;};
const PH_SHOPS=[['Food',/\b(cafe|foods?|sweets|mandi|tiffins?|mess|kitchen|restaurants?|bakers?|bakery|darshini|dhaba|eats?|swiggy|zomato|juices?)\b/i],['Travel',/\b(cityflo|rapido|uber|ola|irctc|metro|hmrl|redbus|petroleum|filling|fuels?|hpcl|bpcl|iocl)\b/i],['Home Expense',/\b(super ?market|kirana|general store|provisions?|mart|ratnadeep|dmart|blinkit|zepto|vegetables?)\b/i],['Health',/\b(medicals?|pharmacy|pharma|hospitals?|diagnostics?|clinic|apollo|medplus)\b/i]];
// What did he call this payee before? Two equal answers in a row and it stops asking.
function phKnows(payee){
  const l=DB.expenses.filter(e=>e.payee===payee&&!e.ask&&e.named).sort((a,b)=>b.date.localeCompare(a.date)||0),a=l[0];
  return a?{desc:a.desc,cat:a.cat,tag:a.tag,sure:l.length>1&&l[1].desc.toLowerCase()===a.desc.toLowerCase()}:null;
}
function phDate(r){const got=ymdLocal(new Date(r.at));return r.day&&r.day<=got&&daysBetween(r.day,got)<=10?r.day:got;}
function phOut(r){
  const id='sms-'+r.id,d=phDate(r),amt=+r.amount,E_=DB.expenses;if(E_.some(e=>e.id===id||(r.ref&&e.ref===r.ref)))return null;
  // Typed by hand already, or logged by Autopilot: join them instead of counting twice
  const twin=E_.find(e=>!e.ref&&!e.fund&&Math.abs(e.amount-amt)<.005&&(e.auto?Math.abs(daysBetween(e.date,d))<=4:e.date===d));
  const name=phName(r.who);if(twin){twin.ref=r.ref||id;if(r.who)twin.payee=r.who;if(!twin.auto)twin.named=1;return{joined:1};}
  const k=phKnows(r.who),shop=PH_SHOPS.find(x=>x[1].test(name)),g=k&&k.sure?k:shop&&!qlGuess(name).sure?{cat:shop[0],tag:'Need',sure:true}:qlGuess(name);
  const e={id,date:d,amount:amt,tag:g.tag||'Need',desc:k&&k.sure?k.desc:name||'UPI payment',cat:g.cat,ref:r.ref||id,payee:r.who||''};
  if(r.who==='Cash withdrawal'){e.desc=e.cat='Withdrawal';e.tag='Need';}else if(!g.sure)e.ask=1;E_.push(e);
  if(DB.settings.balance>0)DB.settings.balance=Math.max(0,DB.settings.balance-amt);if(DB.noSpendDays)DB.noSpendDays=DB.noSpendDays.filter(x=>x!==d);
  return e;
}
// The same person, marked the same way twice, needs no third question
function phInKnows(who){const l=DB.income.filter(i=>who&&i.who===who&&!i.ask&&i.type!=='split').sort((a,b)=>b.date.localeCompare(a.date));return l.length>1&&l[0].type===l[1].type?l[0]:null;}
function phIn(r){
  const id='sms-'+r.id,d=phDate(r),amt=+r.amount;if(DB.income.some(i=>i.id===id||(r.ref&&i.ref===r.ref)))return null;
  const twin=DB.income.find(i=>!i.ref&&Math.abs(i.amount-amt)<.005&&Math.abs(daysBetween(i.date,d))<=(i.auto?4:i.type==='split'?3:0));if(twin){twin.ref=r.ref||id;return{joined:1};}
  const i=moneyIn({id,date:d,type:'other',amount:amt,note:phName(r.who)||'Money received',ref:r.ref||id,who:r.who||'',ask:1});DB.income.push(i);const m=spAuto(i,i.who),kn=!m&&phInKnows(i.who);if(kn){i.type=kn.type;i.note=kn.note;delete i.ask;}return m?{back:m,amount:amt}:i;
}
async function phoneTick(){
  if(phBusy||!booted||!cloudLoaded||document.hidden||!supa||pushing||midTyping())return;phBusy=true;
  try{
    const{data:w,error}=await supa.from('phone_inbox').select('*').eq('done',false).order('at').limit(50);
    if(error||!w||!w.length){phBusy=false;return;}
    // Claim them first, so two open devices never write the same message
    const{data:l,error:e2}=await supa.from('phone_inbox').update({done:true}).in('id',w.map(r=>r.id)).eq('done',false).select('*');
    if(e2||!l||!l.length){phBusy=false;return;}
    const o=[],i=[];let raw=0;l.sort((a,b)=>a.at<b.at?-1:1).forEach(r=>{if(r.kind==='raw'){raw++;DB.phoneRaw=[{id:r.id,t:r.raw,at:r.at},...(DB.phoneRaw||[])].slice(0,10);return;}const x=r.kind==='out'?phOut(r):phIn(r);if(x&&!x.joined)(r.kind==='out'?o:i).push(x);});
    saveDB();qlRefresh();if($('#page-income.active'))renderIncome();renderPhone();
    const bk=i.filter(x=>x.back);if($('#split-board'))renderSplits();if(bk.length&&bk.length===i.length&&!o.length)toast(bk.length===1?bk[0].back:bk.length+' friends paid you back, '+fmt(total(bk)),'good');
    else if(o.length||i.length)toast([o.length?(o.length===1?o[0].desc+' '+fmt(o[0].amount):o.length+' payments, '+fmt(total(o))):'',i.length?fmt(total(i))+' received':''].filter(Boolean).join(' and ')+' logged from your bank','good');
    if(o.length===1&&!i.length)spToast(o[0].id);
    else if(raw)toast('A bank message needs a look. Open Autopilot.','info');
  }catch(e){console.warn('Phone inbox:',e.message);}
  phBusy=false;
}
// ── "What was it?" ─────────────────────────────────────────────
const phAsk=()=>[...DB.income.filter(i=>i.ask).map(i=>({i,d:i.date})),...DB.expenses.filter(e=>e.ask).map(e=>({e,d:e.date}))].sort((a,b)=>b.d.localeCompare(a.d));
const PH_IN=[['teaching','Teaching'],['split','Split back'],['salary','Salary'],['borrowed','Loan repaid'],['other','Other']];
function renderPhoneAsk(){
  const el=$('#ph-ask');if(!el)return;const l=phAsk(),on=document.activeElement;if(el.contains(on)&&on.tagName==='INPUT'&&on.value)return;el.hidden=!l.length;if(!l.length){el.innerHTML='';return;}
  el.innerHTML=`<div class="dash-head"><h2>What was it?</h2><span class="text-dim">${l.length} from your bank</span></div><p class="text-dim text-sm">Already logged. A name helps the app learn.</p>${l.slice(0,3).map(x=>{
    if(x.i)return`<div class="ph-q"><p><b class="money">${fmt(x.i.amount)}</b> came from <b>${E(deskM(x.i.note))}</b>, ${qlDay(x.d).toLowerCase()}</p><div class="ql-chips">${spChips(x.i)}${PH_IN.map(([k,n])=>`<button class="ql-chip" onclick="phInSave('${E(x.i.id)}','${k}')">${n}</button>`).join('')}<button class="ql-chip" onclick="phInDrop('${E(x.i.id)}')">Not income</button></div></div>`;
    const k=phKnows(x.e.payee);return`<form class="ph-q" onsubmit="event.preventDefault();phSave('${E(x.e.id)}',this.q.value)"><p><b class="money">${fmt(x.e.amount)}</b> to <b>${E(deskM(x.e.desc))}</b>, ${qlDay(x.d).toLowerCase()}</p><div class="ph-f"><input name="q" aria-label="What was ${fmt(x.e.amount)} for?" placeholder="tea, dinner, gift…" maxlength="60" autocomplete="off"/><button class="btn btn-amber btn-sm">Save</button></div><div class="ql-chips">${k?`<button type="button" class="ql-chip" onclick="phSave('${E(x.e.id)}',this.textContent)">${E(k.desc)}</button>`:''}<button type="button" class="ql-chip" onclick="phSave('${E(x.e.id)}','')">Keep as it is</button><button type="button" class="ql-chip" onclick="splitOpen('${E(x.e.id)}')">Split</button></div></form>`;}).join('')}${l.length>3?`<p class="text-dim text-sm">${l.length-3} more after these.</p>`:''}`;
}
function phSave(id,t){const e=DB.expenses.find(x=>x.id===id);if(!e)return;const sp=spText(qlClean(t));t=sp.t;delete e.ask;if(t){const g=qlGuess(t),k=phKnows(e.payee);e.desc=t[0].toUpperCase()+t.slice(1);e.named=1;const s=k&&k.desc.toLowerCase()===t.toLowerCase()?k:g;e.cat=s.cat;e.tag=s.tag||'Need';}if(sp.n)spQuick(id,sp.n);if(document.activeElement)document.activeElement.blur();saveDB();qlRefresh();if(t&&e.cat==='Other')qlAiSort([{id:e.id,desc:e.desc,cat:e.cat}]);}
function phInSave(id,k){const i=DB.income.find(x=>x.id===id);if(!i)return;i.type=k;delete i.ask;saveDB();renderDashboard();toast('Saved','good');}
function phInDrop(id){const n=DB.income.findIndex(x=>x.id===id),i=DB.income[n];if(!i)return;DB.income.splice(n,1);saveDB();renderDashboard();undoBar('Removed from income',()=>{DB.income.splice(n,0,i);saveDB();renderDashboard();});}
// Typed right after the bank message arrived: name that one instead of adding a second
function phTyped(list){
  const used=new Set();return list.filter(x=>{if(x.ref||x.auto)return true;const e=DB.expenses.find(y=>String(y.id).startsWith('sms-')&&!y.named&&!used.has(y.id)&&y.date===x.date&&Math.abs(y.amount-x.amount)<.005);if(!e)return true;used.add(e.id);if(!/^expense$/i.test(x.desc)){e.desc=x.desc;e.cat=x.cat;e.tag=x.tag;e.named=1;}delete e.ask;if(x.split)spQuick(e.id,x.split);return false;});
}
// ── Connecting the iPhone ──────────────────────────────────────
async function phLoad(){if(!supa||!cloudLoaded)return;try{const{data,error}=await supa.from('phone_keys').select('made_at,used_at');if(!error){phState=(data||[]).sort((a,b)=>a.made_at<b.made_at?1:-1)[0]||{};if(phState.used_at||!phState.made_at)phKeep('');renderPhone();}}catch(e){}}
const sha256=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
async function phConnect(sure){
  if(phState&&phState.made_at&&!sure){openModal('Make a new key?','<p>The key inside your current shortcut will stop working. You will need to paste the new one there.</p><div class="flex gap8 mt16"><button class="btn btn-amber" onclick="closeModal();phConnect(1)">Make a new key</button><button class="btn btn-outline" onclick="closeModal()">Keep the old one</button></div>');return;}
  const k=[...crypto.getRandomValues(new Uint8Array(30))].map(b=>b.toString(16).padStart(2,'0')).join('');
  try{const a=await supa.from('phone_keys').delete().neq('hash','');if(a.error)throw a.error;const b=await supa.from('phone_keys').insert({hash:await sha256(k)});if(b.error)throw b.error;}catch(e){toast('Could not make a key. Check your connection.','bad');return;}
  phKeep(k);phState={made_at:new Date().toISOString()};renderPhone();
}
async function phOff(){try{const a=await supa.from('phone_keys').delete().neq('hash','');if(a.error)throw a.error;}catch(e){toast('Could not disconnect. Try again.','bad');return;}phKeep('');phState={};renderPhone();toast('iPhone disconnected','info');}
async function phCopy(b,w){const t=w==='key'?phKey:PHONE_ASK;try{await navigator.clipboard.writeText(t);const o=b.textContent;b.textContent='Copied';setTimeout(()=>b.textContent=o,1600);}catch(e){openModal('Copy this',`<input readonly value="${E(t)}" onfocus="this.select()" style="width:100%"/>`);}}
function renderPhone(){
  const el=$('#ap-phone');if(!el)return;const s=phState||{},cp=(w,t)=>`<button class="btn btn-outline btn-sm" onclick="phCopy(this,'${w}')">${t}</button>`,raw=DB.phoneRaw||[];
  const top=s.used_at?`<p class="ph-ok">${ico('check')}<span>Connected. Last heard from your iPhone ${lfTimeAgo(new Date(s.used_at).getTime())}.</span></p>`:s.made_at?'<p>Waiting to hear from your iPhone for the first time.</p>':'<p>Every bank message can become an expense by itself, even ₹10. You set this up once, in about five minutes, on your iPhone.</p>';
  const steps=phKey?`<ol class="ph-s">
    <li><b>Open the Shortcuts app</b> and tap <b>+</b>. You will see a box that says <b>Describe a shortcut</b>.</li>
    <li>Paste this description there and send it. Your iPhone builds the shortcut. ${cp('ask','Copy the description')}</li>
    <li>Tap <b>Edit</b> and open <b>Get Contents of URL</b>. Replace <code>PASTE-KEY-HERE</code> with your key. ${cp('key','Copy the key')}</li>
    <li>Check it: the only filter is that the message contains <b>${PHONE_WORDS}</b>, with no Sender line, it runs <b>immediately</b>, Method is <b>POST</b>, Request Body is <b>JSON</b>, and <code>text</code> holds the <b>message</b>.</li>
    <li>Press <b>play</b> once and tap <b>Allow</b>. Then come back here. <button class="btn btn-amber btn-sm" onclick="phLoad()">Check now</button></li></ol><p class="text-dim text-sm">This key stays here for one hour, or until your iPhone connects. It can only drop messages in. It cannot read anything.</p>`:'';
  el.innerHTML=`${top}${steps}<div class="flex gap8 flex-wrap mt16">${phKey?'':`<button class="btn ${s.made_at?'btn-outline':'btn-amber'}" onclick="phConnect()">${s.made_at?'Show the steps with a new key':'Connect my iPhone'}</button>`}${s.made_at?'<button class="btn btn-outline" onclick="phOff()">Disconnect</button>':''}</div>${raw.length?`<h3 class="mt16">Messages I could not read</h3>${raw.map(r=>`<div class="bill-row"><div style="flex:1" class="text-sm">${E(r.t)}</div><button class="icon-b" aria-label="Remove" onclick="DB.phoneRaw=DB.phoneRaw.filter(x=>x.id!=='${E(r.id)}');saveDB();renderPhone()">${ico('trash')}</button></div>`).join('')}`:''}`;
}
setInterval(phoneTick,20000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){setTimeout(phoneTick,1800);if($('#page-autopilot.active'))phLoad();}});
addEventListener('load',()=>{const t=setInterval(()=>{if(booted&&cloudLoaded){clearInterval(t);phoneTick();}},1000);});
