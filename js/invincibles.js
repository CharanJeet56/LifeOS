// ═══════════════════════════════════════════════════════════════
// INVINCIBLES — every commitment, editable from the ground up
// paid = what was already paid before tracking + payments logged since.
// A back-dated payment can be marked as part of the already-paid amount, so it is never counted twice.
// ═══════════════════════════════════════════════════════════════
const DEBT_KINDS=['EMI','Extra payment','Prepayment','Settlement'];
function debtBasePaid(d){
  if(d.basePaid==null)d.basePaid=Math.max(0,(d.paid||0)-total((d.emiLog||[]).filter(e=>!e.inBase)));
  return d.basePaid;
}
function recalcDebt(d){
  const log=d.emiLog||(d.emiLog=[]),base=Math.max(debtBasePaid(d),total(log.filter(e=>e.inBase)));
  d.paid=Math.max(0,Math.min(d.total,base+total(log.filter(e=>!e.inBase))));
  if(d.total>0&&d.paid>=d.total){if(!d.completedDate)d.completedDate=log.map(e=>e.date).sort().pop()||today();}else d.completedDate='';
}
const debtLeft=d=>Math.max(0,d.total-d.paid);
const debtById=id=>DB.debts.find(d=>d.id===id);
const debtDone=d=>d.total>0&&d.paid>=d.total;
function debtNextDue(d){
  if(!d.dueDay||debtDone(d))return null;const ym=ymNow();
  const paid=(d.emiLog||[]).some(e=>!e.inBase&&e.date&&e.date.startsWith(ym));
  return billDue(paid?ymAdd(ym,1):ym,d.dueDay);
}
function debtDefaultInBase(d,date){return debtBasePaid(d)>0&&date<(d.baseAsOf||today());}
function debtChanged(msg){saveDB();renderDebts();renderDashboard();if(msg)toast(msg,'good');}

function editDebt(id){
  const d=id?debtById(id):{total:0,emi:0,basePaid:0,dueDay:'',color:'#e9c46a',baseAsOf:today()};if(!d)return;if(id)debtBasePaid(d);
  openEditor({title:id?'Edit '+d.label:'New Invincible',value:{...d,basePaid:d.basePaid},ok:id?'Save':'Add',del:id?()=>delDebt(id):null,fields:[
    {k:'label',label:'Name',req:1,full:1,hint:'Only shown on this page. The dashboard, emails and LifeGram call it a commitment.'},
    {k:'total',label:'Total to pay (₹)',type:'number',req:1},{k:'emi',label:'Monthly amount (₹)',type:'number'},
    {k:'basePaid',label:'Already paid before tracking (₹)',type:'number'},{k:'baseAsOf',label:'Paid up to this date',type:'date',hint:'Payments on or before this date count as part of that amount.'},
    {k:'dueDay',label:'Due day of the month',type:'number'},{k:'rate',label:'Interest % a year',type:'number',hint:'Used to choose what to clear first.'},
    {k:'start',label:'Started on',type:'date'},{k:'color',label:'Colour',type:'color'},
    {k:'autoPay',label:'Log the monthly payment by itself on the due day',type:'check'},{k:'notes',label:'Notes',type:'area'}],
  onSave:o=>{
    if(!(o.total>0)){toast('Total must be more than 0','bad');return false;}
    if(o.basePaid>o.total){toast('Already paid cannot be more than the total','bad');return false;}
    o.dueDay=o.dueDay?Math.min(31,Math.max(1,Math.round(o.dueDay))):'';
    const moved=!id||o.baseAsOf!==d.baseAsOf||o.basePaid!==d.basePaid;
    if(o.autoPay&&!d.autoPay)o.autoLast=ymNow()>''&&o.dueDay&&billDue(ymNow(),o.dueDay)<today()?ymNow():ymAdd(ymNow(),-1);
    Object.assign(d,o);
    if(!id){d.id=uid();d.emiLog=[];DB.debts.push(d);}
    if(moved&&o.baseAsOf)(d.emiLog||[]).forEach(e=>{e.inBase=o.basePaid>0&&e.date<=o.baseAsOf;e.checked=1;});
    recalcDebt(d);debtChanged(id?'Saved':o.label+' added');
  }});
}
const addDebt=()=>editDebt();
function delDebt(id){const d=debtById(id);if(!d||!confirm('Delete '+d.label+' and its payment history?'))return;binAdd('debts',d);DB.debts=DB.debts.filter(x=>x.id!==id);debtChanged();toast('Deleted. Restore it from System Control.','info');}

