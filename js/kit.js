// ═══════════════════════════════════════════════════════════════
// KIT — shared tools: privacy mask, editor for every item, recycle bin
// ═══════════════════════════════════════════════════════════════
const ymNow=()=>today().slice(0,7);
const ymAdd=(ym,n)=>{const[y,m]=ym.split('-').map(Number);return ymdLocal(new Date(y,m-1+n,1)).slice(0,7);};
const ymName=(ym,o)=>{const[y,m]=ym.split('-').map(Number);return new Date(y,m-1,1).toLocaleDateString('en-IN',o||{month:'long',year:'numeric'});};
const dayAt=(ds,n)=>{const d=new Date(ds+'T12:00');d.setDate(d.getDate()+n);return ymdLocal(d);};
// Dates people read: "Tue, 5 Jan", with the year when it is not this year
const dayText=ds=>/^\d{4}-\d\d-\d\d/.test(ds||'')?qlDay(ds)+(ds.slice(0,4)===today().slice(0,4)||Math.abs(daysBetween(ds.slice(0,10),today()))<200?'':' '+ds.slice(0,4)):'';
const isSide=i=>!['salary','split','borrowed'].includes(i.type);
// Money that comes in raises the bank balance, the same way an expense lowers it
function moneyIn(i){if(DB.settings.balance>0&&i.date===today()){DB.settings.balance+=i.amount;i.bal=1;}return i;}
function moneyOut(i){if(i&&i.bal)DB.settings.balance=Math.max(0,DB.settings.balance-i.amount);}
const daysBetween=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const total=(a,f)=>a.reduce((x,e)=>x+(+(f?f(e):e.amount)||0),0);
const attType=v=>v?(v.type||(typeof v==='string'?v:'')):'';
const attMins=v=>v?(v.mins!=null?v.mins:(v.hrs||0)*60):0;
const hm=m=>{m=Math.round(m);const h=Math.floor(m/60),n=m%60;return h?h+'h'+(n?' '+n+'m':''):n+'m';};
const E=qlEsc;
const ico=(n,c='')=>`<svg class="ico ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const bar=(p,c='')=>`<div class="prog-wrap"><div class="prog-fill" style="width:${Math.max(0,Math.min(100,p))}%;${c?'background:'+c:''}"></div></div>`;
const copyText=(t,msg='Copied')=>navigator.clipboard.writeText(t).then(()=>toast(msg,'good')).catch(()=>toast('Could not copy. Select the text and copy it.','bad'));
function saveFile(name,text,type){const u=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);}
const csvCell=v=>{let s=String(v==null?'':v);if(/^[=+\-@]/.test(s)&&isNaN(s))s="'"+s;return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
const toCSV=rows=>rows.map(r=>r.map(csvCell).join(',')).join('\n');

// ── Privacy: the dashboard hides lender and loan names, because other people may see it.
// Every other page, Mommo, LifeGram and the emails use the real names, through plain().
const PRIVATE_DEFAULT=['loan','emi','lender','borrowed'];
function privacy(){const p=DB.settings.privacy||(DB.settings.privacy={});if(!p.words)p.words=PRIVATE_DEFAULT.slice();if(p.mask==null)p.mask=true;return p;}
function privateRe(){
  const w=[...privacy().words,...DB.debts.map(d=>d.label)].map(s=>String(s||'').trim()).filter(s=>s.length>2).sort((a,b)=>b.length-a.length).map(s=>(/^\w/.test(s)?'\\b':'')+s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  return w.length?new RegExp('('+w.join('|')+')s?(?![\\w])','gi'):null;
}
const isPrivate=s=>{const r=privateRe();return !!(r&&r.test(String(s||'')));};
const plain=s=>String(s??'');
function mask(s,as='a commitment'){if(!privacy().mask)return String(s||'');const r=privateRe();return r?String(s||'').replace(r,as).replace(/(a commitment)(\s+a commitment)+/gi,'$1').replace(/^a c/,'A c'):String(s||'');}
// The same data with those names taken out, for AI text that lands on the dashboard
function safeContext(){try{return JSON.parse(mask(JSON.stringify(buildMommoContext())));}catch(e){return buildMommoContext();}}
function toggleBlur(){const p=privacy();p.blur=!p.blur;saveDB();applyBlur();toast(p.blur?'Amounts hidden':'Amounts shown','info');}
function applyBlur(){const b=!!privacy().blur;document.body.classList.toggle('blur-money',b);const e=$('#eye-btn');if(e){e.innerHTML=ico(b?'eye-off':'eye');e.setAttribute('aria-label',b?'Show amounts':'Hide amounts');}}

// ── Time box: type 917, 9:17, 9 or 6:30 pm. Always shown in 12-hour time ──
// The hidden input keeps 24-hour "HH:MM", so stored data stays the same.
const clock12=t=>ampm(toMin(clock(t))),time12=s=>/^\d{1,2}:\d\d/.test(s||'')?ampm(toMin(s)):'';
const tpText=v=>/^\d{1,2}:\d\d/.test(v||'')?time12(v).replace(/\s*[ap]m$/i,''):'';
function timeField(id,val='',label='Time'){
  const p=tpText(val)&&toMin(val)>=720?'pm':'am';
  return`<span class="tp"><input type="hidden" id="${id}" value="${E(val||'')}"/><input type="text" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="${/out|to|left|clos/i.test(label)?'6:30':'9:17'}" aria-label="${E(label)}" value="${tpText(val)}" oninput="tpSet(this)" onfocus="this.select()" onblur="tpTidy(this)"/><button type="button" tabindex="-1" data-p="${p}" aria-label="${E(label)}, am or pm" onclick="this.dataset.t=1;this.textContent=this.dataset.p=this.dataset.p==='am'?'pm':'am';tpSet(this)">${p}</button></span>`;
}
function tpRead(t){ // hour, minute and am or pm if he said it
  const m=String(t).toLowerCase().trim().match(/^(\d{1,2})(?:\s*[:. ]?\s*(\d{2}))?\s*(?:([ap])\.?m?\.?)?$/);if(!m)return null;
  const h=+m[1],n=+(m[2]||0);if(h>23||n>59)return null;return{h:h%12,n,p:m[3]?m[3]+'m':h>12?'pm':h===0?'am':''};
}
function tpSet(el){
  const b=el.closest('.tp'),[i,x,p]=b.children,r=tpRead(x.value);
  b.classList.toggle('bad',!!x.value.trim()&&!r);
  if(!r)i.value='';else{
    if(el===x&&r.p)delete p.dataset.t;
    if(el===x&&!p.dataset.t){  // work out am or pm: an end time comes after its start, 6 means evening, 9 means morning
      const all=[...(b.closest('form,.tb-form')||b).querySelectorAll('.tp')],k=all.indexOf(b),end=/out|to|left|clos/i.test(x.getAttribute('aria-label')),from=end&&k>0&&/in|from/i.test(all[k-1].children[1].getAttribute('aria-label'))?all[k-1].children[0].value:'',am=r.h*60+r.n;
      p.textContent=p.dataset.p=r.p||(from?am>toMin(from)?'am':'pm':end||r.h<7?'pm':'am');
    }
    i.value=String(r.h+(p.dataset.p==='pm'?12:0)).padStart(2,'0')+':'+String(r.n).padStart(2,'0');
  }
  i.dispatchEvent(new Event('change',{bubbles:true}));
}
function tpTidy(x){const i=x.previousElementSibling;if(i.value)x.value=tpText(i.value);}

// ── Editor sheet ───────────────────────────────────────────────
let edState=null;
function openEditor(o){
  edState=o;const v=o.value||{};
  const f=x=>{
    if(x.type==='html')return`<div class="ed-full">${x.html}</div>`;
    const val=v[x.k]==null?(x.def==null?'':x.def):v[x.k],id='ed-'+x.k.replace(/\W/g,'_'),full=x.full||x.type==='area'?' ed-full':'';
    if(x.type==='check')return`<label class="ed-check ed-full" for="${id}"><input type="checkbox" id="${id}" ${val?'checked':''}/><span>${x.label}${x.hint?`<small>${x.hint}</small>`:''}</span></label>`;
    let c;
    if(x.type==='select')c=`<select id="${id}">${x.opts.map(p=>{const[a,b]=Array.isArray(p)?p:[p,p];return`<option value="${E(a)}"${String(a)===String(val)?' selected':''}>${E(b)}</option>`;}).join('')}</select>`;
    else if(x.type==='cat'){const own=val&&isOwn(val);c=`<select id="${id}" onchange="const o=this.nextElementSibling;o.hidden=this.value!=='Other';if(!o.hidden)o.focus()">${(x.opts||QL_CATS).map(p=>{const[a,b]=Array.isArray(p)?p:[p,p];return`<option value="${E(a)}"${a===(own?'Other':val)?' selected':''}>${E(b)}</option>`;}).join('')}</select><input id="${id}_own" class="mt8" maxlength="30" list="${id}_l" placeholder="Your own category" aria-label="Your own category" value="${own&&val!=='Other'?E(val):''}" ${own?'':'hidden'}/><datalist id="${id}_l">${customCats().filter(c=>c!=='Other').map(c=>`<option value="${E(c)}">`).join('')}</datalist>`;}
    else if(x.type==='area')c=`<textarea id="${id}" rows="${x.rows||3}" placeholder="${E(x.ph||'')}">${E(val)}</textarea>`;
    else if(x.type==='time')c=timeField(id,val,x.label);
    else if(x.type==='color')c=`<input id="${id}" type="color" value="${E(val||'#e9c46a')}"/>`;
    else c=`<input id="${id}" type="${x.type||'text'}" ${x.type==='number'?'inputmode="decimal" step="any"':''} value="${E(val)}" placeholder="${E(x.ph||'')}"/>`;
    return`<div class="form-row${full}"><label for="${id}">${x.label}</label>${c}${x.hint?`<small class="hint">${x.hint}</small>`:''}</div>`;
  };
  openModal(o.title,`<form class="ed" onsubmit="edSave(event)">${o.fields.map(f).join('')}<div class="ed-full ed-foot">${o.del?`<button type="button" class="btn btn-outline" onclick="edDelete()">Delete</button>`:''}<button class="btn btn-amber">${o.ok||'Save'}</button></div></form>`);
}
function edSave(ev){
  ev.preventDefault();const o=edState,out={};
  for(const x of o.fields){
    if(x.type==='html')continue;const el=$('#ed-'+x.k.replace(/\W/g,'_'));
    let v=x.type==='check'?el.checked:el.value;
    if(x.type==='number')v=v===''?(x.def==null?0:x.def):parseFloat(v);
    if(typeof v==='string')v=v.trim();
    if(x.type==='cat'&&v==='Other')v=ownCat($('#'+el.id+'_own').value);
    if(x.type==='time'&&!v&&el.nextElementSibling.value.trim()){toast('Type the time like 9:17 or 917','bad');el.nextElementSibling.focus();return;}
    if(x.req&&!v&&v!==0){toast('Fill in: '+x.label,'bad');(el.type==='hidden'?el.nextElementSibling:el).focus();return;}
    out[x.k]=v;
  }
  if(o.onSave(out)===false)return;
  closeModal();
}
function edDelete(){const o=edState;closeModal();o.del();}

const TAGS=['Need','Waste','Investment'];
const COLL={ // what can be edited, and how
  expenses:{del:'delExpense',name:'expense',re:()=>renderExpenses(),f:()=>[{k:'desc',label:'What for',req:1,full:1},{k:'amount',label:'Amount (₹)',type:'number',req:1},{k:'date',label:'Date',type:'date',req:1},{k:'cat',label:'Category',type:'cat'},{k:'tag',label:'Tag',type:'select',opts:TAGS},{k:'note',label:'Note',full:1}]},
  income:{del:'delIncome',name:'income',re:()=>renderIncome(),f:()=>[{k:'amount',label:'Amount (₹)',type:'number',req:1},{k:'date',label:'Date',type:'date',req:1},{k:'type',label:'Type',type:'select',opts:[...$('#inc-type').options].map(o=>[o.value,o.text])},{k:'note',label:'Note'}]},
  tasks:{del:'delTask',name:'task',re:()=>renderTasks(),f:()=>[{k:'title',label:'Task',req:1,full:1},{k:'cat',label:'Category',type:'select',opts:[...$('#task-cat').options].map(o=>[o.value,o.text])},{k:'priority',label:'Priority',type:'select',opts:[['high','High'],['medium','Medium'],['low','Low']]},{k:'due',label:'Due',type:'date'},{k:'est',label:'Minutes needed',type:'number'},{k:'xp',label:'Points',type:'number',ph:'By priority'},{k:'notes',label:'Notes and steps',type:'area'}]},
  habits:{del:'delHabit',name:'habit',re:()=>renderHabits(),f:()=>[{k:'name',label:'Habit',req:1,full:1},{k:'goal',label:'Days a week you aim for',type:'number',def:7},{k:'when',label:'When',type:'select',opts:['Any time','Morning','Afternoon','Evening','Night']}]},
  goals:{del:'delGoal',name:'goal',re:()=>renderGoals(),f:()=>[{k:'name',label:'Goal',req:1,full:1},{k:'target',label:'Target (₹)',type:'number',req:1},{k:'saved',label:'Saved so far (₹)',type:'number'},{k:'date',label:'Target date',type:'date'},{k:'why',label:'Why it matters',type:'area'}]},
  familySupport:{del:'delFamily',name:'family support',re:()=>renderFamily(),f:()=>[{k:'name',label:'Person',req:1},{k:'amount',label:'Monthly (₹)',type:'number'},{k:'day',label:'Day of month',type:'number'},{k:'lastPaid',label:'Last paid',type:'date'}]},
  skills:{del:'delSkill',name:'topic',re:()=>renderSkills(),f:()=>[{k:'name',label:'Topic',req:1,full:1},{k:'total',label:'Sub-topics',type:'number'},{k:'comp',label:'Completed',type:'number'},{k:'deadline',label:'Finish by',type:'date'},{k:'link',label:'Course link'},{k:'notes',label:'Notes',type:'area'}]},
  investments:{del:'delInvestment',name:'investment',re:()=>renderInvestments(),f:()=>[{k:'name',label:'Name',full:1},{k:'type',label:'Type'},{k:'amount',label:'Invested (₹)',type:'number'},{k:'current',label:'Worth now (₹)',type:'number'},{k:'date',label:'Date',type:'date'}]},
  splits:{del:'delSplit',name:'split',re:()=>renderSplits(),f:()=>[{k:'person',label:'Person',req:1},{k:'amount',label:'Amount (₹)',type:'number'},{k:'reason',label:'Reason'},{k:'date',label:'Date',type:'date'},{k:'received',label:'Received',type:'check'}]},
  students:{del:'delStudent',name:'student',re:()=>renderStudents(),f:()=>[{k:'name',label:'Name',req:1},{k:'batch',label:'Batch'},{k:'fee',label:'Fee (₹)',type:'number'},{k:'due',label:'Fee due',type:'date'},{k:'topic',label:'Learning now',full:1},{k:'notes',label:'Notes',type:'area'},{k:'paid',label:'Paid',type:'check'}]},
  courses:{del:'delCourse',name:'course',re:()=>renderCourses(),f:()=>[{k:'name',label:'Course',req:1,full:1}]},
  timeBlocks:{del:'delTimeBlock',name:'time block',re:()=>renderTimeBlocks(),f:()=>[{k:'label',label:'What',req:1,full:1},{k:'start',label:'Start',type:'time'},{k:'end',label:'End',type:'time'}]},
  corpLogs:{del:'delCorpLog',name:'work log',re:()=>renderCorpLogs(),f:()=>[{k:'text',label:'What you did',type:'area',req:1},{k:'date',label:'Date',type:'date'},{k:'by',label:'Assigned by'},{k:'priority',label:'Priority',type:'select',opts:[['high','High'],['medium','Medium'],['low','Low']]},{k:'status',label:'Status',type:'select',opts:WORK_STATUS},{k:'win',label:'Count this as a win for my appraisal',type:'check'}]},
  'gym.workouts':{del:'delWorkout',name:'exercise',re:()=>renderFitness(),f:()=>[{k:'name',label:'Exercise',req:1,full:1},{k:'muscle',label:'Muscle',type:'select',opts:[...$('#fit-ex-muscle').options].map(o=>o.value)},{k:'weight',label:'Weight (kg)',type:'number'},{k:'sets',label:'Sets',type:'number'},{k:'reps',label:'Reps',type:'number'},{k:'date',label:'Date',type:'date'}]},
  'gym.meals':{del:'delMeal',name:'meal',re:()=>renderFitness(),f:()=>[{k:'name',label:'Food',req:1,full:1},{k:'type',label:'Meal',type:'select',opts:['Breakfast','Lunch','Dinner','Snack']},{k:'calories',label:'Calories',type:'number'},{k:'protein',label:'Protein (g)',type:'number'},{k:'date',label:'Date',type:'date'}]},
  'gym.weights':{del:'delWeight',name:'weight',re:()=>renderFitness(),f:()=>[{k:'kg',label:'Weight (kg)',type:'number'},{k:'date',label:'Date',type:'date'}]},
};
const collGet=c=>c.split('.').reduce((o,k)=>o&&o[k],DB)||[];
const collSet=(c,v)=>{const p=c.split('.'),l=p.pop();p.reduce((o,k)=>o[k],DB)[l]=v;};
function editItem(c,id){
  const m=COLL[c],it=collGet(c).find(x=>x.id===id);if(!m||!it)return;
  openEditor({title:'Edit '+m.name,value:it,fields:m.f(),del:()=>window[m.del](id),onSave:o=>{
    if(c==='expenses'&&o.amount!==it.amount&&DB.settings.balance>0)DB.settings.balance=Math.max(0,DB.settings.balance+it.amount-o.amount);
    if(c==='income'&&it.bal)DB.settings.balance=Math.max(0,DB.settings.balance-it.amount+o.amount);
    if(c==='skills'){o.total=Math.max(1,o.total||1);o.comp=Math.min(o.total,o.comp||0);if(o.comp>=o.total&&!it.masteredDate)it.masteredDate=today();}
    if(it.ask){delete it.ask;if(c==='expenses'&&o.desc!==it.desc)it.named=1;}   // edited by hand, so there is nothing left to ask
    Object.assign(it,o);saveDB();m.re();renderDashboard();toast('Saved','good');
  }});
}
// Put an edit button next to every delete button
const DEL_TO_COLL={};
function decorate(root){
  root.querySelectorAll('.del-btn:not([data-ed])').forEach(b=>{
    b.dataset.ed=1;const m=(b.getAttribute('onclick')||'').match(/^(del\w+)\('([^']+)'\)/);
    if(!b.getAttribute('aria-label'))b.setAttribute('aria-label','Delete');
    if(!m||!DEL_TO_COLL[m[1]])return;
    const e=document.createElement('button');e.className='del-btn ed-btn';e.dataset.ed=1;e.setAttribute('aria-label','Edit');e.innerHTML=ico('pencil-line');
    e.onclick=()=>editItem(DEL_TO_COLL[m[1]],m[2]);b.before(e);b.innerHTML=ico('x');b.parentElement.classList.add('ed-cell');
  });
}
// ── Recycle bin ────────────────────────────────────────────────
function binAdd(c,it){DB.bin=[{c,it:JSON.parse(JSON.stringify(it)),at:Date.now()},...(DB.bin||[])].slice(0,60);}
function binRestore(i){
  const b=(DB.bin||[])[i];if(!b)return;const arr=collGet(b.c);
  if(!arr.some(x=>x.id===b.it.id)){collSet(b.c,[...arr,b.it]);if(b.c==='expenses'&&DB.settings.balance>0)DB.settings.balance=Math.max(0,DB.settings.balance-b.it.amount);if(b.c==='income'&&b.it.bal)DB.settings.balance+=b.it.amount;}
  DB.bin.splice(i,1);saveDB();const p=$('.page.active');if(p)navigate(p.id.replace('page-',''));toast('Restored','good');
}
function initKit(){
  Object.entries(COLL).forEach(([c,m])=>{
    DEL_TO_COLL[m.del]=c;const old=window[m.del];if(typeof old!=='function')return;
    window[m.del]=id=>{
      const it=collGet(c).find(x=>x.id===id);if(it)binAdd(c,it);old(id);
      toast(m.name[0].toUpperCase()+m.name.slice(1)+' deleted','info');
      const u=document.createElement('button');u.textContent='Undo';u.onclick=()=>binRestore(0);$('#toast').appendChild(u);
    };
  });
  let q=0;new MutationObserver(()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;decorate($('#content'));});}).observe($('#content'),{childList:true,subtree:true});
  $$('[data-time]').forEach(e=>{e.outerHTML=timeField(e.dataset.time,'',e.dataset.label);});
  decorate($('#content'));applyBlur();
}

// ── One look at any day ────────────────────────────────────────
function lfTimeAgo(ts){
  const diff = Date.now() - ts;
  const s = Math.floor(diff/1000);
  const m = Math.floor(s/60);
  const h = Math.floor(m/60);
  const d = Math.floor(h/24);
  if(s < 60)  return 'just now';
  if(m < 60)  return m + 'm ago';
  if(h < 24)  return h + 'h ago';
  if(d < 30)  return d + 'd ago';
  return new Date(ts).toLocaleDateString('en-IN',{day:'2-digit',month:'short'});
}
function openDay(ds){
  const ex=DB.expenses.filter(e=>e.date===ds),st=DB.studyLog.filter(s=>s.date===ds),hb=DB.habits.filter(h=>(h.log||[]).includes(ds)),tk=DB.tasks.filter(t=>t.done&&t.doneDate===ds),lg=DB.corpLogs.filter(l=>l.date===ds),ps=DB.posts.filter(p=>p.date===ds&&!p.archived),wo=(DB.gym.workouts||[]).filter(w=>w.date===ds),a=DB.corpAttendance[ds];
  const row=(t,l)=>l.length?`<div class="day-sec"><h4>${t}</h4>${l.map(x=>`<div>${x}</div>`).join('')}</div>`:'';
  openModal(new Date(ds+'T12:00').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'}),
    `<div class="tiles">${[['Spent',fmt(total(ex))],['Study',total(st,s=>s.hrs).toFixed(1)+'h'],['Habits',hb.length+'/'+DB.habits.length],['Work',attType(a)?attType(a).toUpperCase()+(attMins(a)?' '+hm(attMins(a)):''):'None']].map(x=>`<div class="tile"><span>${x[0]}</span><b>${x[1]}</b></div>`).join('')}</div>
    ${a&&a.in&&a.out?`<p class="text-dim mt8">In office from ${time12(a.in)} to ${time12(a.out)}.</p>`:''}${row('Spending',ex.map(e=>`${E(e.desc)} <b class="money">${fmt(e.amount)}</b>`))}${row('Tasks finished',tk.map(t=>E(t.title)))}${row('Work',lg.map(l=>E(l.text)))}${row('Study',st.map(s=>E(s.topic)+' '+s.hrs+'h'))}${row('Workout',wo.map(w=>E(w.name)+' '+w.sets+'×'+w.reps))}${row('Journal',ps.map(p=>E(p.text)))}
    ${ex.length||st.length||hb.length||tk.length||lg.length||ps.length||wo.length?'':'<p class="text-dim">Nothing recorded on this day.</p>'}
    <div class="flex gap8 flex-wrap mt16"><button class="btn btn-outline" onclick="closeModal();openDay('${dayAt(ds,-1)}')">Day before</button>${ds<today()?`<button class="btn btn-outline" onclick="closeModal();openDay('${dayAt(ds,1)}')">Day after</button>`:''}${ds<=today()?`<button class="btn btn-amber" onclick="closeModal();openQuickLog('','${ds}')">Add expense</button>`:''}</div>`);
}
