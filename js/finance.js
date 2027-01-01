// ═══════════════════════════════════════════════════════════════
// FINANCE
// ═══════════════════════════════════════════════════════════════
function setBalance(){
  const v=parseFloat($('#balance-input').value);if(isNaN(v)){toast('Enter valid balance','bad');return;}
  DB.settings.balance=v;saveDB();$('#fin-balance').textContent=fmt(v);toast('Balance updated','good');
}
function setBudget(){
  const v=parseInt($('#budget-input').value);if(!v||v<0){toast('Enter valid budget','bad');return;}
  DB.settings.budget=v;saveDB();$('#current-budget').textContent=fmt(v);toast('Monthly budget set: '+fmt(v),'good');
}
function setDailyBudget(){
  const v=parseInt($('#daily-budget-input').value);if(!v||v<0){toast('Enter valid daily budget','bad');return;}
  DB.settings.dailyBudget=v;saveDB();$('#current-daily-budget').textContent=fmt(v);toast('Daily budget set: '+fmt(v),'good');
}
function getDailyBudget(){
  if(DB.settings.dailyBudget>0)return DB.settings.dailyBudget;
  const budget=DB.settings.budget||0;
  if(!budget)return 0;
  const now_=new Date();return Math.round(budget/new Date(now_.getFullYear(),now_.getMonth()+1,0).getDate());
}
function toggleExpOther(){
  const v=$('#exp-cat').value;$('#exp-other-wrap').style.display=v==='Other'?'block':'none';
}
// ── Expense date-range filter helper ───────────────────────────
function ymdLocal(x){return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');}
function getExpRange(rf){
  const d=new Date();const t=today();
  if(!rf||rf==='all')return null;
  if(rf==='today')return{from:t,to:t};
  if(rf==='this-week'){const dow=d.getDay();const mon=new Date(d);mon.setDate(d.getDate()-(dow===0?6:dow-1));return{from:ymdLocal(mon),to:t};}
  if(rf==='past-week'){const dow=d.getDay();const mon=new Date(d);mon.setDate(d.getDate()-(dow===0?6:dow-1));const ps=new Date(mon);ps.setDate(mon.getDate()-7);const pe=new Date(mon);pe.setDate(mon.getDate()-1);return{from:ymdLocal(ps),to:ymdLocal(pe)};}
  if(rf==='this-month')return{from:d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01',to:t};
  if(rf==='past-month'){const pm=new Date(d.getFullYear(),d.getMonth()-1,1);const pe=new Date(d.getFullYear(),d.getMonth(),0);return{from:ymdLocal(pm),to:ymdLocal(pe)};}
  return null;
}
// ── Breakdown month browsing ───────────────────────────────────
let bdYear=new Date().getFullYear();let bdMonth=new Date().getMonth();
function bdPrevMonth(){bdMonth--;if(bdMonth<0){bdMonth=11;bdYear--;}renderBreakdown();}
function bdNextMonth(){const n=new Date();if(bdYear>n.getFullYear()||(bdYear===n.getFullYear()&&bdMonth>=n.getMonth()))return;bdMonth++;if(bdMonth>11){bdMonth=0;bdYear++;}renderBreakdown();}
function renderBreakdown(){
  const lbl=$('#breakdown-label');
  if(lbl)lbl.textContent=new Date(bdYear,bdMonth).toLocaleDateString('en-IN',{month:'short',year:'numeric'});
  const pfx=bdYear+'-'+String(bdMonth+1).padStart(2,'0');
  const me=DB.expenses.filter(e=>e.date&&e.date.startsWith(pfx));
  const total=me.reduce((a,e)=>a+e.amount,0);
  const bd=$('#spend-breakdown');if(!bd)return;bd.innerHTML='';
  if(!total){bd.innerHTML='<div class="text-dim text-sm" style="padding:8px 0">No expenses this month</div>';return;}
  bd.innerHTML+=`<div class="flex justify-between text-mono text-xs mb8" style="color:var(--text2);border-bottom:1px solid var(--border);padding-bottom:6px"><span>TOTAL SPENT</span><span class="text-amber">${fmt(total)}</span></div>`;
  const cats={};me.forEach(e=>{cats[e.cat]=(cats[e.cat]||0)+e.amount;});
  Object.entries(cats).sort((a,b)=>b[1]-a[1]).forEach(([cat,amt])=>{
    const p=total?Math.round(amt/total*100):0;
    bd.innerHTML+=`<div style="margin-bottom:7px"><div class="flex justify-between text-sm" style="margin-bottom:3px"><span>${qlEsc(cat)}</span><span class="text-mono">${fmt(amt)} <span class="text-dim">(${p}%)</span></span></div><div class="prog-wrap" style="height:3px;margin:0"><div class="prog-fill" style="width:${p}%"></div></div></div>`;
  });
}
function addExpense(){
  const amount=parseFloat($('#exp-amount').value);
  if(!amount||amount<=0){toast('Enter a valid amount','bad');return;}
  const tag=$('#exp-tag').value;
  const desc=$('#exp-desc').value.trim();
  let cat=$('#exp-cat').value;
  if(cat==='Other'){cat=ownCat($('#exp-cat-other').value);$('#exp-cat-other').value='';}
  const expDateVal=document.getElementById('exp-date-picker')?.value||today();
  DB.expenses.push({id:uid(),date:expDateVal,amount,tag,desc,cat});
  if(DB.settings.balance>0)DB.settings.balance=Math.max(0,DB.settings.balance-amount);
  saveDB();
  $('#exp-amount').value='';$('#exp-desc').value='';
  const _dp=document.getElementById('exp-date-picker');if(_dp)_dp.value=today();
  renderExpenses();renderDashboard();
  if(tag==='Waste')toast('😑 Waste logged — Balance: '+fmt(DB.settings.balance),'bad');
  else toast('✓ Expense added: '+fmt(amount)+taxNote()+'. Balance: '+fmt(DB.settings.balance),'good');
}

// Expense history: any month, from the first entry to the newest
const isYm=v=>/^\d{4}-\d\d$/.test(v);
function expMonths(){const m=DB.expenses.map(e=>(e.date||'').slice(0,7)).filter(isYm).concat(ymNow()).sort(),o=[];let y=m[m.length-1];while(y>=m[0]&&o.length<240){o.push(y);y=ymAdd(y,-1);}return o;}
function expFill(){
  const s=$('#exp-filter-range'),c=$('#exp-filter-cat'),g=$('#exp-months'),ms=expMonths(),k=ms.join(),keep=s.value;
  if(g.dataset.k!==k){g.dataset.k=k;g.innerHTML=ms.map(m=>`<option value="${m}">${ymName(m)}</option>`).join('');s.value=isYm(keep)&&!ms.includes(keep)?ymNow():keep;}
  const own=[...new Set(DB.expenses.map(e=>e.cat).filter(x=>x&&!QL_CATS.includes(x)))].sort((a,b)=>a.localeCompare(b)),ck=own.join('|'),cv=c.value;
  if(c.dataset.k!==ck){c.dataset.k=ck;[...c.querySelectorAll('[data-own]')].forEach(x=>x.remove());own.forEach(x=>{const o=new Option(x,x);o.dataset.own=1;c.add(o);});c.value=cv;if(c.selectedIndex<0)c.value='';}
  const v=s.value,ym=isYm(v);$('#exp-prev').disabled=ym&&v<=ms[ms.length-1];$('#exp-next').disabled=!ym||v>=ms[0];
}
function expTop(){const w=$('#exp-tbody').closest('.tbl-wrap');if(w)w.scrollTop=0;}
function expMove(n){const s=$('#exp-filter-range');s.value=isYm(s.value)?ymAdd(s.value,n):ymNow();expTop();renderExpenses();}
function renderExpenses(){
  expFill();
  const tf=$('#exp-filter-tag').value;const cf=$('#exp-filter-cat').value;
  const rf=$('#exp-filter-range')?$('#exp-filter-range').value:'this-week';
  let ex=[...DB.expenses].reverse().sort((a,b)=>b.date.localeCompare(a.date));
  const range=isYm(rf)?{from:rf+'-01',to:rf+'-31'}:getExpRange(rf);
  if(range)ex=ex.filter(e=>e.date&&e.date>=range.from&&e.date<=range.to);
  if(tf)ex=ex.filter(e=>e.tag===tf);if(cf)ex=ex.filter(e=>e.cat===cf);
  const tb=$('#exp-tbody');let rows='';
  if(!ex.length){rows=`<tr><td colspan="6" class="text-dim" style="text-align:center;padding:16px;font-size:12px">${isYm(rf)?'No expenses in '+ymName(rf):'No expenses in this range'}</td></tr>`;}
  const cap=isYm(rf)?ex.length:200;
  ex.slice(0,cap).forEach(e=>{
    rows+=`<tr>
      <td class="text-dim" style="font-size:11px">${dayText(e.date)}</td>
      <td>${qlEsc(e.desc||'—')}${spTag(e)}</td>
      <td class="text-dim" style="font-size:11px">${qlEsc(e.cat)}</td>
      <td><span class="badge badge-${e.tag==='Need'?'need':e.tag==='Waste'?'waste':'inv'}">${e.tag}</span></td>
      <td class="text-mono">${fmt(e.amount)}</td>
      <td><button class="del-btn sp-btn" data-ed="1" aria-label="Split" onclick="splitOpen('${e.id}')">${ico('users')}</button><button class="del-btn" onclick="delExpense('${e.id}')">✕</button></td>
    </tr>`;
  });
  if(ex.length>cap)rows+=`<tr><td colspan="6" class="text-dim" style="text-align:center;padding:16px">Showing the newest ${cap}. Pick a month to see older ones.</td></tr>`;
  tb.innerHTML=rows;
  const rtot=ex.reduce((a,e)=>a+e.amount,0);
  if($('#exp-range-total'))$('#exp-range-total').textContent=fmt(rtot);
  if($('#exp-range-count'))$('#exp-range-count').textContent=ex.length+' item'+(ex.length===1?'':'s');
  renderFinanceSummary();
}
function delExpense(id){
  const exp=DB.expenses.find(e=>e.id===id);
  if(exp&&DB.settings.balance>0){DB.settings.balance=DB.settings.balance+exp.amount;}
  DB.expenses=DB.expenses.filter(e=>e.id!==id);saveDB();renderExpenses();toast('Expense removed','info');
}
function renderFinanceSummary(){
  const now_=new Date();const m=now_.getMonth();const y=now_.getFullYear();
  const mPfx_=y+'-'+String(m+1).padStart(2,'0');
  const me=DB.expenses.filter(e=>e.date&&e.date.startsWith(mPfx_));
  const total=me.reduce((a,e)=>a+e.amount,0);const waste=me.filter(e=>e.tag==='Waste').reduce((a,e)=>a+e.amount,0);
  const mi=DB.income.filter(i=>i.date&&i.date.startsWith(mPfx_)).reduce((a,i)=>a+i.amount,0);
  $('#fin-income').textContent=fmt(mi);$('#fin-spent').textContent=fmt(total);
  const wp=total?Math.round(waste/total*100):0;
  $('#fin-waste-pct2').textContent=wp+'%';$('#fin-waste-amt').textContent=fmt(waste)+' wasted';
  $('#fin-balance').textContent=fmt(DB.settings.balance||0);
  const budget=DB.settings.budget||0;
  $('#current-budget').textContent=fmt(budget);
  const dailyBudget=getDailyBudget();
  if($('#current-daily-budget'))$('#current-daily-budget').textContent=fmt(dailyBudget);
  if($('#daily-budget-input')&&DB.settings.dailyBudget>0&&!$('#daily-budget-input').value)$('#daily-budget-input').value=DB.settings.dailyBudget;
  // Budget progress bars
  const todaySpend=DB.expenses.filter(e=>e.date===today()).reduce((a,e)=>a+e.amount,0);
  const todayPct=dailyBudget?Math.round(todaySpend/dailyBudget*100):0;
  const monthPct=budget?Math.round(total/budget*100):0;
  const todayBar=$('#budget-today-bar');const monthBar=$('#budget-month-bar');
  if(todayBar){todayBar.style.width=Math.min(100,todayPct)+'%';todayBar.style.background=todayPct>100?'var(--red)':todayPct>80?'var(--amber)':'var(--green)';}
  if(monthBar){monthBar.style.width=Math.min(100,monthPct)+'%';monthBar.style.background=monthPct>100?'var(--red)':monthPct>80?'var(--amber)':'var(--green)';}
  const todayLabel=$('#budget-today-label');const monthLabel=$('#budget-month-label');
  if(todayLabel)todayLabel.textContent=fmt(todaySpend)+' / '+fmt(dailyBudget)+' daily';
  if(monthLabel)monthLabel.textContent=fmt(total)+' / '+fmt(budget);
  renderQuickHero();
  // Category breakdown (month-navigable)
  renderBreakdown();
  // Week chart
  const wc=$('#week-chart');wc.innerHTML='';
  const d7=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);d7.push(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'));}
  const mx=Math.max(...d7.map(d=>DB.expenses.filter(e=>e.date===d).reduce((a,e)=>a+e.amount,0)),1);
  const lim7=getDailyBudget();
  d7.forEach(d=>{
    const ds=DB.expenses.filter(e=>e.date===d).reduce((a,e)=>a+e.amount,0);
    wc.innerHTML+=`<div class="wb${lim7&&ds>lim7?' over':''}${d===today()?' now':''}"><em>${ds?fmt(ds):''}</em><b style="height:${ds?Math.max(4,Math.round(ds/mx*92)):3}px"></b><span>${new Date(d+'T12:00').toLocaleDateString('en-IN',{weekday:'short'})}</span></div>`;
  });
}
