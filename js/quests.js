// ═══════════════════════════════════════════════════════════════
// QUESTS, POINTS AND ONE-PROMPT PLANS
// You decide what counts each day and how many points it is worth.
// ═══════════════════════════════════════════════════════════════
const QK={log:['Log what I spent'],budget:['Stay within the daily limit'],study:['Study','hours',1],habits:['Keep habits','habits',1],tasks:['Finish tasks','tasks',1],routine:['Tick my work routine'],workout:['Work out'],work:['Work','hours',8],water:['Drink water','glasses',8],journal:['Post in LifeGram'],manual:['Something I tick myself']};
const Q_COL=['#e9c46a','#86a8ff','#4fd6a0','#c39bff','#ff9f8a','#6fd6d3','#f0a0c8','#b8d27a','#d6a35c','#9fb2d8'];
const Q_DEFAULT=()=>[['log','Log today’s spending',5],['budget','Stay within the limit',10],['study','Study for an hour',20,1],['habits','Keep a habit',10,1],['tasks','Finish a task',15,1],['routine','Tick my work routine',5,0,'12345'],['workout','Move my body',25,0,'06']].map(([kind,name,xp,n,days])=>({id:kind,kind,name,xp,n:n||0,days:days||'0123456',on:true}));
function Q(){const q=DB.quest||(DB.quest={since:today(),pool:100,list:Q_DEFAULT(),log:{},tick:{}});q.log=q.log||{};q.tick=q.tick||{};q.list=q.list||[];return q;}
function qDone(q,d,x){
  x=x||{};const n=q.n||1;
  switch(q.kind){case'log':return!!x.n;case'budget':return!!x.n&&x.ex<=getDailyBudget();case'study':return(x.st||0)>=n;case'habits':return(x.hb||0)>=n;case'tasks':return(x.tk||0)>=n;case'routine':return!!x.rt;case'workout':return!!x.wo;case'journal':return!!x.ps;case'work':return attMins(DB.corpAttendance[d])>=n*60;case'water':return((DB.gym.water||{})[d]||0)>=n;default:return(Q().tick[d]||[]).includes(q.id);}
}
const onDay=(q,d)=>q.on!==false&&(q.days||'0123456').includes(String(new Date(d+'T12:00').getDay()));
function questsFor(d,ix){ix=ix||dayIndex();return Q().list.filter(q=>onDay(q,d)).map(q=>({...q,ok:qDone(q,d,ix[d])}));}
const taskXP=t=>t.xp!=null&&t.xp!==''?+t.xp:ctl('xp.'+(['high','medium','low'].includes(t.priority)?t.priority:'medium'));
// Today is always recounted. Up to a week back can still be earned by filling in late, never lost.
function questSettle(ix){
  const c=Q(),t=today();let ch=false;
  for(let i=0;i<7;i++){const d=dayAt(t,-i);if(d<c.since)break;const o=i?{...(c.log[d]||{})}:{};c.list.filter(q=>onDay(q,d)).forEach(q=>{if(o[q.id]==null&&qDone(q,d,ix[d]))o[q.id]=q.xp;});
    if(JSON.stringify(o)!==JSON.stringify(c.log[d]||{})){if(Object.keys(o).length)c.log[d]=o;else delete c.log[d];ch=true;}}
  if(ch&&booted)saveDB();
}
function questDayXP(d,x){const c=Q();if(d<c.since)return x&&x.ps!=null?dayXP(x,getDailyBudget()):0;return Object.values(c.log[d]||{}).reduce((a,b)=>a+b,0)+total(DB.tasks.filter(t=>t.done&&t.doneDate===d),taskXP);}
let qSeen=null,rSeen=null;
function questCheer(s){ // compare with the last look, so only new wins are celebrated
  const q=questsFor(today(),s.ix),ok=q.filter(x=>x.ok).map(x=>x.id);Scene.set(q.length?ok.length/q.length:.4);
  if(qSeen){const w=q.filter(x=>x.ok&&!qSeen.includes(x.id));if(w.length){xpFly(total(w,x=>x.xp));Scene.lift(4+w.length*3);if(ok.length===q.length&&qSeen.length<q.length)Scene.fire(9);}}
  if(rSeen!=null&&s.i>rSeen)setTimeout(()=>crown(s.rank,s.i),500);qSeen=ok;rSeen=s.i;
}
function questTap(id){
  const q=Q().list.find(x=>x.id===id);if(!q)return;
  if(q.kind==='manual'){const t=Q().tick,d=today();t[d]=(t[d]||[]).includes(id)?t[d].filter(x=>x!==id):[...(t[d]||[]),id];saveDB();renderDashboard();if($('#page-tasks.active'))renderQuests();return;}
  ({log:()=>openQuickLog(),budget:()=>navigate('finance'),study:()=>navigate('skills'),habits:()=>navigate('tasks'),tasks:()=>navigate('tasks'),routine:()=>navigate('corporate'),work:()=>navigate('corporate'),workout:()=>navigate('fitness'),water:()=>navigate('fitness'),journal:()=>lgWrite()})[q.kind]();
}
function questRows(){
  const l=questsFor(today()),got=questDayXP(today()),max=total(l,x=>x.xp);
  return`<div class="q-day"><b>${got} XP today</b><div class="q-bar">${l.map(x=>`<i class="${x.ok?'on':''}" style="flex:${Math.max(1,x.xp)}"></i>`).join('')}</div><span>${l.filter(x=>x.ok).length} of ${l.length}</span></div>`+
    (l.length?l.map(x=>`<button class="quest ${x.ok?'ok':''}" onclick="questTap('${x.id}')"><i>${x.ok?ico('check'):''}</i><span>${E(x.name)}</span><em>+${x.xp}</em></button>`).join(''):'<p class="text-dim">No quests for today.</p>');
}

