// ═══════════════════════════════════════════════════════════════
// WORK — shift clock, daily routine, update writer, patterns, hours, attendance
// This file is public. Keep client names and ticket details out of it.
// ═══════════════════════════════════════════════════════════════
const WORK_STATUS=[['completed','Done'],['in-progress','In progress'],['pending','Pending'],['not-completed','Not done']];
const ROUTINE_DEFAULT=[
  {id:'r1',name:'Log validation',kind:'check',days:'12345',tip:'Check the last 24 hours. On Monday, cover the last three days.'},
  {id:'r2',name:'APIs restarted for alerts',kind:'count',target:0,days:'12345',tip:'Count each restart.'},
  {id:'r3',name:'Incidents resolved',kind:'count',target:10,days:'12345',tip:'Count what you closed today.'},
  {id:'r4',name:'Error queues checked',kind:'count',target:0,days:'12345',tip:'Accept a queue only when its failures are connectivity.'},
  {id:'r5',name:'Messages reprocessed',kind:'count',target:0,days:'12345',tip:''},
  {id:'r6',name:'Queue team request sent',kind:'check',days:'12345',tip:'Drop anything that already recovered.'},
  {id:'r7',name:'Daily report shared with the team',kind:'check',days:'12345',tip:''},
];
const ISSUE_KINDS=['Connectivity','Data','Both','Access','Other'],ISSUE_FIX=['Restarted','Reprocessed','Closed, input data','Escalated','Watching'];
let calYear=new Date().getFullYear();let calMonth=new Date().getMonth();
let tlYear=new Date().getFullYear();let tlMonth=new Date().getMonth();
let logYear=new Date().getFullYear();let logMonth=new Date().getMonth();
function tlPrevMonth(){tlMonth--;if(tlMonth<0){tlMonth=11;tlYear--;}renderCorpTimeline();}
function tlNextMonth(){const n=new Date();if(tlYear>n.getFullYear()||(tlYear===n.getFullYear()&&tlMonth>=n.getMonth()))return;tlMonth++;if(tlMonth>11){tlMonth=0;tlYear++;}renderCorpTimeline();}
function logPrevMonth(){logMonth--;if(logMonth<0){logMonth=11;logYear--;}renderCorpLogs();}
function logNextMonth(){const n=new Date();if(logYear>n.getFullYear()||(logYear===n.getFullYear()&&logMonth>=n.getMonth()))return;logMonth++;if(logMonth>11){logMonth=0;logYear++;}renderCorpLogs();}
function delCorpLog(id){DB.corpLogs=DB.corpLogs.filter(l=>l.id!==id);saveDB();renderCorpLogs();}
function calPrevMonth(){calMonth--;if(calMonth<0){calMonth=11;calYear--;}renderCorpCalendar();}
function calNextMonth(){calMonth++;if(calMonth>11){calMonth=0;calYear++;}renderCorpCalendar();}
function cycleLogStatus(id){
  const l=DB.corpLogs.find(x=>x.id===id);if(!l)return;
  const cycle=['pending','in-progress','completed','not-completed'];
  const idx=cycle.indexOf(l.status||'pending');
  l.status=cycle[(idx+1)%cycle.length];
  saveDB();renderCorpLogs();
  toast(WORK_STATUS.find(s=>s[0]===l.status)[1],'good');
}
function workCfg(){
  const w=DB.work||(DB.work={});
  w.routine=w.routine||JSON.parse(JSON.stringify(ROUTINE_DEFAULT));w.days=w.days||{};w.issues=w.issues||[];
  w.set=Object.assign({dailyMins:540,officePerWeek:3,leaveQuota:24},w.set||{});return w;
}
const workDay=ds=>{const w=workCfg();return w.days[ds]||(w.days[ds]={v:{},block:''});};
const routineFor=ds=>workCfg().routine.filter(r=>(r.days||'12345').includes(String(new Date(ds+'T12:00').getDay())));
const routineDone=(r,v)=>r.kind==='check'?!!v:r.target?v>=r.target:v>0;
let wkDate='';

