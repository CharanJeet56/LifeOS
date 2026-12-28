// ═══════════════════════════════════════════════════════════════
// MONTHLY PLANNER  (multi-month, checkbox-based, no auto-apply)
// ═══════════════════════════════════════════════════════════════
function getNextMonthKey(){
  const d=new Date();d.setMonth(d.getMonth()+1);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
}
function planLabel(ym){
  const [y,m]=ym.split('-').map(Number);
  return new Date(y,m-1).toLocaleDateString('en-IN',{month:'long',year:'numeric'});
}

// Currently viewed plan month (default = next month)
let planYM=getNextMonthKey();

// Migrate legacy single nextMonthPlan into DB.plans (one-time)
function ensurePlans(){
  if(!DB.plans)DB.plans={};
  const lp=DB.nextMonthPlan;
  if(lp&&((lp.expenses&&lp.expenses.length)||(lp.income&&lp.income.length))){
    const mk=lp.month||getNextMonthKey();
    if(!DB.plans[mk])DB.plans[mk]={expenses:[],income:[]};
    (lp.expenses||[]).forEach(e=>DB.plans[mk].expenses.push({...e,done:!!e.done}));
    (lp.income||[]).forEach(i=>DB.plans[mk].income.push({...i,done:!!i.done}));
    DB.nextMonthPlan={month:'',expenses:[],income:[]};
    saveDB();
  }
}
function getPlan(ym){
  if(!DB.plans[ym])DB.plans[ym]={expenses:[],income:[]};
  return DB.plans[ym];
}

function planPrevMonth(){
  const [y,m]=planYM.split('-').map(Number);
  const d=new Date(y,m-2,1);
  planYM=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
  renderNextPlan();
}
function planNextMonth(){
  const [y,m]=planYM.split('-').map(Number);
  const d=new Date(y,m,1);
  planYM=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
  renderNextPlan();
}

function renderNextPlan(){
  ensurePlans();
  const p=getPlan(planYM);
  const isPast=planYM<(new Date().getFullYear()+'-'+String(new Date().getMonth()+1).padStart(2,'0'));
  if($('#plan-month-header'))$('#plan-month-header').textContent='Plan for '+planLabel(planYM);

  // ── Past-plans quick jump ──────────────────────────────────
  const pl=$('#plan-history');
  if(pl){
    const keys=Object.keys(DB.plans).filter(k=>(DB.plans[k].expenses.length||DB.plans[k].income.length)).sort().reverse();
    if(!keys.length){pl.innerHTML='<span class="text-dim text-xs">No saved plans yet.</span>';}
    else{
      pl.innerHTML=keys.map(k=>`<button class="btn btn-sm ${k===planYM?'btn-amber':'btn-outline'}" onclick="planJump('${k}')" style="font-size:10px">${planLabel(k)}</button>`).join('');
    }
  }

  // ── Expenses list (with checkboxes) ────────────────────────
  const el=$('#plan-exp-list');
  if(el){
    if(!p.expenses.length){el.innerHTML='<div class="text-dim text-xs">No planned expenses yet.</div>';}
    else{
      el.innerHTML='<table class="tbl"><thead><tr><th>✓</th><th>Description</th><th>Type</th><th>Amount</th><th></th></tr></thead><tbody>'+
        p.expenses.map(e=>`<tr style="${e.done?'opacity:.55':''}">
          <td><div class="habit-check ${e.done?'done':''}" style="cursor:pointer" onclick="togglePlanItem('exp','${e.id}')">${e.done?'✓':''}</div></td>
          <td style="${e.done?'text-decoration:line-through':''}">${E(e.desc)}<div class="text-dim" style="font-size:9px">${E(e.cat||'')}</div></td>
          <td><span class="badge" style="background:var(--bg3);color:var(--text2);font-size:9px">${E(e.type)}</span></td>
          <td class="text-amber font-mono">${fmt(e.amount)}</td>
          <td><button class="del-btn" onclick="delPlanItem('exp','${e.id}')">✕</button></td>
        </tr>`).join('')+'</tbody></table>';
    }
  }

  // ── Income list (with checkboxes) ──────────────────────────
  const il=$('#plan-inc-list');
  if(il){
    if(!p.income.length){il.innerHTML='<div class="text-dim text-xs">No planned income yet.</div>';}
    else{
      il.innerHTML='<table class="tbl"><thead><tr><th>✓</th><th>Source</th><th>Type</th><th>Amount</th><th></th></tr></thead><tbody>'+
        p.income.map(i=>`<tr style="${i.done?'opacity:.55':''}">
          <td><div class="habit-check ${i.done?'done':''}" style="cursor:pointer" onclick="togglePlanItem('inc','${i.id}')">${i.done?'✓':''}</div></td>
          <td style="${i.done?'text-decoration:line-through':''}">${i.source}</td>
          <td><span class="badge" style="background:var(--bg3);color:var(--text2);font-size:9px">${E(i.type)}</span></td>
          <td class="text-green font-mono">${fmt(i.amount)}</td>
          <td><button class="del-btn" onclick="delPlanItem('inc','${i.id}')">✕</button></td>
        </tr>`).join('')+'</tbody></table>';
    }
  }

  // ── Extended projection summary ────────────────────────────
  const totalInc=p.income.reduce((a,i)=>a+i.amount,0);
  const totalExp=p.expenses.reduce((a,e)=>a+e.amount,0);
  const savings=totalInc-totalExp;
  const pct=totalInc>0?Math.round(savings/totalInc*100):0;
  const securedInc=p.income.filter(i=>i.done).reduce((a,i)=>a+i.amount,0);
  const paidExp=p.expenses.filter(e=>e.done).reduce((a,e)=>a+e.amount,0);
  const remainingExp=totalExp-paidExp;
  const emiTotal=p.expenses.filter(e=>e.type==='EMI').reduce((a,e)=>a+e.amount,0);
  const fixedTotal=p.expenses.filter(e=>e.type==='Fixed').reduce((a,e)=>a+e.amount,0);
  const varTotal=p.expenses.filter(e=>e.type==='Variable').reduce((a,e)=>a+e.amount,0);
  const expDone=p.expenses.filter(e=>e.done).length;
  const incDone=p.income.filter(i=>i.done).length;
  const doneTotal=p.expenses.length+p.income.length;
  const checkedTotal=expDone+incDone;
  const progPct=doneTotal?Math.round(checkedTotal/doneTotal*100):0;

  const set=(id,val)=>{const e=$('#'+id);if(e)e.textContent=val;};
  set('plan-total-inc',fmt(totalInc));
  set('plan-total-exp',fmt(totalExp));
  set('plan-savings',fmt(savings));
  set('plan-savings-pct',pct+'%');
  set('plan-secured-inc',fmt(securedInc));
  set('plan-paid-exp',fmt(paidExp));
  set('plan-remaining-exp',fmt(remainingExp));
  set('plan-emi-total',fmt(emiTotal));
  set('plan-fixed-total',fmt(fixedTotal));
  set('plan-var-total',fmt(varTotal));
  set('plan-progress-txt',checkedTotal+'/'+doneTotal+' items done ('+progPct+'%)');
  const pb=$('#plan-progress-bar');if(pb){pb.style.width=progPct+'%';}
  const sv=$('#plan-savings');if(sv)sv.style.color=savings>=0?'var(--green)':'var(--red)';
}