function payDebt(id,i){
  const d=debtById(id);if(!d)return;const e=i==null?null:d.emiLog[i],date=e?e.date:today();
  openEditor({title:(e?'Edit payment, ':'Log payment, ')+d.label,ok:e?'Save':'Log payment',
    value:e?{...e,inBase:!!e.inBase}:{amount:Math.min(d.emi||0,debtLeft(d))||'',date,kind:'EMI',inBase:false,expense:true},
    del:e?()=>delEmi(id,i):null,fields:[
      {k:'amount',label:'Amount (₹)',type:'number',req:1},{k:'date',label:'Paid on',type:'date',req:1},
      {k:'kind',label:'Kind',type:'select',opts:DEBT_KINDS},{k:'note',label:'Note'},
      ...(debtBasePaid(d)>0?[{k:'inBase',label:'Already inside the '+fmt(d.basePaid)+' I marked as paid',type:'check',hint:'Tick this for old payments. They show in the history without raising the percentage.'}]:[]),
      ...(e?[]:[{k:'expense',label:'Also add it to my expenses',type:'check'}])],
    onSave:o=>{
      if(!(o.amount>0)){toast('Enter an amount','bad');return false;}
      const ex=o.expense;delete o.expense;o.checked=1;
      if(e)Object.assign(e,o);else d.emiLog.push({id:uid(),...o});
      d.emiLog.sort((a,b)=>(a.date||'').localeCompare(b.date||''));
      const was=debtDone(d);recalcDebt(d);
      if(ex&&!o.inBase)addExpenses([{desc:'Commitment payment',amount:o.amount,cat:'EMI',tag:'Need',date:o.date}]);
      debtChanged(debtDone(d)&&!was?d.label+' is cleared. Well done!':e?'Payment saved':o.inBase?'Added to history. Percentage unchanged.':'Payment logged');
      if($('#debt-detail-open'))openDebtTracker(id);
    }});
  if(!e&&debtBasePaid(d)>0){const dt=$('#ed-date'),ck=$('#ed-inBase'),xp=$('#ed-expense');dt.onchange=()=>{ck.checked=debtDefaultInBase(d,dt.value);xp.checked=!ck.checked;};}
}
function delEmi(id,i){const d=debtById(id);if(!d||!d.emiLog[i])return;d.emiLog.splice(i,1);recalcDebt(d);debtChanged('Payment removed');openDebtTracker(id);}
function toggleInBase(id,i){const d=debtById(id),e=d.emiLog[i];e.inBase=!e.inBase;d.emiLog.forEach(x=>x.checked=1);recalcDebt(d);debtChanged();openDebtTracker(id);}
function settleReview(id,all){const d=debtById(id);d.emiLog.forEach(e=>{if(!e.checked){e.inBase=all;e.checked=1;}});recalcDebt(d);debtChanged(all?'Fixed. Now '+Math.round(d.paid/d.total*100)+'% cleared.':'Kept as they are');}

