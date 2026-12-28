// ═══════════════════════════════════════════════════════════════
// AUTOPILOT — things that happen by themselves
// ═══════════════════════════════════════════════════════════════
function runAutopilot(){
  if(!cloudLoaded)return;const t=today(),did=[];let ch=false;
  runBills();
  (DB.autoIncome||[]).forEach(b=>{if(b.off)return;let ym=nextYM(b.last),g=0;while(billDue(ym,b.day)<=t&&g++<24){const id='inc-'+b.id+'-'+ym;if(!DB.income.some(i=>i.id===id)){DB.income.push({id,date:billDue(ym,b.day),type:b.type,amount:b.amount,note:b.desc,auto:true,...(b.balance?{bal:1}:{})});if(b.balance)DB.settings.balance=(DB.settings.balance||0)+b.amount;did.push(b.desc+' received');}b.last=ym;ch=true;ym=nextYM(ym);}});
  (DB.autoTasks||[]).forEach(r=>{
    if(r.off)return;const d=new Date(),due=r.every==='day'||(r.every==='weekday'&&d.getDay()%6!==0)||(r.every==='week'&&d.getDay()===+r.dow)||(r.every==='month'&&d.getDate()===Math.min(+r.day||1,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));
    if(!due||r.last===t)return;r.last=t;ch=true;const id='auto-'+r.id+'-'+t;
    if(!DB.tasks.some(x=>x.id===id)&&!DB.tasks.some(x=>!x.done&&x.title===r.title)){DB.tasks.push({id,title:r.title,cat:r.cat,priority:r.priority,done:false,date:t,due:t});did.push('task: '+r.title);}
  });
  DB.debts.forEach(d=>{
    if(!d.autoPay||!d.dueDay||!d.emi||debtDone(d))return;let ym=nextYM(d.autoLast||ymAdd(ymNow(),-1)),g=0;
    while(billDue(ym,d.dueDay)<=t&&g++<24&&!debtDone(d)){
      if(!(d.emiLog||[]).some(e=>!e.inBase&&(e.date||'').startsWith(ym))){const a=Math.min(d.emi,debtLeft(d)),dt=billDue(ym,d.dueDay);d.emiLog.push({id:'ap-'+ym,amount:a,date:dt,kind:'EMI',checked:1,note:'automatic'});recalcDebt(d);addExpenses([{id:'debt-'+d.id+'-'+ym,desc:'Commitment payment',amount:a,cat:'EMI',tag:'Need',date:dt,auto:true}].filter(x=>!DB.expenses.some(e=>e.id===x.id)));did.push('a monthly payment');}
      d.autoLast=ym;ch=true;ym=nextYM(ym);
    }
  });
  if(ch){DB.autoHist=[...did.map(x=>({t:Date.now(),x})),...(DB.autoHist||[])].slice(0,40);saveDB();}
  if(did.length)toast('Autopilot: '+did.slice(0,3).join(', ')+(did.length>3?' and '+(did.length-3)+' more':''),'good');
  snapshotDaily();
}
// ── Everything coming up ───────────────────────────────────────
function upcoming(n=14){
  const t=today(),end=dayAt(t,n),o=[],add=(date,what,amt,kind,go)=>{if(date&&date>=t&&date<=end)o.push({date,what,amt,kind,go});},ym=ymNow();
  [ym,ymAdd(ym,1)].forEach(m=>{
    (DB.bills||[]).forEach(b=>{if(!b.off&&b.last<m)add(billDue(m,b.day),mask(b.desc),b.amount,'bill','autopilot');});
    (DB.autoIncome||[]).forEach(b=>{if(!b.off&&b.last<m)add(billDue(m,b.day),b.desc,b.amount,'in','autopilot');});
    DB.familySupport.forEach(f=>{if(f.day&&!(f.lastPaid||'').startsWith(m))add(billDue(m,f.day),'Support for '+f.name,f.amount,'bill','goals');});
  });
  DB.debts.forEach(d=>add(debtNextDue(d),privacy().mask?'A commitment is due':d.label,Math.min(d.emi||0,debtLeft(d)),'bill','invincibles'));
  DB.tasks.filter(x=>!x.done&&x.due).forEach(x=>add(x.due,mask(x.title),0,'task','tasks'));
  DB.students.filter(s=>!s.paid&&s.due).forEach(s=>add(s.due,'Fee from '+s.name,s.fee,'in','income'));
  DB.goals.filter(g=>g.saved<g.target).forEach(g=>add(g.date,g.name+' target date',g.target-g.saved,'goal','goals'));
  DB.skills.filter(s=>s.comp<s.total&&s.deadline).forEach(s=>add(s.deadline,'Finish '+s.name,0,'goal','skills'));
  Object.entries(DB.corpAttendance).forEach(([d,v])=>{if(['leave','holiday'].includes(attType(v)))add(d,(v.note||TYPE_NAME[attType(v)]),0,'off','corporate');});
  return o.sort((a,b)=>a.date.localeCompare(b.date));
}
const autoRow=(a,main,sub,amt,ed,tog)=>`<div class="bill-row ${a.off?'off':''}"><div class="bill-day">${main}</div><div style="flex:1;min-width:0"><b>${sub[0]}</b><div class="text-dim text-sm">${sub[1]}</div></div>${amt?`<b class="money">${fmt(amt)}</b>`:''}<button class="btn btn-outline btn-xs" onclick="${tog}">${a.off?'Resume':'Pause'}</button><button class="btn btn-outline btn-xs" onclick="${ed}">Edit</button></div>`;
function autoToggle(c,id){const a=DB[c].find(x=>x.id===id);a.off=!a.off;if(!a.off&&a.last&&c!=='autoTasks')a.last=billDue(ymNow(),a.day)<=today()?ymNow():ymAdd(ymNow(),-1);saveDB();renderAutopilot();renderBills();}
const startMonth=day=>billDue(ymNow(),day)<today()?ymNow():ymAdd(ymNow(),-1);
const clampDay=d=>Math.min(31,Math.max(1,Math.round(d)||1));
function autoEdit(c,id){
  DB[c]=DB[c]||[];const l=DB[c],a=l.find(x=>x.id===id);
  const F={
    bills:{t:'bill',v:{tag:'Need',cat:'',day:1},f:[{k:'desc',label:'Name',req:1,full:1},{k:'amount',label:'Amount (₹)',type:'number',req:1},{k:'day',label:'Day of month',type:'number',req:1},{k:'cat',label:'Category',type:'select',opts:[['','Choose for me'],...QL_CATS]},{k:'tag',label:'Tag',type:'select',opts:TAGS}]},
    autoIncome:{t:'income',v:{type:'salary',day:1,balance:true},f:[{k:'desc',label:'Name',req:1,full:1,ph:'Salary'},{k:'amount',label:'Amount (₹)',type:'number',req:1},{k:'day',label:'Day of month',type:'number',req:1},{k:'type',label:'Type',type:'select',opts:[...$('#inc-type').options].map(o=>[o.value,o.text])},{k:'balance',label:'Add it to my account balance',type:'check'}]},
    autoTasks:{t:'repeating task',v:{every:'week',dow:'1',day:1,cat:'personal',priority:'medium'},f:[{k:'title',label:'Task',req:1,full:1},{k:'every',label:'Repeats',type:'select',opts:[['day','Every day'],['weekday','Every weekday'],['week','Every week'],['month','Every month']]},{k:'dow',label:'Weekday (for weekly)',type:'select',opts:[['1','Monday'],['2','Tuesday'],['3','Wednesday'],['4','Thursday'],['5','Friday'],['6','Saturday'],['0','Sunday']]},{k:'day',label:'Day (for monthly)',type:'number'},{k:'cat',label:'Category',type:'select',opts:[...$('#task-cat').options].map(o=>[o.value,o.text])},{k:'priority',label:'Priority',type:'select',opts:[['high','High'],['medium','Medium'],['low','Low']]}]},
    rules:{t:'sorting rule',v:{cat:'Food',tag:'Need'},f:[{k:'has',label:'When the description contains',req:1,full:1,ph:'swiggy'},{k:'cat',label:'Use category',type:'select',opts:QL_CATS},{k:'tag',label:'Use tag',type:'select',opts:TAGS}]},
  }[c];
  openEditor({title:(a?'Edit ':'New ')+F.t,value:a||F.v,fields:F.f,del:a?()=>{DB[c]=l.filter(x=>x.id!==id);saveDB();renderAutopilot();renderBills();}:null,onSave:o=>{
    if('amount'in o&&!(o.amount>0)){toast('Enter an amount','bad');return false;}
    if('day'in o)o.day=clampDay(o.day);if(c==='bills'&&!o.cat)o.cat=qlGuess(o.desc).cat;
    if(a){if('day'in o&&o.day!==a.day&&c!=='autoTasks')o.last=startMonth(o.day)>a.last?startMonth(o.day):a.last;Object.assign(a,o);}
    else l.push({id:uid(),...o,...(c==='bills'||c==='autoIncome'?{last:startMonth(o.day)}:{})});
    if(c==='rules'){let n=0;DB.expenses.forEach(e=>{if((e.desc||'').toLowerCase().includes(o.has.toLowerCase())&&(e.cat!==o.cat||e.tag!==o.tag)){e.cat=o.cat;e.tag=o.tag;n++;}});if(n)toast(n+' past expense'+(n>1?'s':'')+' updated too','good');}
    saveDB();runAutopilot();renderAutopilot();renderBills();
  }});
}
function renderAutopilot(){
  if(!$('#ap-bills'))return;
  const sec=(id,l,row,empty)=>{$(id).innerHTML=l.length?l.map(row).join(''):`<p class="text-dim">${empty}</p>`;};
  const every={day:'Every day',weekday:'Weekdays',week:'Weekly',month:'Monthly'},dow=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  sec('#ap-bills',[...(DB.bills||[])].sort((a,b)=>a.day-b.day),b=>autoRow(b,b.day,[E(b.desc),E(b.cat)],b.amount,`autoEdit('bills','${b.id}')`,`autoToggle('bills','${b.id}')`),'Rent, recharge, subscriptions. Add once, logged every month.');
  sec('#ap-income',DB.autoIncome||[],b=>autoRow(b,b.day,[E(b.desc),E(b.type)],b.amount,`autoEdit('autoIncome','${b.id}')`,`autoToggle('autoIncome','${b.id}')`),'Add your salary and it arrives in the app on its own.');
  sec('#ap-tasks',DB.autoTasks||[],b=>autoRow(b,b.every==='week'?dow[b.dow]:b.every==='month'?b.day:'↻',[E(b.title),every[b.every]],0,`autoEdit('autoTasks','${b.id}')`,`autoToggle('autoTasks','${b.id}')`),'Tasks that come back: water the plants, submit the timesheet.');
  sec('#ap-rules',DB.rules||[],b=>`<div class="bill-row"><div style="flex:1">“${E(b.has)}” goes to <b>${E(b.cat)}</b>, ${E(b.tag)}</div><button class="btn btn-outline btn-xs" onclick="autoEdit('rules','${b.id}')">Edit</button></div>`,'Teach the app: anything with “swiggy” is Food and Waste.');
  sec('#ap-debts',DB.debts.filter(d=>!debtDone(d)),d=>`<div class="bill-row"><div class="bill-day">${d.dueDay||'?'}</div><div style="flex:1"><b>${E(d.label)}</b><div class="text-dim text-sm">${d.autoPay?'Logs itself':'By hand'}</div></div><b class="money">${fmt(d.emi||0)}</b><button class="btn btn-outline btn-xs" onclick="editDebt('${d.id}')">Edit</button></div>`,'No active Invincibles.');
  const m=total((DB.bills||[]).filter(b=>!b.off))+total(DB.debts.filter(d=>!debtDone(d)),d=>d.emi),inc=total((DB.autoIncome||[]).filter(b=>!b.off));
  $('#ap-sum').innerHTML=[['Fixed costs a month',fmt(m)],['Automatic income',fmt(inc)],['Left after fixed costs',inc?fmt(inc-m):'Add your income'],['Things running',(DB.bills||[]).concat(DB.autoIncome||[],DB.autoTasks||[],DB.rules||[]).filter(x=>!x.off).length+DB.debts.filter(d=>d.autoPay&&!debtDone(d)).length]].map(x=>`<div class="tile"><span>${x[0]}</span><b class="money">${x[1]}</b></div>`).join('');
  const up=upcoming(30);$('#ap-next').innerHTML=up.length?up.slice(0,14).map(upRow).join(''):'<p class="text-dim">Nothing due in the next 30 days.</p>';
  $('#ap-hist').innerHTML=(DB.autoHist||[]).length?DB.autoHist.slice(0,10).map(h=>`<div class="bill-row"><div style="flex:1">${E(mask(h.x))}</div><span class="text-dim text-sm">${lfTimeAgo(h.t)}</span></div>`).join(''):'<p class="text-dim">What Autopilot does shows up here.</p>';
}
const upRow=u=>`<button class="up-row k-${u.kind}" onclick="navigate('${u.go}')"><span>${u.date===today()?'Today':u.date===dayAt(today(),1)?'Tomorrow':qlDay(u.date).replace(/^(\w+), /,'$1 ')}</span><b>${E(u.what)}</b>${u.amt?`<em class="money">${u.kind==='in'?'+':''}${fmt(u.amt)}</em>`:''}</button>`;

// ── Daily snapshots on this device ─────────────────────────────
function snapshots(){try{return JSON.parse(localStorage.getItem('lifeos_snaps'))||[];}catch(e){return[];}}
function snapshotDaily(force){
  const s=snapshots();if(!force&&s[0]&&s[0].d===today())return;
  const l=[{d:today(),t:Date.now(),data:JSON.stringify(DB)},...s.filter(x=>force||x.d!==today())].slice(0,4);
  while(l.length){try{localStorage.setItem('lifeos_snaps',JSON.stringify(l));return true;}catch(e){l.pop();}}
  return false;
}