// ── Points desk, in Tasks ──────────────────────────────────────
const given=()=>total(Q().list.filter(q=>q.on!==false),q=>q.xp);
function renderQuests(){
  const el=$('#q-desk');if(!el)return;const c=Q(),g=given(),left=c.pool-g,on=c.list.filter(q=>q.on!==false),D=['S','M','T','W','T','F','S'];
  el.innerHTML=`<div class="q-pool"><div><b>${g}</b><span>of ${c.pool} points shared out</span></div><em class="${left<0?'text-red':''}">${left>0?left+' left to give':left?-left+' over':'All shared out'}</em></div>
    <div class="q-share">${on.map(q=>{const i=c.list.indexOf(q);return`<i style="flex:${q.xp};background:${Q_COL[i%Q_COL.length]}" title="${E(q.name)}, ${q.xp}"></i>`;}).join('')}${left>0?`<i class="free" style="flex:${left}"></i>`:''}</div>
    ${c.list.map((q,i)=>`<div class="q-row ${q.on===false?'off':''}"><i style="background:${Q_COL[i%Q_COL.length]}"></i><button class="q-name" onclick="editQuest('${q.id}')"><b>${E(q.name)}</b><small>${(q.days||'').length===7||!q.days?'Every day':[...q.days].map(d=>D[d]).join(' ')}${q.kind==='manual'?', you tick it':', ticks itself'}</small></button><div class="step"><button aria-label="Fewer points for ${E(q.name)}" onclick="questPts('${q.id}',-5)">−</button><input inputmode="numeric" aria-label="Points for ${E(q.name)}" value="${q.xp}" onchange="questPts('${q.id}',0,this.value)"/><button aria-label="More points for ${E(q.name)}" onclick="questPts('${q.id}',5)">+</button></div></div>`).join('')}
    <div class="flex gap8 flex-wrap mt16"><button class="btn btn-amber btn-sm" onclick="editQuest()">Add quest</button><button class="btn btn-outline btn-sm" onclick="questEven()">Share evenly</button><button class="btn btn-outline btn-sm" onclick="questPool()">Change total</button></div>`;
}
function questSave(){saveDB();renderQuests();if($('#page-dashboard.active'))renderDashboard();}
function questPts(id,by,set){
  const c=Q(),q=c.list.find(x=>x.id===id),room=c.pool-given()+(q.on!==false?q.xp:0);let v=set!=null?Math.round(+set)||0:q.xp+by;v=Math.max(0,v);
  if(v>room&&q.on!==false&&v>q.xp){v=Math.max(q.xp,room);toast('All '+c.pool+' points are shared out. Lower another quest or raise the total.','info');}
  q.xp=v;questSave();
}
function questEven(){const c=Q(),l=c.list.filter(q=>q.on!==false);if(!l.length)return;const e=Math.floor(c.pool/l.length/5)*5;let r=c.pool-e*l.length;l.forEach(q=>{q.xp=e;if(r>=5){q.xp+=5;r-=5;}});questSave();toast('Points shared evenly','good');}
function questPool(){openEditor({title:'Points to share each day',value:{pool:Q().pool},fields:[{k:'pool',label:'Total points',type:'number',req:1,full:1,hint:'100 makes each point worth one percent of your day.'}],onSave:o=>{Q().pool=Math.max(10,Math.min(1000,Math.round(o.pool)||100));questSave();}});}
function editQuest(id){
  const c=Q(),q=c.list.find(x=>x.id===id),D=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],v=q||{kind:'manual',xp:Math.max(0,Math.min(10,c.pool-given()))||5,days:'0123456',on:true},x={...v};D.forEach((_,i)=>x['d'+i]=(v.days||'0123456').includes(i));
  openEditor({title:q?'Edit quest':'New quest',value:x,fields:[{k:'name',label:'Quest',req:1,full:1,ph:'Chant one round'},{k:'kind',label:'How it gets ticked',type:'select',opts:Object.entries(QK).map(([k,o])=>[k,o[0]])},{k:'n',label:'How many',type:'number',hint:'Hours, tasks, habits or glasses.'},{k:'xp',label:'Points',type:'number',req:1},{type:'html',html:'<label>On these days</label>'},...D.map((d,i)=>({k:'d'+i,label:d,type:'check'})),{k:'on',label:'Active',type:'check'}],
    del:q?()=>{c.list=c.list.filter(z=>z!==q);questSave();toast('Quest deleted','info');}:null,
    onSave:o=>{const n={name:o.name.slice(0,60),kind:o.kind,n:+o.n||(QK[o.kind][2]||0),xp:Math.max(0,Math.round(o.xp)||0),days:D.map((_,i)=>o['d'+i]?i:'').join('')||'0123456',on:!!o.on};if(q)Object.assign(q,n);else c.list.push({id:uid(),...n});if(given()>c.pool){c.pool=given();toast('Your daily total is now '+c.pool+' points','info');}questSave();}});
  $('#modal .ed').classList.add('ed-days');
}