function openDebtTracker(id){
  const d=debtById(id);if(!d)return;recalcDebt(d);const log=d.emiLog,p=d.total?d.paid/d.total*100:0,base=debtBasePaid(d),inB=total(log.filter(e=>e.inBase));
  const by={};log.filter(e=>!e.inBase).forEach(e=>{const k=(e.date||'').slice(0,7);by[k]=(by[k]||0)+e.amount;});
  const ks=Array.from({length:8},(_,i)=>ymAdd(ymNow(),i-7)),mx=Math.max(1,...ks.map(k=>by[k]||0));
  openModal(d.label,`<div id="debt-detail-open"></div>
    <div class="tiles"><div class="tile"><span>Total</span><b>${fmt(d.total)}</b></div><div class="tile"><span>Paid</span><b class="text-green">${fmt(d.paid)}</b></div><div class="tile"><span>Left</span><b class="text-red">${fmt(debtLeft(d))}</b></div><div class="tile"><span>Cleared</span><b>${p.toFixed(1)}%</b></div></div>
    ${bar(p,d.color)}
    <p class="text-dim mt8">${base>0?fmt(base)+' was paid before tracking'+(inB?', and '+fmt(inB)+' of that is itemised below.':'.'):'Every rupee here comes from the payments below.'}${d.notes?'<br>'+E(d.notes):''}</p>
    <div class="week-bars" style="grid-template-columns:repeat(8,1fr)">${ks.map(k=>`<div class="wb"><em>${by[k]?fmt(by[k]):''}</em><b style="height:${by[k]?Math.max(4,by[k]/mx*70):3}px;background:${d.color||'var(--amber)'}"></b><span>${ymName(k,{month:'short'})}</span></div>`).join('')}</div>
    <div class="flex justify-between items-center mt16"><div class="sec-head" style="margin:0">Payments</div><button class="btn btn-amber btn-sm" onclick="payDebt('${id}')">Log payment</button></div>
    ${log.length?log.map((e,i)=>({e,i})).reverse().map(({e,i})=>`<div class="bill-row"><div style="flex:1;min-width:0"><b class="money">${fmt(e.amount)}</b> <span class="text-dim">${E(e.kind||'EMI')}${e.note?', '+E(e.note):''}</span><div class="text-dim text-sm">${e.date||'No date'}${e.inBase?', part of the already-paid amount':''}</div></div>${base>0?`<button class="btn btn-outline btn-xs" onclick="toggleInBase('${id}',${i})">${e.inBase?'Count separately':'Already counted'}</button>`:''}<button class="del-btn" data-ed="1" aria-label="Edit payment" onclick="payDebt('${id}',${i})">${ico('pencil-line')}</button></div>`).join(''):'<p class="text-dim mt8">No payments logged yet.</p>'}`);
}