// ── Shift clock ────────────────────────────────────────────────
let shiftTick=null;
function shiftStart(type){DB.shift={date:today(),type,start:Date.now(),rest:0,restAt:0};saveDB();renderShift();toast(type==='wfo'?'Office day started':'Home day started','good');}
function shiftBreak(){const s=DB.shift;if(!s)return;if(s.restAt){s.rest+=Date.now()-s.restAt;s.restAt=0;}else s.restAt=Date.now();saveDB();renderShift();}
const shiftMins=s=>Math.max(0,(Date.now()-s.start-s.rest-(s.restAt?Date.now()-s.restAt:0))/6e4);
const clock=t=>new Date(t).toTimeString().slice(0,5);
function shiftEnd(){
  const s=DB.shift;if(!s)return;if(s.restAt){s.rest+=Date.now()-s.restAt;s.restAt=0;}
  const m=Math.round(shiftMins(s)),old=DB.corpAttendance[s.date];
  DB.corpAttendance[s.date]={...(typeof old==='object'?old:{}),type:s.type,mins:Math.min(1080,attMins(old&&attType(old)===s.type?old:null)+m),in:(old&&old.in)||clock(s.start),out:clock(Date.now()),rest:Math.round(s.rest/6e4)};
  DB.shift=null;saveDB();renderWork();renderDashboard();toast('Day finished: '+hm(m),'good');
}
function shiftFix(){const s=DB.shift;openEditor({title:'Correct the start time',value:{t:clock(s.start),type:s.type},fields:[{k:'t',label:'Started at',type:'time',req:1},{k:'type',label:'Where',type:'select',opts:[['wfo','Office'],['wfh','Home']]}],onSave:o=>{const d=new Date(s.date+'T'+o.t);if(d>new Date()){toast('That time is still ahead','bad');return false;}s.start=+d;s.type=o.type;saveDB();renderShift();}});}
function shiftLate(){
  const s=DB.shift,st=toMin(clock(s.start)),tg=workCfg().set.dailyMins;
  openEditor({title:'When did you leave?',value:{t:clock(s.start+tg*6e4)},fields:[{k:'t',label:'Left at',type:'time',req:1,full:1}],ok:'Finish that day',onSave:o=>{
    const m=(toMin(o.t)-st+1440)%1440;if(m>1080||!m){toast('That is not a possible work day','bad');return false;}
    const old=DB.corpAttendance[s.date];DB.corpAttendance[s.date]={...(isMap(old)?old:{}),type:s.type,mins:Math.max(0,Math.min(1080,m-Math.round(s.rest/6e4))),in:clock(s.start),out:o.t,rest:Math.round(s.rest/6e4)};
    DB.shift=null;saveDB();renderWork();renderDashboard();toast(qlDay(s.date)+' is saved','good');
  }});
}
function renderShift(){
  const el=$('#shift');if(!el)return;clearInterval(shiftTick);const s=DB.shift,a=DB.corpAttendance[today()],tg=workCfg().set.dailyMins;
  const draw=()=>{
    const m=shiftMins(DB.shift),p=Math.min(1,m/tg),left=tg-m;
    $('#shift-time').textContent=Math.floor(m/60)+':'+String(Math.floor(m%60)).padStart(2,'0');$('#shift-arc').style.strokeDashoffset=314*(1-p);
    $('#shift-sub').textContent=DB.shift.restAt?'On a break':left>0?'Free at '+clock12(Date.now()+left*6e4):hm(-left)+' past your '+hm(tg);
  };
  if(s&&s.date<today()&&shiftMins(s)>720){  // forgot to finish yesterday
    el.innerHTML=`<div class="shift-dial"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50"/></svg><b>?</b></div><div><h3>You did not finish ${qlDay(s.date).replace(/^\w/,c=>c.toLowerCase())}</h3><p>You started at ${clock12(s.start)}. When did you leave?</p><div class="flex gap8 flex-wrap"><button class="btn btn-amber btn-sm" onclick="shiftLate()">Set the time</button><button class="btn btn-outline btn-sm" onclick="DB.shift=null;saveDB();renderShift()">Discard</button></div></div>`;return;
  }
  el.innerHTML=s?`<div class="shift-dial"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50"/><circle id="shift-arc" cx="60" cy="60" r="50"/></svg><b id="shift-time"></b></div><div><h3>${s.type==='wfo'?'Office day':'Home day'} since ${clock12(s.start)}</h3><p id="shift-sub"></p><div class="flex gap8 flex-wrap"><button class="btn btn-amber btn-sm" onclick="shiftEnd()">Finish day</button><button class="btn btn-outline btn-sm" onclick="shiftBreak()">${s.restAt?'Back to work':'Take a break'}</button><button class="btn btn-outline btn-sm" onclick="shiftFix()">Fix time</button></div></div>`
    :`<div class="shift-dial"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50"/><circle id="shift-arc" cx="60" cy="60" r="50" style="stroke-dashoffset:${314*(1-Math.min(1,attMins(a)/tg))}"/></svg><b>${a?hm(attMins(a)):'Ready'}</b></div><div><h3>${a?'Today is marked '+attType(a).toUpperCase():'Start your day'}</h3><p>${a?(a.in?time12(a.in)+' to '+(time12(a.out)||'now'):'Start again to add more time.'):'One tap marks attendance and counts your hours.'}</p><div class="flex gap8 flex-wrap"><button class="btn btn-amber btn-sm" onclick="shiftStart('wfo')">Office</button><button class="btn btn-outline btn-sm" onclick="shiftStart('wfh')">Home</button></div></div>`;
  if(s){draw();shiftTick=setInterval(()=>{if(!DB.shift||!$('#shift-time')){clearInterval(shiftTick);return;}draw();},15000);}
}