// ── Task board ─────────────────────────────────────────────────
let boardCat='';
function renderTasks(){
  const el=$('#task-board');if(!el)return;const t=today(),R={high:0,medium:1,low:2},C=Object.fromEntries([...$('#task-cat').options].map(o=>[o.value,o.text]));
  const all=DB.tasks.filter(x=>!x.done&&(!boardCat||x.cat===boardCat)).sort((a,b)=>(a.due||'9').localeCompare(b.due||'9')||(R[a.priority]??1)-(R[b.priority]??1)),G=[['Overdue',x=>x.due&&x.due<t],['Today',x=>x.due===t],['This week',x=>x.due>t&&x.due<=dayAt(t,7)],['Later',x=>x.due>dayAt(t,7)],['No date',x=>!x.due]];
  $('#task-cats').innerHTML=[['','All'],...Object.entries(C)].map(([k,n])=>`<button class="ql-chip ${boardCat===k?'on':''}" onclick="boardCat='${k}';renderTasks()">${n}</button>`).join('');
  el.innerHTML=G.map(([n,f])=>{const l=all.filter(f);return l.length?`<h4 class="tg ${n==='Overdue'?'text-red':''}">${n}<span>${total(l,taskXP)} XP</span></h4>${l.map(x=>`<div class="tk p-${x.priority||'medium'}"><button class="tk-c" aria-label="Finish ${E(x.title)}" onclick="toggleTask('${x.id}')">${ico('check')}</button><button class="tk-t" onclick="editItem('tasks','${x.id}')"><b>${E(x.title)}</b><small>${[x.due&&n!=='Today'?qlDay(x.due):'',C[x.cat]||x.cat,x.est?hm(x.est):''].filter(Boolean).map(E).join(', ')}</small></button><button class="tk-x" aria-label="Points for ${E(x.title)}: ${taskXP(x)}" onclick="taskPts('${x.id}')">${taskXP(x)}</button></div>`).join('')}`:'';}).join('')||'<div class="empty"><h3>The board is clear</h3><p>Describe what you want above and get a plan.</p></div>';
  const dn=DB.tasks.filter(x=>x.done).sort((a,b)=>(b.doneDate||'').localeCompare(a.doneDate||''));$('#task-done').innerHTML=dn.slice(0,30).map(x=>`<div class="tk done"><button class="tk-c" aria-label="Reopen ${E(x.title)}" onclick="toggleTask('${x.id}')">${ico('check')}</button><button class="tk-t" onclick="editItem('tasks','${x.id}')"><b>${E(x.title)}</b><small>${x.doneDate?qlDay(x.doneDate):''}</small></button><span class="tk-x">+${taskXP(x)}</span></div>`).join('')||'<p class="text-dim">Finished tasks land here.</p>';$('#task-done-n').textContent=dn.length;
  renderQuests();
}
// 5, 10, 15, 20, 30, 50, then round again
function taskPts(id){const t=DB.tasks.find(x=>x.id===id),S=[5,10,15,20,30,50],i=S.findIndex(v=>v>taskXP(t));t.xp=i<0?5:S[i];saveDB();renderTasks();}
function toggleTask(id){const t=DB.tasks.find(x=>x.id===id);if(!t)return;t.done=!t.done;if(t.done){t.doneDate=today();xpFly(taskXP(t));Scene.lift(6);}else delete t.doneDate;saveDB();renderTasks();renderDashboard();}
function addTask(){
  const i=$('#task-title'),title=i.value.trim();if(!title){toast('Write the task first','bad');return;}
  const x=$('#task-xp').value;DB.tasks.push({id:uid(),title,cat:$('#task-cat').value,priority:$('#task-priority').value,done:false,date:today(),due:$('#task-due').value,...(x?{xp:Math.max(0,+x)}:{})});i.value='';saveDB();renderTasks();renderDashboard();toast('Task added','good');
}

