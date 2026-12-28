// ═══════════════════════════════════════════════════════════════
// MOMMO — AI life coach (Gemini via Supabase edge function)
// ═══════════════════════════════════════════════════════════════
const MOMMO_FN_URL=SUPA_URL+'/functions/v1/ask-mommo';
let mommoBusy=false;

// Strip markdown so plain-text chat doesn't show literal ** * # ` symbols
function cleanMommoText(s){
  return String(s||'')
    .replace(/\*\*/g,'').replace(/__/g,'')
    .replace(/(^|\s)\*(?=\S)/g,'$1').replace(/\*/g,'')
    .replace(/`/g,'')
    .replace(/^#{1,6}\s+/gm,'')
    .trim();
}
function getMommoHistory(){try{return JSON.parse(localStorage.getItem('lifeos_mommo'))||[];}catch(e){return[];}}
function saveMommoHistory(h){localStorage.setItem('lifeos_mommo',JSON.stringify(h.slice(-40)));}

// ── Compact data snapshot sent to Mommo ────────────────────────
function buildMommoContext(){
  const now=new Date();const mPfx=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  const t=today();
  const wa=daysAgo(7);const waStr=wa.getFullYear()+'-'+String(wa.getMonth()+1).padStart(2,'0')+'-'+String(wa.getDate()).padStart(2,'0');
  const wa30=daysAgo(30);const wa30Str=wa30.getFullYear()+'-'+String(wa30.getMonth()+1).padStart(2,'0')+'-'+String(wa30.getDate()).padStart(2,'0');
  const cap=(arr,n)=>Array.isArray(arr)?arr.slice(-n):[];
  const sum=(arr,f)=>arr.reduce((a,x)=>a+(f?f(x):x),0);

  // ── FINANCE ────────────────────────────────────────────────
  const me=DB.expenses.filter(e=>e.date&&e.date.startsWith(mPfx));
  const monthSpent=sum(me,e=>e.amount);
  const monthWaste=sum(me.filter(e=>e.tag==='Waste'),e=>e.amount);
  const monthInc=sum(DB.income.filter(i=>i.date&&i.date.startsWith(mPfx)),i=>i.amount);
  const todaySpent=sum(DB.expenses.filter(e=>e.date===t),e=>e.amount);
  const dailyBudget=(typeof getDailyBudget==='function')?getDailyBudget():(DB.settings.dailyBudget||0);
  const catAllTime={};DB.expenses.forEach(e=>{catAllTime[e.cat||'Other']=(catAllTime[e.cat||'Other']||0)+e.amount;});
  const incomeByType={};DB.income.forEach(i=>{incomeByType[i.type||'other']=(incomeByType[i.type||'other']||0)+i.amount;});

  // 12-month income/expense/savings + WFO history
  const monthlyHistory=[];
  for(let i=11;i>=0;i--){
    const d=new Date(now.getFullYear(),now.getMonth()-i,1);
    const pfx=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
    const inc=sum(DB.income.filter(x=>x.date&&x.date.startsWith(pfx)),x=>x.amount);
    const exp=sum(DB.expenses.filter(x=>x.date&&x.date.startsWith(pfx)),x=>x.amount);
    const wasteM=sum(DB.expenses.filter(x=>x.date&&x.date.startsWith(pfx)&&x.tag==='Waste'),x=>x.amount);
    const att=Object.entries(DB.corpAttendance||{}).filter(([dd])=>dd.startsWith(pfx));
    const wfoM=att.filter(([,v])=>(v.type||v)==='wfo').length;
    const studyM=sum(DB.studyLog.filter(s=>s.date&&s.date.startsWith(pfx)),s=>s.hrs);
    if(inc||exp||wfoM||studyM)monthlyHistory.push({month:pfx,income:inc,expense:exp,savings:inc-exp,waste:wasteM,wfoDays:wfoM,studyHrs:Math.round(studyM*10)/10});
  }

  // ── HEALTH SCORE ───────────────────────────────────────────
  let health=null;try{if(typeof computeHealthScore==='function'){const h=computeHealthScore();health={score:h.score,pillars:h.pillars.map(p=>({name:p.label,pts:p.pts,max:p.max,detail:p.detail}))};}}catch(e){}

  // ── CORPORATE ──────────────────────────────────────────────
  const attThis=Object.entries(DB.corpAttendance||{}).filter(([d])=>d.startsWith(mPfx));
  const corp={
    thisMonth:{wfo:attThis.filter(([,v])=>(v.type||v)==='wfo').length,wfh:attThis.filter(([,v])=>(v.type||v)==='wfh').length,leave:attThis.filter(([,v])=>{const x=v.type||v;return x==='leave'||x==='holiday';}).length,
      officeMins:sum(attThis.filter(([,v])=>(v.type||v)==='wfo'),([,v])=>v.mins!=null?v.mins:(v.hrs||0)*60)},
    workLogs:{total:DB.corpLogs.length,completed:DB.corpLogs.filter(l=>l.status==='completed').length,pending:DB.corpLogs.filter(l=>l.status==='pending').length,notDone:DB.corpLogs.filter(l=>l.status==='not-completed').length},
    recentWorkLogs:cap(DB.corpLogs,20).map(l=>({date:l.date,text:l.text,by:l.by,priority:l.priority,status:l.status})),
  };

  // ── SKILLS & LEARNING ──────────────────────────────────────
  const studyByTopic={};DB.studyLog.forEach(s=>{studyByTopic[s.topic||'?']=(studyByTopic[s.topic||'?']||0)+s.hrs;});
  const learning={
    weekHours:Math.round(sum(DB.studyLog.filter(s=>s.date&&s.date>=waStr),s=>s.hrs)*10)/10,
    weeklyGoal:15,
    totalHours:Math.round(sum(DB.studyLog,s=>s.hrs)*10)/10,
    hoursByTopic:studyByTopic,
    skills:DB.skills.map(s=>({name:s.name,done:s.comp,total:s.total,pct:s.total?Math.round(s.comp/s.total*100):0,mastered:s.comp>=s.total})),
    lastStudied:cap(DB.studyLog,1).map(s=>({date:s.date,topic:s.topic,hrs:s.hrs}))[0]||null,
  };

  // ── TASKS & HABITS ─────────────────────────────────────────
  const tasks={
    pending:DB.tasks.filter(x=>!x.done).length,
    completed:DB.tasks.filter(x=>x.done).length,
    pendingList:DB.tasks.filter(x=>!x.done).slice(0,25).map(x=>({title:x.title,cat:x.cat,priority:x.priority,date:x.date})),
    habits:DB.habits.map(h=>({name:h.name,doneToday:(h.log||[]).includes(t),streak:(typeof calcStreak==='function'?calcStreak(h.log||[]):0),last30:(h.log||[]).filter(d=>d>=wa30Str).length})),
  };

  // ── INVINCIBLES (with payment history) ─────────────────────
  const invincibles={
    totalLeft:sum(DB.debts.filter(d=>d.paid<d.total),d=>d.total-d.paid),
    monthlyEMI:sum(DB.debts.filter(d=>d.paid<d.total),d=>d.emi),
    list:DB.debts.map(d=>({name:d.label,total:d.total,paid:d.paid,left:Math.max(0,d.total-d.paid),emi:d.emi,done:d.paid>=d.total,completedDate:d.completedDate||null,payments:cap(d.emiLog,30)})),
  };

  // ── CREDIT + INVEST ────────────────────────────────────────
  const credit={
    investments:(DB.investments||[]).map(x=>({name:x.name||x.type,amount:x.amount,type:x.type,date:x.date})),
    totalInvested:sum(DB.investments||[],x=>x.amount||0),
    cibilHistory:cap(DB.cibilHistory,12),
    latestCibil:cap(DB.cibilHistory,1)[0]||null,
  };

  // ── INCOME & TEACHING ──────────────────────────────────────
  const teaching={
    students:DB.students.map(s=>({name:s.name,batch:s.batch,fee:s.fee,paid:s.paid})),
    studentsUnpaid:DB.students.filter(s=>!s.paid).length,
    feesDue:sum(DB.students.filter(s=>!s.paid),s=>s.fee),
    courses:(DB.courses||[]).map(c=>({name:c.name,lessons:(c.lessons||[]).length})),
    splits:(DB.splits||[]).map(s=>({person:s.person,amount:s.amount,reason:s.reason,received:s.received,date:s.date})),
    splitsOutstanding:sum((DB.splits||[]).filter(s=>!s.received),s=>s.amount),
    sideGoal:DB.settings.sideGoal||10000,
  };

  // ── GOALS & FAMILY ─────────────────────────────────────────
  const goals={
    list:DB.goals.map(g=>({name:g.name,target:g.target,saved:g.saved,pct:g.target?Math.round(g.saved/g.target*100):0,date:g.date})),
    family:(DB.familySupport||[]).map(f=>({name:f.name,monthly:f.amount,lastPaid:f.lastPaid||null})),
  };

  // ── FITNESS (present + history) ────────────────────────────
  const gym=DB.gym||{};
  const todayMeals=(gym.meals||[]).filter(m=>m.date===t);
  const last30Workouts=(gym.workouts||[]).filter(w=>w.date>=wa30Str);
  const muscleVol={};last30Workouts.forEach(w=>{muscleVol[w.muscle||'?']=(muscleVol[w.muscle||'?']||0)+(w.sets*w.reps*(w.weight||1));});
  const weightsSorted=[...(gym.weights||[])].sort((a,b)=>a.date.localeCompare(b.date));
  const fitness={
    today:{calories:sum(todayMeals,m=>m.calories||0),protein:sum(todayMeals,m=>m.protein||0),water:(gym.water||{})[t]||0,meals:todayMeals.map(m=>({name:m.name,type:m.type,cal:m.calories,protein:m.protein})),workouts:(gym.workouts||[]).filter(w=>w.date===t).map(w=>({name:w.name,muscle:w.muscle,sets:w.sets,reps:w.reps,weight:w.weight}))},
    targets:gym.targets,
    workoutDaysThisWeek:new Set((gym.workouts||[]).filter(w=>w.date>=waStr).map(w=>w.date)).size,
    workoutDaysLast30:new Set(last30Workouts.map(w=>w.date)).size,
    volumeByMuscleLast30:muscleVol,
    currentWeight:weightsSorted.length?weightsSorted[weightsSorted.length-1].kg:null,
    weightHistory:cap(weightsSorted,20),
    supplements:(gym.supps||[]).map(s=>s.name),
  };

  // ── LIFEFEED (recent journal) ──────────────────────────────
  const lifefeed={
    totalPosts:(DB.posts||[]).length,
    recent:cap(DB.posts,15).map(p=>({date:p.date,tag:p.tag,text:(p.text||'').slice(0,200)})),
  };

  // ── MONTHLY PLANNER ────────────────────────────────────────
  const plans=Object.entries(DB.plans||{}).map(([m,p])=>({month:m,plannedIncome:sum(p.income||[],i=>i.amount),plannedExpense:sum(p.expenses||[],e=>e.amount),itemsDone:(p.expenses||[]).filter(e=>e.done).length+(p.income||[]).filter(i=>i.done).length}));

  return {
    today:t,
    settings:{balance:DB.settings.balance||0,monthlyBudget:DB.settings.budget||0,dailyBudget,sideGoal:DB.settings.sideGoal||10000},
    finance:{balance:DB.settings.balance||0,monthIncome:monthInc,monthSpent,monthWaste,todaySpent,dailyBudget,monthlyBudget:DB.settings.budget||0,
      allTimeIncome:sum(DB.income,i=>i.amount),allTimeSpent:sum(DB.expenses,e=>e.amount),
      ytdIncome:sum(DB.income.filter(i=>i.date&&i.date.startsWith(now.getFullYear()+'-')),i=>i.amount),
      incomeByTypeAllTime:incomeByType,spendByCategoryAllTime:catAllTime,
      recentExpenses:cap(DB.expenses,40).map(e=>({date:e.date,amount:e.amount,cat:e.cat,tag:e.tag,desc:e.desc}))},
    monthlyHistory,
    health,
    corporate:corp,
    learning,
    tasks,
    invincibles,
    credit,
    teaching,
    goals,
    fitness,
    lifefeed,
    planner:plans,
  };
}

// ── UI ─────────────────────────────────────────────────────────
function mommoBubble(role,text){
  const wrap=document.createElement('div');
  wrap.style.cssText='display:flex;gap:8px;align-items:flex-start;'+(role==='user'?'flex-direction:row-reverse':'');
  const av=document.createElement('div');av.className=role==='user'?'mommo-you':'mommo-mark sm';av.innerHTML=role==='user'?'C':'<svg class="ico"><use href="#i-sparkles"/></svg>';
  const b=document.createElement('div');
  b.style.cssText='max-width:80%;padding:10px 14px;border-radius:12px;font-size:13px;line-height:1.55;white-space:pre-wrap;word-break:break-word;'+(role==='user'
    ?'background:var(--bg4);border:1px solid var(--border2);border-top-right-radius:3px'
    :'background:rgba(233,196,106,.08);border:1px solid rgba(233,196,106,.25);border-top-left-radius:3px;color:var(--text)');
  b.textContent=text;
  wrap.appendChild(av);wrap.appendChild(b);
  return {wrap,b};
}
// How long he will wait for the best model before the quick one answers
const mommoWait=()=>DB.settings.mommoWait||30;
function mommoWaitSet(v){DB.settings.mommoWait=+v;saveDB();toast(+v>10?'Mommo waits up to '+v+' seconds for the best model':'Quick answers, about 10 seconds','info');}
// Which model answered, and how long it took
const mommoVia=(m,ms)=>m?String(m).replace(/-/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase())+', '+Math.max(1,Math.round(ms/1000))+'s':'';
function mommoTag(b,via){if(!b||!via)return;const s=document.createElement('small');s.className='mm-via';s.textContent=via;b.after(s);}
function appendMommo(role,text){
  const chat=$('#mommo-chat');if(!chat)return null;
  const {wrap,b}=mommoBubble(role,text);chat.appendChild(wrap);mommoEnd();return b;
}
function renderMommo(){
  const chat=$('#mommo-chat');if(!chat)return;
  chat.innerHTML='';$('#mm-wait').value=mommoWait();agBadge();
  const hist=getMommoHistory();
  if(!hist.length){
    appendMommo('mommo',"Hey, I’m Mommo. I can see your money, study, work, goals and fitness. Ask me anything, tell me what to do, like “fix the rest of my month”, or log your day in one line: “studied Python 2h, office 10 to 7, tea 30”. I always check with you before I change something.");
  } else {
    hist.forEach(m=>{const b=appendMommo(m.role,m.text);mommoTag(b,m.via);agShow(b,m.act);});
  }
  setTimeout(mommoEnd,30);
}
// Keep the newest message in view, just above the box you type in
function mommoEnd(){
  const c=$('#content'),i=$('#mommo-input');if(!$('#page-mommo.active')||!c)return;
  if(document.body.classList.contains('kb'))c.scrollTop+=i.getBoundingClientRect().top-Math.max(innerHeight,document.body.offsetHeight)*.4;else c.scrollTop=c.scrollHeight;
}
function clearMommo(){localStorage.removeItem('lifeos_mommo');renderMommo();toast('Chat cleared','info');}

// ── Dashboard quick "Mommo's Take" (cached once per day) ───────
function renderDashMommo(){
  const el=$('#dash-mommo-text');if(!el)return;
  const t=today();
  // prune stale day-caches
  try{Object.keys(localStorage).forEach(k=>{if(k.indexOf('mommo_dash3_')===0&&k!=='mommo_dash3_'+t)localStorage.removeItem(k);});}catch(e){}
  const cached=localStorage.getItem('mommo_dash3_'+t);
  if(cached){el.textContent=mask(cached);return;}
  if(!dashMommoBusy)fetchDashMommo();
}
let dashMommoBusy=false;
async function fetchDashMommo(){
  const el=$('#dash-mommo-text');if(!el)return;
  dashMommoBusy=true;el.textContent='Mommo is reading your day…';
  try{
    const res=await fetch(MOMMO_FN_URL,{
      method:'POST',
      headers:await fnHeaders(),
      body:JSON.stringify({question:'In 2 punchy sentences, give me one witty, useful take on how my day, work, study or goals are going, with one real number. Never mention loans, EMIs, lenders or commitments, because this shows on a screen other people can see.',context:safeContext(),history:[]})
    });
    const data=await res.json();
    if(data.answer){const ans=mask(cleanMommoText(data.answer));el.textContent=ans;try{localStorage.setItem('mommo_dash3_'+today(),ans);}catch(e){}}
    else{el.textContent=_isTransient(data.error)?'Mommo is resting for a minute. Tap the arrow to try again.':'Mommo could not answer just now.';}
  }catch(e){
    el.textContent='Mommo is offline right now.';
  }
  dashMommoBusy=false;
}
function refreshDashMommo(){localStorage.removeItem('mommo_dash3_'+today());fetchDashMommo();}

const _sleep=ms=>new Promise(r=>setTimeout(r,ms));
function _isTransient(err){return /quota|rate.?limit|high demand|temporarily|overloaded|try again|retry in|exhausted|unavailable|429|503|500/i.test(err||'');}

async function askMommo(){
  const inp=$('#mommo-input');const q=(inp&&inp.value||'').trim();
  if(!q||mommoBusy)return;
  if(inp)inp.value='';
  const prior=getMommoHistory();
  const h1=[...prior,{role:'user',text:q}];saveMommoHistory(h1);
  appendMommo('user',q);
  const fast=agQuick(q);if(fast){
    const act={id:uid(),day:today(),st:'new',items:fast},text='Here is what I understood. Check it, then approve.',b=appendMommo('mommo',text);
    mommoTag(b,'Instant, no AI used');agShow(b,act);mommoEnd();saveMommoHistory([...h1,{role:'mommo',text,via:'Instant, no AI used',act}]);return;
  }
  mommoBusy=true;const sb=$('#mommo-send');if(sb){sb.disabled=true;sb.textContent='…';}
  const typing=appendMommo('mommo','💭 thinking…'),t0=Date.now();
  const look=JSON.parse(mask(JSON.stringify(buildLookup(q,prior))));
  const payload={question:mask(q)+AG_HOW,context:agSlim({lookup:look,canChange:JSON.parse(mask(JSON.stringify(agContext()))),...safeContext()},q),history:prior.slice(-8).map(m=>({role:m.role,text:mask(m.text+agMemory(m))})),wait:mommoWait()};
  const tick=setInterval(()=>{const n=Math.round((Date.now()-t0)/1000);if(typing&&/^💭/.test(typing.textContent)&&n>2)typing.textContent='💭 thinking… '+n+'s'+(n>10?', waiting for the best model':'');},1000);
  let answer='',via='',act=null;
  try{
    let attempt=0,lost=0;
    while(true){
      let data;
      try{
        const res=await fetch(MOMMO_FN_URL,{method:'POST',headers:await fnHeaders(),body:JSON.stringify(payload)});
        data=await res.json();
      }catch(netErr){data={error:'network: '+netErr.message};}
      if(data.answer){const T=agTake(data.answer);if(T.acts.length)act={id:uid(),day:today(),st:'new',items:T.acts};answer=cleanMommoText(T.text)||(act?'Here is what I suggest.':'');if(T.tried&&!act)answer+=(answer?'\n\n':'')+'I could not find a step to take here. It may already be in place. Try telling me one clear thing to change.';via=mommoVia(data.model,Date.now()-t0);break;}
      const err=data.error||'';
      // The reply got lost on the way, often because the phone paused the app. Wait until he is back, then ask once more.
      if(/^network/.test(err)&&lost<2){
        lost++;if(typing)typing.textContent='Lost the connection, asking again…';
        while(document.hidden)await _sleep(400);await _sleep(1200);continue;
      }
      // Auto-retry transient rate-limit / overload errors (up to 2 times)
      if(_isTransient(err)&&attempt<2){
        attempt++;
        const m=err.match(/retry in ([\d.]+)/i);
        let wait=m?Math.ceil(parseFloat(m[1])):15; if(wait>45)wait=45; if(wait<5)wait=5;
        for(let s=wait;s>0;s--){ if(typing)typing.textContent='⏳ Mommo hit the free-tier limit — auto-retrying in '+s+'s… (attempt '+attempt+'/2)'; await _sleep(1000); }
        if(typing)typing.textContent='💭 thinking…';
        continue;
      }
      // Give up — friendly message
      const own=agAsk(q)?'':lookupAnswer(q,look);
      if(own){answer=own;via='Worked out by the app, the AI was busy';}
      else if(/^network/.test(err))answer='⚠️ The connection dropped before my answer arrived. Keep the app open and ask again.';
      else if(_isTransient(err)) answer='😮‍💨 Mommo is rate-limited on the free tier right now. Wait ~30–60s and ask again.';
      else answer=cleanMommoText(err||'Hmm, no response. Check the ask-mommo edge function.');
      break;
    }
  }catch(e){
    answer='⚠️ Could not reach Mommo. Check your connection and try again.';
  }
  clearInterval(tick);if(typing){typing.textContent=answer;mommoTag(typing,via);agShow(typing,act);}mommoEnd();
  // Only save real answers to history (not transient error notices)
  if(answer && !answer.startsWith('😮')&&!answer.startsWith('⚠️')){const h2=[...h1,{role:'mommo',text:answer,...(via?{via}:{}),...(act?{act}:{})}];saveMommoHistory(h2);}
  mommoBusy=false;const s2=$('#mommo-send');if(s2){s2.disabled=false;s2.textContent='Ask';}
}