// ── Daily routine ──────────────────────────────────────────────
function wkSet(id,v){const d=workDay(wkDate);d.v[id]=v;saveDB();renderRoutine();}
function wkStep(id,n){const d=workDay(wkDate);wkSet(id,Math.max(0,(+d.v[id]||0)+n));}
function wkMove(n){const d=dayAt(wkDate,n);if(d>today())return;wkDate=d;renderRoutine();}
function renderRoutine(){
  const el=$('#routine');if(!el)return;wkDate=wkDate||today();const l=routineFor(wkDate),d=workDay(wkDate),done=l.filter(r=>routineDone(r,d.v[r.id])).length;
  $('#routine-day').textContent=qlDay(wkDate);$('#routine-pct').textContent=l.length?done+' of '+l.length:'Day off';
  const mon=new Date(wkDate+'T12:00').getDay()===1;
  el.innerHTML=(mon?'<p class="note">It’s Monday, so validation covers the last three days.</p>':'')+(l.length?l.map(r=>{const v=d.v[r.id],ok=routineDone(r,v);
    return`<div class="rt-row ${ok?'ok':''}"><div><b>${E(r.name)}</b>${r.tip?`<small>${E(r.tip)}</small>`:''}</div>${r.kind==='check'?`<button class="habit-check ${v?'done':''}" aria-label="${E(r.name)}" aria-pressed="${!!v}" onclick="wkSet('${r.id}',${v?0:1})">${v?ico('check'):''}</button>`:`<div class="step"><button aria-label="Less" onclick="wkStep('${r.id}',-1)">−</button><input type="number" inputmode="numeric" aria-label="${E(r.name)}" value="${+v||0}" onchange="wkSet('${r.id}',Math.max(0,+this.value||0))"/><button aria-label="More" onclick="wkStep('${r.id}',1)">+</button></div>`}</div>`;}).join(''):'<p class="text-dim">Nothing planned for this day. Edit the routine to add weekend work.</p>');
  $('#wk-did').value=d.did||'';
}
function wkDid(v){workDay(wkDate).did=v.trim();saveDB();writeUpdate(updRange);}
function editRoutine(){
  const l=workCfg().routine;
  openModal('Edit your routine',l.map((r,i)=>`<div class="bill-row"><div style="flex:1"><b>${E(r.name)}</b><div class="text-dim text-sm">${r.kind==='check'?'Tick off':'Count'+(r.target?', aim for '+r.target:'')}</div></div><button class="btn btn-outline btn-xs" ${i?'':'disabled'} aria-label="Move up" onclick="routineUp(${i})">↑</button><button class="btn btn-outline btn-xs" onclick="editRoutineItem('${r.id}')">Edit</button></div>`).join('')+`<button class="btn btn-amber mt16" onclick="editRoutineItem()">Add an item</button>`);
}
function routineUp(i){const l=workCfg().routine;[l[i-1],l[i]]=[l[i],l[i-1]];saveDB();editRoutine();renderRoutine();}
function editRoutineItem(id){
  const l=workCfg().routine,r=l.find(x=>x.id===id)||{kind:'check',days:'12345'};
  openEditor({title:id?'Edit item':'New item',value:r,del:id?()=>{workCfg().routine=l.filter(x=>x.id!==id);saveDB();renderRoutine();editRoutine();}:null,fields:[{k:'name',label:'Name',req:1,full:1},{k:'kind',label:'Type',type:'select',opts:[['check','Tick off'],['count','Count']]},{k:'target',label:'Daily aim',type:'number'},{k:'days',label:'Days',type:'select',opts:[['12345','Weekdays'],['0123456','Every day'],['1','Mondays'],['5','Fridays'],['06','Weekends']]},{k:'tip',label:'Reminder',full:1}],
    onSave:o=>{if(id)Object.assign(r,o);else l.push({id:uid(),...o});saveDB();renderRoutine();}});
}