function planJump(ym){planYM=ym;renderNextPlan();}

function togglePlanItem(kind,id){
  const p=getPlan(planYM);
  const arr=kind==='exp'?p.expenses:p.income;
  const item=arr.find(x=>x.id===id);
  if(item){item.done=!item.done;saveDB();renderNextPlan();}
}

function addPlanExpense(){
  const desc=$('#plan-exp-desc')?.value.trim();
  const amount=parseFloat($('#plan-exp-amount')?.value);
  const type=$('#plan-exp-type')?.value;
  const cat=$('#plan-exp-cat')?.value;
  if(!desc||!amount){toast('Enter description and amount','bad');return;}
  getPlan(planYM).expenses.push({id:uid(),desc,amount,type,cat,done:false});
  $('#plan-exp-desc').value='';$('#plan-exp-amount').value='';
  saveDB();renderNextPlan();toast('Planned expense added','good');
}

function addPlanIncome(){
  const source=$('#plan-inc-source')?.value.trim();
  const amount=parseFloat($('#plan-inc-amount')?.value);
  const type=$('#plan-inc-type')?.value;
  if(!source||!amount){toast('Enter source and amount','bad');return;}
  getPlan(planYM).income.push({id:uid(),source,amount,type,done:false});
  $('#plan-inc-source').value='';$('#plan-inc-amount').value='';
  saveDB();renderNextPlan();toast('Planned income added','good');
}

function delPlanItem(kind,id){
  const p=getPlan(planYM);
  if(kind==='exp')p.expenses=p.expenses.filter(e=>e.id!==id);
  else p.income=p.income.filter(i=>i.id!==id);
  saveDB();renderNextPlan();
}

function planFill(){
  const p=getPlan(planYM),has=(l,k,v)=>l.some(x=>x[k]===v);let n=0;
  (DB.bills||[]).filter(b=>!b.off).forEach(b=>{if(!has(p.expenses,'desc',b.desc)){p.expenses.push({id:uid(),desc:b.desc,amount:b.amount,type:'Fixed',cat:b.cat,done:false});n++;}});
  DB.debts.filter(d=>!debtDone(d)&&d.emi).forEach(d=>{if(!has(p.expenses,'desc',d.label)){p.expenses.push({id:uid(),desc:d.label,amount:Math.min(d.emi,debtLeft(d)),type:'EMI',cat:'EMI',done:false});n++;}});
  DB.familySupport.forEach(f=>{const k='Support for '+f.name;if(f.amount&&!has(p.expenses,'desc',k)){p.expenses.push({id:uid(),desc:k,amount:f.amount,type:'Fixed',cat:'Home Expense',done:false});n++;}});
  (DB.autoIncome||[]).filter(b=>!b.off).forEach(b=>{if(!has(p.income,'source',b.desc)){p.income.push({id:uid(),source:b.desc,amount:b.amount,type:b.type,done:false});n++;}});
  saveDB();renderNextPlan();renderIntel('nextplan');toast(n?n+' item'+(n>1?'s':'')+' added to the plan':'Everything is already in the plan',n?'good':'info');
}
function planCopy(){
  const q=(DB.plans||{})[ymAdd(planYM,-1)];if(!q||!(q.expenses.length+q.income.length)){toast('The month before has no plan','bad');return;}
  const p=getPlan(planYM);let n=0;[['expenses','desc'],['income','source']].forEach(([k,f])=>q[k].forEach(e=>{if(!p[k].some(x=>x[f]===e[f])){p[k].push({...e,id:uid(),done:false});n++;}}));
  saveDB();renderNextPlan();renderIntel('nextplan');toast(n+' item'+(n===1?'':'s')+' copied','good');
}
