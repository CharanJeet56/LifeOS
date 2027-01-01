// ═══════════════════════════════════════════════════════════════
// SPLITS — who owes you, for which bill, and who has paid
//
// Split any expense in a few taps. When a friend's money arrives in a bank message,
// it finds the right person and ticks them off. It only does that when it is sure.
// ═══════════════════════════════════════════════════════════════
let spB=null; // the split being made now
const spOpen=()=>DB.splits.filter(s=>!s.received),spOf=id=>DB.splits.filter(s=>s.bill===id),spNoName=s=>/^friend( \d+)?$/i.test(s.person||'');
const SP_SMALL=/^(akka|anna|annaya|annayya|bhai|bro|sir|garu|uncle|aunty|amma|mr|ms|mrs|kumar|reddy|rao|singh|sharma|sai|sri|devi|lakshmi|krishna)$/i;
const spWords=s=>String(s||'').toLowerCase().replace(/[^a-z\s]/g,' ').split(/\s+/).filter(w=>w.length>2);
// "Abhishek" and "KOLUGURI ABHISHEK" are the same person. Common words like Sai or Kumar alone prove nothing.
function spSame(person,bank){
  const k=String(bank||'').trim().toUpperCase();if(!k||spNoName({person}))return false;if(((DB.splitNames||{})[k]||'').toLowerCase()===person.toLowerCase())return true;
  const a=spWords(person),b=spWords(bank),hit=w=>b.some(x=>x===w||(w.length>=5&&x.length>=5&&(x.startsWith(w)||w.startsWith(x))));
  const strong=a.filter(w=>!SP_SMALL.test(w)),joined=b.join('');return strong.length?strong.every(hit):a.length>1&&(a.every(hit)||joined.includes(a.join('')));
}
function spFriends(){ // the people he splits with most, newest names included
  const n={},add=(x,w)=>{x=qlClean(x);if(x.length<2||x.length>24||spNoName({person:x}))return;const k=x.toLowerCase();(n[k]=n[k]||{x,c:0}).c+=w;};
  DB.splits.forEach(s=>add(s.person||'',2));DB.income.forEach(i=>{const m=/^Received from ([^:]+?)(?::|$)/i.exec(i.note||'');if(m&&i.type==='split')add(m[1],1);});
  return Object.values(n).sort((a,b)=>b.c-a.c).map(v=>v.x).filter((x,i,a)=>a.findIndex(y=>y.toLowerCase().split(' ')[0]===x.toLowerCase().split(' ')[0])===i).slice(0,10);
}
// ── Making a split ─────────────────────────────────────────────
function splitOpen(id){
  const e=DB.expenses.find(x=>x.id===id);if(!e)return;const old=spOf(id);
  spB={id,total:e.amount,me:true,p:old.map(s=>({id:s.id,n:s.person,amt:s.amount,fix:1,done:s.received}))};
  if(old.length&&Math.abs(total(old)-e.amount)<1)spB.me=false;
  openModal('Split '+(e.desc||'this'),'<div id="sp-form"></div>');spDraw();
}
function spCalc(){
  const o=spB.p.filter(x=>!x.fix),left=spB.total-total(spB.p.filter(x=>x.fix),x=>x.amt),k=o.length+(spB.me?1:0);
  if(o.length){const s=Math.max(0,Math.round(left/k));o.forEach(x=>x.amt=s);if(!spB.me)o[0].amt=Math.round((left-s*(o.length-1))*100)/100;}
  return Math.round((spB.total-total(spB.p,x=>x.amt))*100)/100;
}
function spDraw(){
  const el=$('#sp-form');if(!el||!spB)return;const mine=spCalc(),has=n=>spB.p.some(x=>x.n.toLowerCase()===n.toLowerCase()),fr=spFriends().filter(n=>!has(n)),ok=spB.p.length&&mine>=-.01&&(spB.me||mine<1);
  el.innerHTML=`<p class="sp-t"><b class="money">${fmt(spB.total)}</b><span>${spB.p.length?'between '+(spB.p.length+(spB.me?1:0))+' people':'Who was there?'}</span></p>
    ${fr.length?`<div class="ql-chips sp-fr">${fr.map(n=>`<button type="button" class="ql-chip" onclick="spAdd(this.textContent)">${E(n)}</button>`).join('')}</div>`:''}
    <form class="ph-f" onsubmit="event.preventDefault();spAdd(this.n.value,1)"><input name="n" aria-label="Add a friend" placeholder="Add a name, or a number like 4" maxlength="24" autocomplete="off"/><button class="btn btn-outline btn-sm">Add</button></form>
    <div class="sp-l"><label class="sp-r me"><input type="checkbox" ${spB.me?'checked':''} onchange="spB.me=this.checked;spDraw()"/><span>You</span><b class="money ${mine<-.01?'text-red':''}">${fmt(mine)}</b></label>
    ${spB.p.map((x,i)=>`<div class="sp-r"><button type="button" class="icon-b" aria-label="Remove ${E(x.n)}" onclick="spB.p.splice(${i},1);spDraw()" ${x.done?'disabled':''}>${ico('x')}</button><span>${E(x.n)}${x.done?'<small class="text-dim"> paid</small>':''}</span><input type="number" inputmode="decimal" step="any" min="0" aria-label="${E(x.n)}'s share" value="${x.amt}" ${x.done?'disabled':''} onchange="spSet(${i},this.value)"/></div>`).join('')}</div>
    ${mine<-.01?'<p class="text-red text-sm">The shares are more than the bill.</p>':!spB.me&&mine>=1?`<p class="text-red text-sm">${fmt(mine)} is not given to anyone.</p>`:'<p class="text-dim text-sm">Shares are equal until you change one.</p>'}
    <div class="flex gap8 mt16"><button class="btn btn-amber" onclick="spSave()" ${ok?'':'disabled'}>Save split</button>${spOf(spB.id).some(s=>!s.received)?'<button class="btn btn-outline" onclick="spClear()">Remove split</button>':''}</div>`;
}
function spAdd(n,typed){
  n=qlClean(n).slice(0,24);if(!n)return;const k=/^\d{1,2}$/.test(n)?+n:0;
  if(k){if(k>30){toast('That is a lot of friends. Pick up to 30.','bad');return;}let f=spB.p.length+1;for(let i=0;i<k;i++)spB.p.push({n:'Friend '+(f++)});}
  else if(spB.p.some(x=>x.n.toLowerCase()===n.toLowerCase())){toast(n+' is already there','info');return;}else spB.p.push({n:n[0].toUpperCase()+n.slice(1)});
  spDraw();if(typed){const i=$('#sp-form input[name=n]');if(i)i.focus({preventScroll:true});}
}
function spSet(i,v){const x=spB.p[i],n=parseFloat(v);if(!x)return;if(v===''){delete x.fix;}else if(n>=0){x.amt=Math.round(n*100)/100;x.fix=1;}spDraw();}
function spWrite(e,list){ // list: [{id?,n,amt}]
  const keep=new Set(list.map(x=>x.id).filter(Boolean));DB.splits=DB.splits.filter(s=>s.bill!==e.id||s.received||keep.has(s.id));
  list.forEach(x=>{const s=x.id&&DB.splits.find(y=>y.id===x.id);if(s){if(!s.received){s.person=x.n;s.amount=x.amt;}}else DB.splits.push({id:uid(),person:x.n,amount:x.amt,reason:e.desc||e.cat||'',date:e.date,received:false,bill:e.id});});
}
function spSave(){
  const e=DB.expenses.find(x=>x.id===spB.id);if(!e||!spB.p.length)return;spCalc();spWrite(e,spB.p.filter(x=>x.amt>0));if(e.ask&&e.named)delete e.ask;
  const o=total(spOf(e.id).filter(s=>!s.received));closeModal();spB=null;spLate();saveDB();spRefresh();toast(o?fmt(o)+' to come back':'Split saved','good');
}
function spClear(){const id=spB.id,gone=DB.splits.filter(s=>s.bill===id&&!s.received);DB.splits=DB.splits.filter(s=>!gone.includes(s));closeModal();saveDB();spRefresh();undoBar('Split removed',()=>{DB.splits.push(...gone);saveDB();spRefresh();});}
function spRefresh(){renderSplits();if($('#page-income.active'))renderIncome();renderExpenses();renderDashboard();}
// "dinner 1500 split 5" means five people, you included
const SP_TEXT=/[,\s]*\bsplit\s*(?:by|in|into|among|between|for)?\s*(\d{1,2})\s*(?:ways?|people|persons?|of us)?\s*$/i;
function spText(t){const m=SP_TEXT.exec(t||'');return m&&+m[1]>=2&&+m[1]<=31?{t:t.slice(0,m.index).trim(),n:+m[1]}:{t,n:0};}
function spQuick(id,n){const e=DB.expenses.find(x=>x.id===id);if(!e||n<2||spOf(id).length)return;const s=Math.round(e.amount/n);if(s>0)spWrite(e,Array.from({length:n-1},(_,i)=>({n:'Friend '+(i+1),amt:s})));spLate();}
// ── Money that came back ───────────────────────────────────────
const spNear=(a,b)=>Math.abs(a-b)<=1;
function spFind(who,amt,date){ // sure: tick it alone. maybe: offer it as a button
  const l=spOpen().filter(s=>s.date<=dayAt(date,1)&&daysBetween(s.date,date)<=150).sort((a,b)=>a.date.localeCompare(b.date)),mine=l.filter(s=>spSame(s.person,who));
  const people=new Set(mine.map(s=>s.person.toLowerCase()));
  if(people.size===1){
    const one=mine.filter(s=>spNear(s.amount,amt));if(one.length)return{sure:[one[0]]};
    if(mine.length>1&&spNear(total(mine),amt))return{sure:mine};
    return{maybe:mine.slice(0,3)};
  }
  if(people.size>1){const one=mine.filter(s=>spNear(s.amount,amt));return{maybe:(one.length?one:mine).slice(0,3)};}
  const same=l.filter(s=>spNear(s.amount,amt)),blank=same.filter(spNoName);
  const pupil=DB.students.some(s=>spSame(s.name||'',who))||DB.income.some(i=>i.type==='teaching'&&spWords(i.note).some(w=>w.length>3&&!SP_SMALL.test(w)&&spWords(who).includes(w)));
  if(!pupil&&blank.length&&blank.length===same.length&&daysBetween(blank[0].date,date)<=30&&new Set(blank.map(s=>s.bill||s.id)).size===1)return{sure:[blank[0]],name:1};
  return{maybe:same.filter((s,i)=>!spNoName(s)||same.findIndex(x=>spNoName(x)&&x.bill===s.bill)===i).slice(0,3)};
}
function spTake(i,l,who){ // this income pays these shares
  const nm=phName(who)||'';l.forEach(s=>{if(spNoName(s)&&nm){s.was=s.person;s.person=nm;}s.received=true;s.receivedDate=i.date;s.inc=i.id;});
  i.type='split';delete i.ask;i.note='Received from '+l[0].person+': '+[...new Set(l.map(s=>s.reason).filter(Boolean))].join(', ');
  const left=l[0].bill?spOf(l[0].bill).filter(s=>!s.received):[];return l[0].person+' paid back '+fmt(i.amount)+(l[0].reason?' for '+l[0].reason:'')+(l[0].bill?left.length?'. '+left.length+' left':'. Everyone has paid':'');
}
function spAuto(i,who){const f=spFind(who,i.amount,i.date);return f.sure?spTake(i,f.sure,who):'';}
function spLate(){ // money that came first, before the split was made
  DB.income.filter(i=>i.ask&&i.who&&daysBetween(i.date,today())<=7).forEach(i=>spAuto(i,i.who));
}
function spPick(inc,sid){const i=DB.income.find(x=>x.id===inc),s=DB.splits.find(x=>x.id===sid);if(!i||!s||s.received)return;if(i.who&&!spNoName(s)){DB.splitNames=DB.splitNames||{};DB.splitNames[i.who.trim().toUpperCase()]=s.person;}const t=spTake(i,[s],i.who);saveDB();spRefresh();toast(t,'good');}
const spChips=i=>{if(!i.who)return'';const f=spFind(i.who,i.amount,i.date);return(f.sure||f.maybe||[]).map(s=>`<button class="ql-chip sp" onclick="spPick('${E(i.id)}','${E(s.id)}')">${E(s.person)}, ${E(mask(s.reason||'split'))}${spNear(s.amount,i.amount)?'':' ('+fmt(s.amount)+')'}</button>`).join('');};
function markSplitReceived(id){
  const s=DB.splits.find(x=>x.id===id);if(!s||s.received)return;
  // The bank message may be here already, still waiting for a name
  const b=DB.income.find(i=>i.ref&&spNear(i.amount,s.amount)&&Math.abs(daysBetween(i.date,today()))<=3&&!DB.splits.some(x=>x.inc===i.id)&&(i.ask||i.type==='split'));
  if(b)spTake(b,[s],b.who);
  else{const i=moneyIn({id:'spl-'+id,date:today(),type:'split',amount:s.amount,note:'Received from '+s.person+(s.reason?': '+s.reason:'')});DB.income=DB.income.filter(x=>x.id!==i.id);DB.income.push(i);s.received=true;s.receivedDate=today();s.inc=i.id;}
  saveDB();spRefresh();undoBar(s.person+' paid back '+fmt(s.amount),()=>spUndo(id));
}
function spUndo(id){
  const s=DB.splits.find(x=>x.id===id);if(!s||!s.received)return;const i=DB.income.find(x=>x.id===s.inc);
  if(i&&i.id==='spl-'+id){moneyOut(i);DB.income=DB.income.filter(x=>x!==i);}else if(i&&!DB.splits.some(x=>x!==s&&x.inc===i.id)){i.ask=1;i.type='other';i.note=phName(i.who)||i.note;}
  s.received=false;delete s.receivedDate;delete s.inc;if(s.was){s.person=s.was;delete s.was;}saveDB();spRefresh();
}
// An income that was deleted did not pay anyone back
const spIncomeGone=id=>DB.splits.forEach(s=>{if(s.inc===id){s.received=false;delete s.receivedDate;delete s.inc;if(s.was){s.person=s.was;delete s.was;}}});
// ── What you see ───────────────────────────────────────────────
function spBills(){
  const g=new Map();DB.splits.forEach(s=>{const k=s.bill||'x'+s.id;if(!g.has(k))g.set(k,[]);g.get(k).push(s);});
  return[...g].map(([k,l])=>{const e=DB.expenses.find(x=>x.id===k),open=l.filter(s=>!s.received);return{k,l,e,open,date:(e||l[0]).date,name:(e&&e.desc)||l[0].reason||'Money lent',left:total(open)};}).sort((a,b)=>(b.open.length?1:0)-(a.open.length?1:0)||String(b.date).localeCompare(String(a.date)));
}
function spMsg(p){const l=spOpen().filter(s=>s.person===p),w=l.map(s=>(s.reason||'our split')+' ('+qlDay(s.date).replace(/^\w+, /,'').toLowerCase().replace(/(\d+ )(\w)/,(_,a,b)=>a+b.toUpperCase())+') '+fmt(s.amount));return'Hi '+p.split(' ')[0]+', your share'+(l.length>1?'s are ':' is ')+w.join(', ')+(l.length>1?'. Total '+fmt(total(l)):'')+'. Please send it when you are free.';}
async function spAsk(p){const text=spMsg(p);if(navigator.share)try{await navigator.share({text});return;}catch(e){if(e.name==='AbortError')return;}try{await navigator.clipboard.writeText(text);toast('Message copied. Paste it to '+p,'good');}catch(e){openModal('Message for '+p,`<textarea rows="4" style="width:100%">${E(text)}</textarea>`);}}
let spAll=false;
function renderSplits(){
  const el=$('#split-board');if(!el)return;const o=spOpen(),B=spBills(),tot=$('#splits-total');if(tot)tot.textContent=fmt(total(o));
  const by={};o.filter(s=>!spNoName(s)).forEach(s=>(by[s.person]=by[s.person]||[]).push(s));const P=Object.entries(by).sort((a,b)=>total(b[1])-total(a[1])),show=spAll?B:B.filter(b=>b.open.length).concat(B.filter(b=>!b.open.length).slice(0,2));
  el.innerHTML=(P.length?`<div class="sp-p">${P.map(([n,l])=>`<div><b>${E(n)}</b><span class="money">${fmt(total(l))}</span><button class="btn btn-outline btn-sm" onclick="spAsk(this.dataset.p)" data-p="${E(n)}">Remind</button></div>`).join('')}</div>`:'')
    +(show.length?`<div class="sp-b">${show.map(b=>`<article class="${b.open.length?'':'done'}"><header><div><h3>${E(b.name)}</h3><p class="text-dim">${qlDay(b.date)}${b.e?', bill <span class="money">'+fmt(b.e.amount)+'</span>, your share <span class="money">'+fmt(Math.max(0,Math.round((b.e.amount-total(b.l))*100)/100))+'</span>':''}</p></div><em>${b.open.length?b.l.length-b.open.length+' of '+b.l.length+' paid':'All paid'}</em></header><div class="sp-bar"><i style="width:${(total(b.l)-b.left)/(total(b.l)||1)*100}%"></i></div>
      ${b.l.map(s=>`<div class="sp-i"><button class="sp-c ${s.received?'on':''}" aria-pressed="${!!s.received}" aria-label="${E(s.person)} ${s.received?'has paid. Tap to undo':'has not paid. Tap when paid'}" onclick="${s.received?'spUndo':'markSplitReceived'}('${E(s.id)}')">${s.received?ico('check'):''}</button><span>${E(s.person)}${s.received&&s.receivedDate?`<small class="text-dim"> ${qlDay(s.receivedDate).toLowerCase()}</small>`:''}</span><b class="money">${fmt(s.amount)}</b><button class="icon-b" aria-label="Edit ${E(s.person)}" onclick="editItem('splits','${E(s.id)}')">${ico('pencil-line')}</button></div>`).join('')}${b.e&&b.open.length?`<button class="link" onclick="splitOpen('${E(b.k)}')">Change split</button>`:''}</article>`).join('')}</div>`
      :'<p class="text-dim">Nobody owes you anything. Open an expense and tap Split, or type “dinner 1500 split 5” when you log it.</p>')
    +(B.length>show.length||spAll&&B.length>2?`<button class="link" onclick="spAll=!spAll;renderSplits()">${spAll?'Show less':'Show all '+B.length}</button>`:'');
}
const spTag=e=>{const l=spOf(e.id);if(!l.length)return'';const n=l.filter(s=>s.received).length;return`<small class="sp-tag ${n===l.length?'ok':''}">${n===l.length?'Split, all paid':'Split, '+n+' of '+l.length+' paid'}</small>`;};
function spToast(id){const t=$('#toast'),b=document.createElement('button');b.textContent='Split';b.onclick=()=>{t.classList.remove('show');splitOpen(id);};t.appendChild(b);}