// ── One prompt, a whole plan ───────────────────────────────────
let plan=[],planBusy=false;
async function planAsk(text){
  text=(text||'').trim();if(!text){$('#plan-in').focus();return;}if(planBusy)return;
  if(!$('#page-tasks.active'))navigate('tasks');$('#plan-in').value=text;planBusy=true;const b=$('#plan-go');b.disabled=true;b.textContent='Planning…';
  $('#plan-out').innerHTML='<div class="plan-wait"><i></i><i></i><i></i></div>';
  const cats=[...$('#task-cat').options].map(o=>o.value),wd=new Date().toLocaleDateString('en-IN',{weekday:'long'});
  try{
    const q=`Turn the request below into a practical to-do plan. Today is ${wd}, ${today()}. Reply with ONLY a JSON array of 3 to 12 objects and nothing else. Each object: {"type":"task" or "habit" or "quest","title":"short, starts with a verb, under 70 characters","due":"YYYY-MM-DD or empty","priority":"high|medium|low","cat":"${cats.join('|')}","minutes":number,"points":5 to 50}. Use "task" for one-time steps with realistic dates spread out from today, "habit" for something to keep daily, and "quest" only when the request asks for daily quests or daily points. Harder items get more points. If the request lists its own items, keep every one of them and do not add others.\nREQUEST: ${text}`;
    const r=await fetch(MOMMO_FN_URL,{method:'POST',headers:await fnHeaders(),body:JSON.stringify({question:q,context:{},history:[]})}),d=await r.json();if(!d.answer)throw new Error(d.error||'No answer');
    const a=JSON.parse(d.answer.slice(d.answer.indexOf('['),d.answer.lastIndexOf(']')+1));
    plan=a.filter(x=>x&&x.title).slice(0,14).map(x=>({on:true,type:['habit','quest'].includes(x.type)?x.type:'task',title:String(x.title).slice(0,90),due:/^\d{4}-\d\d-\d\d$/.test(x.due||'')&&x.due>=today()?x.due:'',priority:['high','medium','low'].includes(x.priority)?x.priority:'medium',cat:cats.includes(x.cat)?x.cat:'personal',est:Math.max(0,Math.min(600,Math.round(+x.minutes)||0)),xp:Math.max(5,Math.min(50,Math.round(+x.points/5)*5||10))}));
    if(!plan.length)throw new Error('empty');planNote='';
  }catch(e){ // no AI right now: split the text into tasks instead
    plan=text.split(/\n|;|,|\band then\b|\bthen\b/i).map(x=>x.trim()).filter(x=>x.length>2).slice(0,14).map(x=>{let due='';const tm=x.match(/\btomorrow\b/i),td=x.match(/\btoday\b/i);if(tm){due=dayAt(today(),1);x=x.replace(tm[0],'');}else if(td){due=today();x=x.replace(td[0],'');}return{on:true,type:'task',title:qlClean(x),due,priority:'medium',cat:'personal',est:0,xp:10};});planNote='Mommo is busy, so this is your text split into tasks. Try again in a minute for a full plan.';
  }
  planBusy=false;b.disabled=false;b.textContent='Make a plan';renderPlan();
}
let planNote='';
function renderPlan(){
  const el=$('#plan-out');if(!plan.length){el.innerHTML='';return;}const l=plan.filter(p=>p.on);
  el.innerHTML=(planNote?`<p class="note">${planNote}</p>`:'')+plan.map((p,i)=>`<div class="pl ${p.on?'':'off'}" style="--i:${i}"><button class="tk-c ${p.on?'on':''}" aria-pressed="${p.on}" aria-label="Include" onclick="plan[${i}].on=!plan[${i}].on;renderPlan()">${ico('check')}</button><input value="${E(p.title)}" aria-label="Title" onchange="plan[${i}].title=this.value"/><select aria-label="Type" onchange="plan[${i}].type=this.value;renderPlan()">${[['task','Task'],['habit','Habit'],['quest','Daily quest']].map(o=>`<option value="${o[0]}" ${p.type===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select>${p.type==='task'?`<input type="date" aria-label="Due" value="${p.due}" onchange="plan[${i}].due=this.value"/>`:'<span class="text-dim">Daily</span>'}${p.type==='habit'?'<span></span>':`<div class="step"><button aria-label="Fewer points" onclick="plan[${i}].xp=Math.max(0,plan[${i}].xp-5);renderPlan()">−</button><b>${p.xp}</b><button aria-label="More points" onclick="plan[${i}].xp+=5;renderPlan()">+</button></div>`}</div>`).join('')+
    `<div class="flex gap8 mt16 flex-wrap items-center"><button class="btn btn-amber" ${l.length?'':'disabled'} onclick="planAdd()">Add ${l.length} to my board</button><button class="btn btn-outline" onclick="plan=[];renderPlan()">Discard</button><span class="text-dim">${total(l.filter(p=>p.type!=='habit'),p=>p.xp)} points in this plan</span></div>`;
}
function planAdd(){
  const l=plan.filter(p=>p.on&&p.title.trim()),ids=[],c=Q(),pool=c.pool;
  l.forEach(p=>{const id=uid();ids.push(id);if(p.type==='habit')DB.habits.push({id,name:p.title,log:[]});else if(p.type==='quest')c.list.push({id,kind:'manual',name:p.title,xp:p.xp,n:0,days:'0123456',on:true});else DB.tasks.push({id,title:p.title,cat:p.cat,priority:p.priority,done:false,date:today(),due:p.due,est:p.est,xp:p.xp});});
  if(given()>c.pool)c.pool=given();plan=[];planNote='';$('#plan-in').value='';saveDB();renderPlan();renderTasks();renderHabits();renderDashboard();Scene.lift(8);
  toast(l.length+' added. They are on your dashboard too.','good');const u=document.createElement('button');u.textContent='Undo';u.onclick=()=>{DB.tasks=DB.tasks.filter(x=>!ids.includes(x.id));DB.habits=DB.habits.filter(x=>!ids.includes(x.id));c.list=c.list.filter(x=>!ids.includes(x.id));c.pool=pool;saveDB();renderTasks();renderHabits();renderDashboard();toast('Plan removed','info');};$('#toast').appendChild(u);
}
function goQuests(){navigate('tasks');$('#q-desk').scrollIntoView({block:'start',behavior:'smooth'});}