// ── Update writer ──────────────────────────────────────────────
let updRange='day';
function updateText(range=updRange){
  const end=wkDate||today(),n=range==='day'?1:range==='week'?7:30,from=dayAt(end,-(n-1)),w=workCfg(),days=Array.from({length:n},(_,i)=>dayAt(from,i)),o=[];
  o.push(range==='day'?'Update for '+new Date(end+'T12:00').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'}):(range==='week'?'Weekly':'Monthly')+' summary, '+qlDay(from)+' to '+qlDay(end),'');
  const did=days.filter(d=>w.days[d]&&w.days[d].did);if(did.length)o.push(...did.map(d=>(range==='day'?'':qlDay(d)+': ')+w.days[d].did),'');
  w.routine.forEach(r=>{
    const vals=days.map(d=>w.days[d]&&w.days[d].v[r.id]).filter(v=>v);if(!vals.length)return;
    o.push('• '+r.name+': '+(r.kind==='check'?(range==='day'?'done':vals.length+' day'+(vals.length>1?'s':'')):total(vals,x=>x)));
  });
  const logs=DB.corpLogs.filter(l=>l.date>=from&&l.date<=end);
  if(logs.length){o.push('');logs.forEach(l=>o.push('• '+l.text+(l.status==='completed'?'':' ('+(WORK_STATUS.find(s=>s[0]===l.status)||['','Pending'])[1].toLowerCase()+')')));}
  const iss=w.issues.filter(i=>i.date>=from&&i.date<=end);
  if(iss.length){const c={};iss.forEach(i=>c[i.kind]=(c[i.kind]||0)+1);o.push('','Issues seen: '+Object.entries(c).map(([k,v])=>v+' '+k.toLowerCase()).join(', '));}
  const bl=days.map(d=>w.days[d]&&w.days[d].block).filter(Boolean);if(bl.length)o.push('','Blockers: '+[...new Set(bl)].join('; '));
  return o.length>2?o.join('\n'):'Nothing recorded yet. Tick your routine or add a log, then write the update.';
}
function writeUpdate(range){updRange=range;$$('#upd-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.r===range));const t=$('#upd-text');if(t){t.value=updateText(range);t.style.height='auto';t.style.height=Math.min(420,t.scrollHeight+4)+'px';}}
async function polishUpdate(btn){
  const t=$('#upd-text');btn.disabled=true;btn.textContent='Writing…';
  try{t.value=await qlAsk('Rewrite this work update so a manager can read it in 20 seconds. Keep every number and fact exactly. Do not add anything new. Plain text, short bullet lines, professional, no emoji, no greeting.\n\n'+t.value,{});}
  catch(e){toast('Mommo could not rewrite it: '+e.message,'bad');}
  btn.disabled=false;btn.textContent='Polish with Mommo';t.style.height='auto';t.style.height=t.scrollHeight+4+'px';
}

// ── Work log ───────────────────────────────────────────────────
let logQ='';
function corpAddLog(){
  const t=$('#corp-log-text').value.trim();if(!t){toast('Write what you did','bad');return;}
  DB.corpLogs.push({id:uid(),date:wkDate||today(),text:t,by:$('#corp-by').value.trim()||'Me',priority:'medium',status:$('#corp-status').value,win:$('#corp-win').checked});
  saveDB();$('#corp-log-text').value='';$('#corp-win').checked=false;renderCorpLogs();writeUpdate(updRange);toast('Logged','good');
}
function toggleOthersField(){}
function renderCorpStats(){}
function renderCorpLogs(){
  const el=$('#corp-logs');if(!el)return;
  $('#corp-log-label').textContent=new Date(logYear,logMonth).toLocaleDateString('en-IN',{month:'long',year:'numeric'});
  const pf=logYear+'-'+String(logMonth+1).padStart(2,'0'),st=$('#corp-filter-status').value,q=logQ.toLowerCase();
  const l=DB.corpLogs.filter(x=>(q?(x.text+' '+x.by).toLowerCase().includes(q):(x.date||'').startsWith(pf))&&(!st||(st==='win'?x.win:x.status===st))).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  let day='';
  el.innerHTML=l.length?l.map(x=>{const h=x.date!==day?`<h4>${qlDay(day=x.date)}</h4>`:'';return h+`<div class="wl st-${x.status}"><button class="wl-st" onclick="cycleLogStatus('${x.id}')" title="Change status">${(WORK_STATUS.find(s=>s[0]===x.status)||['','Pending'])[1]}</button><div>${E(x.text)}<small>${x.by&&x.by!=='Me'?'For '+E(x.by):''}${x.win?(x.by&&x.by!=='Me'?', ':'')+'appraisal win':''}</small></div><span class="ed-cell"><button class="del-btn" aria-label="Appraisal win" data-ed="1" onclick="toggleWin('${x.id}')">${ico('award',x.win?'gold':'')}</button><button class="del-btn" onclick="delCorpLog('${x.id}')">✕</button></span></div>`;}).join(''):'<p class="text-dim">Nothing here yet.</p>';
}
function toggleWin(id){const l=DB.corpLogs.find(x=>x.id===id);l.win=!l.win;saveDB();renderCorpLogs();toast(l.win?'Added to your wins':'Removed from your wins','good');}
function winsText(){const w=DB.corpLogs.filter(l=>l.win).sort((a,b)=>a.date.localeCompare(b.date)),r=workCfg(),c=r.routine.filter(x=>x.kind==='count').map(x=>[x.name,total(Object.values(r.days),d=>d.v[x.id])]).filter(x=>x[1]);return'My contributions\n\n'+(w.length?w.map(l=>'• '+l.text+' ('+ymName(l.date.slice(0,7),{month:'short',year:'numeric'})+')').join('\n'):'Mark logs as wins to list them here.')+(c.length?'\n\nTotals recorded\n'+c.map(x=>'• '+x[0]+': '+x[1].toLocaleString('en-IN')).join('\n'):'');}
function openWins(){openModal('Your wins',`<textarea id="wins-text" rows="14">${E(winsText())}</textarea><div class="flex gap8 mt16 flex-wrap"><button class="btn btn-amber" onclick="copyText($('#wins-text').value)">Copy</button><button class="btn btn-outline" onclick="winsResume(this)">Turn into resume lines</button></div>`);}
async function winsResume(b){b.disabled=true;b.textContent='Writing…';try{$('#wins-text').value=await qlAsk('Turn these work notes into 4 to 6 resume bullet points. Use only facts and numbers given. Start each with a strong verb. No client names. Plain text.\n\n'+winsText(),{});}catch(e){toast(e.message,'bad');}b.disabled=false;b.textContent='Turn into resume lines';}

// ── Issue patterns ─────────────────────────────────────────────
function editIssue(id){
  const l=workCfg().issues,x=l.find(i=>i.id===id)||{date:wkDate||today(),kind:'Connectivity',fix:'Restarted'};
  openEditor({title:id?'Edit issue':'Log an issue',value:x,del:id?()=>{workCfg().issues=l.filter(i=>i.id!==id);saveDB();renderIssues();}:null,fields:[{k:'area',label:'Area (use a nickname)',req:1,full:1,hint:'Leave out client names, API names and ticket numbers.'},{k:'kind',label:'Cause',type:'select',opts:ISSUE_KINDS},{k:'fix',label:'What you did',type:'select',opts:ISSUE_FIX},{k:'date',label:'Date',type:'date'},{k:'note',label:'Note',full:1}],
    onSave:o=>{if(id)Object.assign(x,o);else l.push({id:uid(),...o});saveDB();renderIssues();writeUpdate(updRange);const n=l.filter(i=>i.area.toLowerCase()===o.area.toLowerCase()&&i.date>=ymdLocal(daysAgo(14))).length;toast(n>=3?o.area+' failed '+n+' times in 14 days. Raise it as one problem.':'Issue logged',n>=3?'bad':'good');}});
}
function renderIssues(){
  const el=$('#issues');if(!el)return;const l=workCfg().issues,rec=l.filter(i=>i.date>=ymdLocal(daysAgo(30))),by={};
  rec.forEach(i=>{const k=i.area.toLowerCase();(by[k]=by[k]||{n:0,name:i.area,last:'',kinds:{}}).n++;by[k].kinds[i.kind]=(by[k].kinds[i.kind]||0)+1;if(i.date>by[k].last)by[k].last=i.date;});
  const top=Object.values(by).sort((a,b)=>b.n-a.n),mx=Math.max(1,...top.map(t=>t.n));
  el.innerHTML=(top.length?top.slice(0,6).map(t=>`<div class="plan-row"><span>${E(t.name)}</span><div><i style="width:${t.n/mx*100}%;background:${t.n>=3?'var(--red)':'var(--amber)'}"></i></div><em>${t.n}×${t.n>=3?' repeat':''}</em></div>`).join(''):'<p class="text-dim">Log issues with a nickname for the area. After three in a month, the repeat offender shows up here.</p>')
    +(rec.length?`<details class="plain"><summary>Last ${Math.min(12,rec.length)} issues</summary>${[...rec].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,12).map(i=>`<div class="bill-row"><div style="flex:1"><b>${E(i.area)}</b><div class="text-dim text-sm">${qlDay(i.date)}, ${i.kind}, ${i.fix}</div></div><button class="btn btn-outline btn-xs" onclick="editIssue('${i.id}')">Edit</button></div>`).join('')}</details>`:'');
}

// ── Office hours timeline ──────────────────────────────────────
let tlMode='hours';
const TYPE_COL={wfo:'var(--amber)',wfh:'var(--blue)',leave:'var(--text3)',holiday:'var(--purple)'},TYPE_NAME={wfo:'Office',wfh:'Home',leave:'Leave',holiday:'Holiday'};
function tlSetMode(m){tlMode=m;renderCorpTimeline();}
function monthStats(pf){
  const e=Object.entries(DB.corpAttendance).filter(([d])=>d.startsWith(pf)),n=t=>e.filter(([,v])=>attType(v)===t).length,of=e.filter(([,v])=>attType(v)==='wfo'),mins=total(of,x=>attMins(x[1])),timed=of.filter(x=>attMins(x[1])>0).length;
  return{e,wfo:n('wfo'),wfh:n('wfh'),leave:n('leave'),holiday:n('holiday'),mins,avg:timed?mins/timed:0,all:total(e,x=>attMins(x[1]))};
}
let tlSel='';
function tlDays(){const pf=tlYear+'-'+String(tlMonth+1).padStart(2,'0'),n=new Date(tlYear,tlMonth+1,0).getDate();return Array.from({length:n},(_,i)=>{const ds=pf+'-'+String(i+1).padStart(2,'0'),v=DB.corpAttendance[ds];return{ds,d:i+1,t:attType(v),m:attMins(v),in:v&&v.in,out:v&&v.out,note:v&&v.note,wd:new Date(ds+'T12:00').getDay()};});}
const toMin=s=>{const[a,b]=s.split(':').map(Number);return a*60+b;},ampm=m=>{m=Math.round(m);const h=Math.floor(m/60)%24;return(h%12||12)+':'+String(m%60).padStart(2,'0')+(h<12?' am':' pm');};
function tlRead(ds){
  tlSel=ds;const d=tlDays().find(x=>x.ds===ds),e=$('#tl-read'),tg=workCfg().set.dailyMins;if(!d||!e)return;$$('.tl2 .c').forEach(c=>c.classList.toggle('sel',c.dataset.d===ds));
  const df=d.m-tg;e.style.setProperty('--c',TYPE_COL[d.t]||'var(--text3)');
  e.innerHTML=`<div><span>${new Date(ds+'T12:00').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'})}</span><b>${d.m?hm(d.m):d.t?TYPE_NAME[d.t]:'Not marked'}</b><p>${[d.m&&d.t?TYPE_NAME[d.t]:'',d.in?ampm(toMin(d.in))+(d.out?' to '+ampm(toMin(d.out)):''):'',d.m?(Math.abs(df)<1?'right on target':hm(Math.abs(df))+(df>0?' over':' under')+' target'):''].filter(Boolean).join(', ')||(d.note?E(d.note):'Nothing recorded')}</p></div><button class="btn btn-outline btn-sm" onclick="editCalDay('${ds}')">Edit day</button>`;
}
function renderCorpTimeline(){
  const el=$('#corp-hours-timeline');if(!el)return;const pf=tlYear+'-'+String(tlMonth+1).padStart(2,'0'),tg=workCfg().set.dailyMins,s=monthStats(pf),prev=monthStats(ymAdd(pf,-1)),days=tlDays();
  $('#corp-tl-label').textContent=ymName(pf);$$('#tl-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.m===tlMode));
  if(tlMode==='hours'){
    const top=Math.max(tg*1.2,...days.map(d=>d.m*1.04));
    el.innerHTML=`<div class="tl-read" id="tl-read"></div><div class="tl2" style="--n:${days.length}"><div class="tgt" style="bottom:${tg/top*100}%"><em>${hm(tg)} target</em></div>${days.map((d,i)=>`<button class="c ${d.t||'none'}${d.ds===today()?' now':''}${d.wd%6===0?' we':''}" data-d="${d.ds}" style="--i:${i}" aria-label="${qlDay(d.ds)}, ${d.t?TYPE_NAME[d.t]||d.t:'not marked'}${d.m?', '+hm(d.m):''}"><i style="height:${d.m?Math.max(5,d.m/top*100):0}%"></i></button>`).join('')}</div><div class="tl2-x" style="--n:${days.length}">${days.map(d=>`<span class="${d.ds===today()?'now':''}">${d.d===1||d.d%5===0?d.d:''}</span>`).join('')}</div>`;
    const p=el.querySelector('.tl2'),pick=e=>{const r=p.getBoundingClientRect(),i=Math.max(0,Math.min(days.length-1,Math.floor((e.clientX-r.left)/r.width*days.length)));if(days[i].ds!==tlSel)tlRead(days[i].ds);};
    p.addEventListener('pointerdown',pick);p.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||e.buttons||e.type)pick(e);});p.addEventListener('focusin',e=>{const c=e.target.closest('.c');if(c)tlRead(c.dataset.d);});p.addEventListener('dblclick',()=>editCalDay(tlSel));
    const def=days.find(d=>d.ds===tlSel)||days.find(d=>d.ds===today()&&d.t)||[...days].reverse().find(d=>d.m)||days.find(d=>d.ds===today())||days[0];tlRead(def.ds);
  }else if(tlMode==='clock'){
    const l=days.filter(d=>d.in).reverse(),st=l.map(d=>toMin(d.in)),en=l.map(d=>d.out?toMin(d.out)+(toMin(d.out)<toMin(d.in)?1440:0):toMin(d.in)+d.m),lo=Math.floor((Math.min(480,...st)-30)/60)*60,hi=Math.ceil((Math.max(1200,...en)+30)/60)*60,P=x=>(x-lo)/(hi-lo)*100,av=st.length?total(st,x=>x)/st.length:0,tk=[];for(let x=lo;x<=hi;x+=240)tk.push(x);
    el.innerHTML=l.length?`<div class="ck"><div class="ck-h">${tk.map(x=>`<span style="left:${P(x)}%">${ampm(x).replace(':00','')}</span>`).join('')}</div><div class="ck-g">${tk.map(x=>`<u style="left:${P(x)}%"></u>`).join('')}<u class="av" style="left:${P(av)}%"><em>you usually arrive ${ampm(av)}</em></u></div>${l.map((d,i)=>`<button class="${d.t}" style="--i:${i}" onclick="editCalDay('${d.ds}')"><span><b>${d.d}</b>${new Date(d.ds+'T12:00').toLocaleDateString('en-IN',{weekday:'short'})}</span><div><i style="left:${P(st[l.indexOf(d)])}%;width:${Math.max(3,P(en[l.indexOf(d)])-P(st[l.indexOf(d)]))}%"></i></div><em>${hm(d.m)}</em></button>`).join('')}</div>`:'<div class="empty"><h3>No clock times this month</h3><p>Use the shift clock, or add in and out times to a day, to see your rhythm.</p></div>';
  }else{
    const wk={};days.forEach(d=>{const k=dayAt(d.ds,-((d.wd+6)%7));(wk[k]=wk[k]||[]).push(d);});const L=Object.entries(wk),mx=Math.max(tg*1.15,...days.map(d=>d.m));
    el.innerHTML=`<div class="wks">${L.map(([k,l],i)=>{const m=total(l,d=>d.m),o=l.filter(d=>d.t==='wfo').length,h=l.filter(d=>d.t==='wfh').length;return`<div class="wk" style="--i:${i}"><span>${qlDay(l[0].ds).replace(/^\w+, /,'')} to ${qlDay(l[l.length-1].ds).replace(/^\w+, /,'')}</span><b>${m?hm(m):'0h'}</b><div class="wk-b">${Array.from({length:7},(_,j)=>{const d=l.find(x=>(x.wd+6)%7===j);return`<i class="${d?d.t||'none':'gap'}"><u style="height:${d&&d.m?Math.max(8,d.m/mx*100):d&&d.t?100:0}%"></u></i>`;}).join('')}</div><p>${o} office, ${h} home</p></div>`;}).join('')}</div>`;
  }
  const best=days.filter(d=>d.m).sort((a,b)=>b.m-a.m)[0],ot=total(days.filter(d=>d.m>tg),d=>d.m-tg),ins=days.filter(d=>d.t==='wfo'&&d.in).map(d=>toMin(d.in));
  $('#corp-month-summary').innerHTML=[['Office hours',hm(s.mins),prev.mins?(s.mins>=prev.mins?'+':'−')+hm(Math.abs(s.mins-prev.mins))+' on last month':'this month'],['Average day',s.avg?hm(s.avg):'None yet',s.avg?(s.avg>=tg?'above':'below')+' your '+hm(tg):''],['Longest day',best?hm(best.m):'None yet',best?qlDay(best.ds):''],['Beyond target',hm(ot),'extra time'],['Usual arrival',ins.length?ampm(total(ins,x=>x)/ins.length):'Unknown',ins.length?ins.length+' office day'+(ins.length>1?'s':''):'use the shift clock']].map(x=>`<div class="tile"><span>${x[0]}</span><b>${x[1]}</b><small>${x[2]}</small></div>`).join('');
}

// ── Attendance calendar ────────────────────────────────────────
let calPaint='';
function calBrush(t){calPaint=calPaint===t?'':t;$$('#cal-brush button').forEach(b=>b.classList.toggle('on',b.dataset.t===calPaint));$('#corp-calendar').classList.toggle('painting',!!calPaint);$('#cal-tip').textContent=calPaint?(calPaint==='clear'?'Tap days to clear them.':'Tap days to mark them '+TYPE_NAME[calPaint].toLowerCase()+'.'):'Tap a day to edit it, or pick a type to mark many days fast.';}
function calTap(ds){
  if(!calPaint)return editCalDay(ds);
  if(calPaint==='clear')delete DB.corpAttendance[ds];else{const o=DB.corpAttendance[ds];DB.corpAttendance[ds]=attType(o)===calPaint?o:{type:calPaint,mins:calPaint==='wfo'||calPaint==='wfh'?attMins(o):0,...(o&&o.note?{note:o.note}:{})};}
  saveDB();renderCorpCalendar();renderCorpTimeline();
}
function officeStreak(){let n=0,d=today();for(let i=0;i<120;i++,d=dayAt(d,-1)){const t=attType(DB.corpAttendance[d]),w=new Date(d+'T12:00').getDay();if(t==='wfo')n++;else if(t==='leave'||t==='holiday'||w%6===0||(i===0&&!t))continue;else break;}return n;}
const arcs=(l)=>`<svg class="g3-s" viewBox="0 0 160 160" aria-hidden="true">${l.map(([p,c],i)=>{const r=70-i*17,z=2*Math.PI*r;return`<circle cx="80" cy="80" r="${r}" stroke="${c}" stroke-opacity=".16"/><circle class="v" cx="80" cy="80" r="${r}" stroke="${c}" style="--z:${z};--o:${z*(1-Math.max(.004,Math.min(1,p)))}" stroke-dasharray="${z}"/>`;}).join('')}</svg>`;
function renderCorpCalendar(){
  const cal=$('#corp-calendar');if(!cal)return;const pf=calYear+'-'+String(calMonth+1).padStart(2,'0'),n=new Date(calYear,calMonth+1,0).getDate(),first=(new Date(calYear,calMonth,1).getDay()+6)%7,s=monthStats(pf),c=workCfg().set;
  $('#cal-month-label').textContent=ymName(pf);
  let h=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<div class="cal-day-header">${d}</div>`).join('')+'<div class="cal-gap"></div>'.repeat(first),wdays=0,open=[];const Z=2*Math.PI*19;
  for(let i=1;i<=n;i++){
    const ds=pf+'-'+String(i).padStart(2,'0'),v=DB.corpAttendance[ds],t=attType(v),wd=new Date(ds+'T12:00').getDay(),m=attMins(v),p=m?Math.min(1,m/c.dailyMins):1;
    if(wd%6){if(t!=='leave'&&t!=='holiday')wdays++;if(!t&&ds>=today())open.push(ds);}
    h+=`<button class="cal3 ${t}${ds===today()?' now':''}${wd%6===0?' we':''}${ds>today()?' fut':''}" style="--i:${i}" aria-label="${qlDay(ds)}, ${t?TYPE_NAME[t]||t:'not marked'}${m?', '+hm(m):''}" onclick="calTap('${ds}')"><span><svg viewBox="0 0 44 44" aria-hidden="true"><circle class="tr" cx="22" cy="22" r="19"/>${t==='wfo'||t==='wfh'?`<circle class="pr" cx="22" cy="22" r="19" style="--z:${Z};--o:${Z*(1-p)}" stroke-dasharray="${Z}"/>`:''}</svg><b>${i}</b></span><small>${m?hm(m).replace(/h (\d+)m/,(_,x)=>':'+x.padStart(2,'0')).replace(/^(\d+)h$/,'$1:00'):t&&t!=='wfo'&&t!=='wfh'?TYPE_NAME[t]:t==='wfh'?'Home':t?'Office':'&nbsp;'}</small>${v&&v.note?'<u></u>':''}</button>`;
  }
  cal.innerHTML=h;
  const need=Math.min(wdays,Math.round(wdays/5*c.officePerWeek)),togo=Math.max(0,need-s.wfo),yr=calYear+'-',lv=Object.entries(DB.corpAttendance).filter(([d,v])=>d.startsWith(yr)&&attType(v)==='leave').length,nice=open.filter(d=>[2,3,4].includes(new Date(d+'T12:00').getDay())).concat(open.filter(d=>[1,5].includes(new Date(d+'T12:00').getDay()))).slice(0,togo).sort(),hNeed=need*c.dailyMins,lq=Math.max(0,c.leaveQuota-lv);
  $('#cal-stats').innerHTML=`<div class="g3">${arcs([[need?s.wfo/need:1,'var(--amber)'],[hNeed?s.mins/hNeed:1,'var(--blue)'],[c.leaveQuota?lq/c.leaveQuota:0,'var(--purple)']])}<div><b>${s.wfo}</b><span>of ${need} days</span></div></div>
    <ul class="g3-k"><li style="--c:var(--amber)"><span>Office days</span><b>${s.wfo} of ${need}</b></li><li style="--c:var(--blue)"><span>Office hours</span><b>${hm(s.mins)} of ${hm(hNeed)}</b></li><li style="--c:var(--purple)"><span>Leave left in ${calYear}</span><b>${lq} of ${c.leaveQuota}</b></li><li style="--c:var(--green)"><span>Home days</span><b>${s.wfh}</b></li><li style="--c:var(--red)"><span>Office streak</span><b>${officeStreak()} days</b></li></ul>
    <div class="g3-n"><h3>${togo?togo+' more office day'+(togo>1?'s':'')+' to reach your target':'Office target reached'}</h3><p>${togo&&nice.length&&pf>=ymNow()?'Good days: '+nice.slice(0,4).map(d=>qlDay(d).replace(/ \w+$/,'').replace(',','')).join(', ')+'.':'Based on '+c.officePerWeek+' days a week.'}</p></div>`;
  $('#cal-year').innerHTML=Array.from({length:12},(_,i)=>{const k=calYear+'-'+String(i+1).padStart(2,'0'),dn=new Date(calYear,i+1,0).getDate(),f=(new Date(calYear,i,1).getDay()+6)%7,q=monthStats(k);return`<button onclick="calMonth=${i};renderCorpCalendar()" class="${i===calMonth?'on':''}" aria-label="${ymName(k)}, ${q.wfo} office days"><span>${ymName(k,{month:'short'})}<em>${q.wfo||''}</em></span><div>${'<i class="x"></i>'.repeat(f)}${Array.from({length:dn},(_,j)=>{const d=k+'-'+String(j+1).padStart(2,'0'),t=attType(DB.corpAttendance[d]);return`<i class="${t||(d>today()?'f':'')}${d===today()?' now':''}"></i>`;}).join('')}</div></button>`;}).join('');
}
function editCalDay(ds){
  const v=DB.corpAttendance[ds]||{},m=attMins(v);
  openEditor({title:qlDay(ds),value:{type:attType(v),h:Math.floor(m/60)||'',m:m%60||'',in:v.in,out:v.out,note:v.note},fields:[{k:'type',label:'Type',type:'select',opts:[['','Not marked'],['wfo','Office'],['wfh','Home'],['leave','Leave'],['holiday','Holiday']]},{k:'note',label:'Note'},{k:'in',label:'In',type:'time'},{k:'out',label:'Out',type:'time'},{k:'h',label:'Hours',type:'number',hint:'Fills by itself from In and Out.'},{k:'m',label:'Minutes',type:'number'},{type:'html',html:`<button type="button" class="btn btn-outline btn-sm" onclick="closeModal();openDay('${ds}')">See everything from this day</button>`}],
    onSave:o=>{
      if(!o.type)delete DB.corpAttendance[ds];
      else{let mins=Math.min(1440,(o.h||0)*60+(o.m||0));
        if(o.in&&o.out&&!mins)mins=Math.max(0,(toMin(o.out)-toMin(o.in)+1440)%1440-(v.rest||0));
        if(o.type!=='wfo'&&o.type!=='wfh')mins=0;
        const r={type:o.type,mins,...(v.rest?{rest:v.rest}:{})};['in','out','note'].forEach(k=>{if(o[k])r[k]=o[k];});DB.corpAttendance[ds]=r;}
      saveDB();renderCorpCalendar();renderCorpTimeline();renderShift();renderHealthScore();toast('Attendance saved','good');
    }});
  // Hours follow In and Out while you type. You can still change them after.
  const I=$('#ed-in'),O=$('#ed-out'),sum=()=>{if(!I.value||!O.value)return;const n=Math.max(0,(toMin(O.value)-toMin(I.value)+1440)%1440-(v.rest||0));$('#ed-h').value=Math.floor(n/60);$('#ed-m').value=n%60;};I.onchange=O.onchange=sum;
}
function editWorkTargets(){openEditor({title:'Work targets',value:{...workCfg().set,h:workCfg().set.dailyMins/60},fields:[{k:'h',label:'Hours in a day',type:'number',req:1},{k:'officePerWeek',label:'Office days a week',type:'number'},{k:'leaveQuota',label:'Leave days a year',type:'number'}],onSave:o=>{Object.assign(workCfg().set,{dailyMins:Math.max(60,o.h*60),officePerWeek:Math.min(7,o.officePerWeek),leaveQuota:o.leaveQuota});saveDB();renderWork();}});}
function exportAttendance(){saveFile('attendance-'+calYear+'.csv',toCSV([['Date','Type','Hours','In','Out','Note'],...Object.entries(DB.corpAttendance).filter(([d])=>d.startsWith(String(calYear))).sort().map(([d,v])=>[d,TYPE_NAME[attType(v)]||attType(v),(attMins(v)/60).toFixed(2),time12(v.in),time12(v.out),v.note])]),'text/csv');}
function renderWork(){wkDate=wkDate||today();renderShift();renderRoutine();writeUpdate(updRange);renderCorpLogs();renderIssues();renderCorpTimeline();renderCorpCalendar();}