// ── Payoff plan: month by month, freed-up money rolls to the next ──
let planOrder='small';
function payoffPlan(extra,order){
  const l=DB.debts.filter(d=>debtLeft(d)>0).map(d=>({d,left:debtLeft(d),emi:d.emi||0,rate:d.rate||0}));
  const cmp={small:(a,b)=>a.left-b.left,rate:(a,b)=>b.rate-a.rate||a.left-b.left,big:(a,b)=>b.left-a.left}[order];l.sort(cmp);
  const budget=total(l,x=>x.emi)+extra;let m=0;
  if(budget<=0)return null;
  while(l.some(x=>x.left>0)&&m<600){
    m++;let pot=budget;
    l.forEach(x=>{if(x.left>0){const p=Math.min(x.left,x.emi,pot);x.left-=p;pot-=p;if(x.left<=0)x.end=m;}});
    for(const x of l){if(pot<=0)break;if(x.left>0){const p=Math.min(x.left,pot);x.left-=p;pot-=p;if(x.left<=0)x.end=m;}}
  }
  return{months:m,list:l};
}
function calcPlanner(){
  const el=$('#planner-result');if(!el)return;const extra=Math.max(0,parseFloat($('#planner-extra').value)||0),base=payoffPlan(0,planOrder),p=payoffPlan(extra,planOrder);
  $$('#plan-order button').forEach(b=>b.classList.toggle('on',b.dataset.o===planOrder));
  if(!DB.debts.some(d=>!debtDone(d))){el.innerHTML='<p>You have nothing left to clear.</p>';return;}
  if(!p){el.innerHTML='<p class="text-dim">Add a monthly amount to see your freedom date.</p>';return;}
  const saved=base&&extra?base.months-p.months:0;
  el.innerHTML=`<div class="plan-free"><span>Free by</span><b>${ymName(ymAdd(ymNow(),p.months))}</b><small>${p.months} month${p.months>1?'s':''}${saved>0?', '+saved+' sooner than now':''}</small></div>
    ${p.list.sort((a,b)=>a.end-b.end).map((x,i)=>`<div class="plan-row"><span>${i+1}. ${E(x.d.label)}</span><div><i style="width:${x.end/p.months*100}%;background:${x.d.color||'var(--amber)'}"></i></div><em>${ymName(ymAdd(ymNow(),x.end),{month:'short',year:'2-digit'})}</em></div>`).join('')}`;
}
function renderDebts(){
  const list=$('#debt-list');if(!list)return;DB.debts.forEach(recalcDebt);
  const act=DB.debts.filter(d=>!debtDone(d)),won=DB.debts.filter(debtDone),left=total(act,debtLeft),emi=total(act,d=>d.emi),all=total(DB.debts,d=>d.total),paid=total(DB.debts,d=>d.paid);
  $('#inv-total').textContent=fmt(left);$('#inv-monthly').textContent=fmt(emi);$('#inv-paid').textContent=fmt(paid);
  const pl=payoffPlan(0,'small');$('#inv-months').textContent=!act.length?'Free':pl?ymName(ymAdd(ymNow(),pl.months),{month:'short',year:'numeric'}):'Set amounts';
  $('#inv-crown').innerHTML=`<div class="flex justify-between"><span>${fmt(paid)} of ${fmt(all)} conquered</span><b>${all?(paid/all*100).toFixed(1):0}%</b></div>${bar(all?paid/all*100:0)}`;
  const mon=ymNow(),card=d=>{
    const p=d.total?d.paid/d.total*100:0,due=debtNextDue(d),dl=due?daysBetween(today(),due):null,un=debtBasePaid(d)>0?(d.emiLog||[]).filter(e=>!e.checked):[],paidM=total((d.emiLog||[]).filter(e=>!e.inBase&&(e.date||'').startsWith(mon))),mo=d.emi>0?Math.ceil(debtLeft(d)/d.emi):null;
    return`<article class="inv-card" style="--c:${d.color||'var(--amber)'}"><header><div><h3>${E(d.label)}</h3><span>${debtDone(d)?'Cleared on '+(d.completedDate||'an unknown date'):dl==null?(mo?'About '+mo+' month'+(mo>1?'s':'')+' to go':'No monthly amount set'):dl<0?'Due '+-dl+' day'+(dl<-1?'s':'')+' ago':dl===0?'Due today':'Due in '+dl+' day'+(dl>1?'s':'')}</span></div><b>${p.toFixed(p<100&&p%1?1:0)}%</b></header>
      <div class="inv-bar"><i style="width:${p}%"></i>${[25,50,75].map(m=>`<u style="left:${m}%" class="${p>=m?'hit':''}"></u>`).join('')}</div>
      <div class="inv-nums"><div><span>Left</span><b class="money">${fmt(debtLeft(d))}</b></div><div><span>Paid</span><b class="money">${fmt(d.paid)}</b></div><div><span>Monthly</span><b class="money">${fmt(d.emi||0)}</b></div><div><span>This month</span><b class="money ${paidM?'text-green':''}">${paidM?fmt(paidM):'Not yet'}</b></div></div>
      ${un.length?`<div class="inv-fix">${fmt(d.basePaid)} was marked as already paid, and ${un.length} logged payment${un.length>1?'s are':' is'} added on top (${fmt(total(un))}). Were they part of the already-paid amount?<div class="flex gap8 mt8 flex-wrap"><button class="btn btn-amber btn-sm" onclick="settleReview('${d.id}',true)">Yes, don’t count twice</button><button class="btn btn-outline btn-sm" onclick="settleReview('${d.id}',false)">No, they are extra</button><button class="btn btn-outline btn-sm" onclick="openDebtTracker('${d.id}')">Choose one by one</button></div></div>`:''}
      <footer>${debtDone(d)?'':`<button class="btn btn-amber btn-sm" onclick="payDebt('${d.id}')">Log payment</button>`}<button class="btn btn-outline btn-sm" onclick="openDebtTracker('${d.id}')">History</button><button class="btn btn-outline btn-sm" onclick="editDebt('${d.id}')">Edit</button></footer></article>`;
  };
  list.innerHTML=act.length?act.sort((a,b)=>(debtNextDue(a)||'9').localeCompare(debtNextDue(b)||'9')).map(card).join(''):'<p class="text-dim">Nothing active. Add one to start tracking it.</p>';
  $('#conquered-section').style.display=won.length?'block':'none';$('#conquered-list').innerHTML=won.map(card).join('');
  calcPlanner();
}
