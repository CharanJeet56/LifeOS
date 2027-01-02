// ═══════════════════════════════════════════════════════════════
// DASHBOARD — next moves, rank, quests, the year at a glance
// ═══════════════════════════════════════════════════════════════
const RANKS=[[0,'Commoner'],[400,'Squire'],[1200,'Knight'],[2600,'Baron'],[4800,'Viscount'],[8000,'Count'],[12500,'Duke'],[19000,'Prince'],[28000,'King'],[42000,'Emperor']];
const DASH=[['stage','The court and headlines',8],['hero','Money, facts and news',4],['desk','Mommo’s desk and missions',12],['pulse','This week in numbers',12],['quests','Rank and quests',4],['house','LifeGram debate',4],['tasks','Today’s tasks',4],['moves','Your next moves',12],['score','Life Health Score',8],['insights','Smart insights',4],['upcoming','Coming up',4],['mommo','Mommo’s take',4],['habits','Habits this week',4],['stats','Quick numbers',12],['tapestry','Your year',12],['memory','On this day',12],['carousel','Stats carousel',12],['wrapped','Wrapped',12]];
function dashCfg(){const d=DB.settings.dash||(DB.settings.dash={});if(d.v!==2){d.v=2;d.order=[];d.off=[...new Set([...(d.off||[]),'carousel','stats'])];}d.order=(d.order||[]).filter(k=>DASH.some(x=>x[0]===k));DASH.forEach((x,i)=>{if(!d.order.includes(x[0]))d.order.splice(i?d.order.indexOf(DASH[i-1][0])+1:0,0,x[0]);});return d;}
function buildDash(){
  const pg=$('#page-dashboard'),g=document.createElement('div');g.id='dash';const put=(k,el,cls='card')=>{if(typeof el==='string'){const d=document.createElement('section');d.className=cls;d.innerHTML=el;el=d;}el.dataset.dash=k;el.style.setProperty('--w',DASH.find(x=>x[0]===k)[2]);el.classList.remove('mb14','mt14');g.appendChild(el);};
  const head=(t,b='')=>`<div class="dash-head"><h2>${t}</h2>${b}</div>`,tl=$('#d-tasks-list').closest('.card'),ins=$('#d-insights').closest('.card'),hb=$('#d-habits-row').closest('.card'),stats=$('#d-spent').closest('.grid4');
  const sg=document.createElement('section');mountStage(sg);put('stage',sg,'');put('hero',mountDeck($('#page-dashboard .ql-hero')),'');put('desk','<div id="ph-ask" hidden></div><div id="desk"></div>');put('pulse','<div id="pulse"></div>','pulse-wrap');
  put('moves','<div id="moves"></div>','moves-wrap');
  put('score',$('#health-score-card'));
  put('quests','<div id="rank"></div><div id="quests"></div><button class="link" onclick="goQuests()">Edit quests and points</button>');
  put('upcoming',head('Coming up',`<button class="link" onclick="navigate('autopilot')">Autopilot</button>`)+'<div id="d-up"></div>');
  put('house',head('The debate',`<button class="link" onclick="navigate('lifegram')">Enter</button>`)+'<div id="d-house"></div>');
  put('mommo',$('#dash-mommo'));put('stats',stats);
  put('tapestry',head('Your year','<div class="tap-key">Quiet<i></i><i></i><i></i><i></i><i></i>Full</div>')+'<div id="tapestry"></div>');
  tl.innerHTML=head('Tasks',`<button class="link" onclick="navigate('tasks')">Open board</button>`)+`<form class="dash-plan" onsubmit="event.preventDefault();planAsk(this.q.value);this.reset()"><input name="q" aria-label="Plan with one prompt" placeholder="Tell me a goal, I’ll plan it"/><button class="btn btn-amber btn-sm">Plan</button></form><div id="d-tasks-list"></div>`;put('tasks',tl);hb.innerHTML=head('Habits this week',`<button class="link" onclick="navigate('tasks')">Edit</button>`)+'<div id="d-habits-row" hidden></div><div id="d-habits"></div>';put('habits',hb);put('insights',ins);
  put('memory',head('On this day')+'<div id="d-memory"></div>');put('carousel',$('#dash-carousel'));put('wrapped','<div id="d-wrapped"></div>','');
  pg.innerHTML='';pg.appendChild(g);
  const f=document.createElement('button');f.className='btn btn-outline';f.style.margin='20px auto';f.style.display='block';f.textContent='Customise dashboard';f.onclick=editDash;pg.appendChild(f);
  applyDash();
}
function applyDash(){const d=dashCfg(),g=$('#dash');d.order.forEach(k=>{const e=g.querySelector(`[data-dash="${k}"]`);if(e){g.appendChild(e);e.hidden=d.off.includes(k);}});}
function editDash(){
  const d=dashCfg();openModal('Customise dashboard','<p class="text-dim mb16">Untick what you don’t need. Use the arrows to change the order.</p>'+d.order.map((k,i)=>`<div class="bill-row"><label class="ed-check" style="flex:1"><input type="checkbox" ${d.off.includes(k)?'':'checked'} onchange="dashToggle('${k}',this.checked)"/><span>${DASH.find(x=>x[0]===k)[1]}</span></label><button class="btn btn-outline btn-xs" aria-label="Up" ${i?'':'disabled'} onclick="dashMove(${i},-1)">↑</button><button class="btn btn-outline btn-xs" aria-label="Down" ${i<d.order.length-1?'':'disabled'} onclick="dashMove(${i},1)">↓</button></div>`).join(''));
}
function dashToggle(k,on){const d=dashCfg();d.off=d.off.filter(x=>x!==k);if(!on)d.off.push(k);saveDB();applyDash();if(on)renderDashboard();}
function dashMove(i,n){const o=dashCfg().order;[o[i],o[i+n]]=[o[i+n],o[i]];saveDB();applyDash();const s=$('#modal').scrollTop;editDash();$('#modal').scrollTop=s;}

// ── What a day was worth ───────────────────────────────────────
function dayIndex(){
  const m={},g=d=>m[d]||(m[d]={ex:0,n:0,st:0,hb:0,tk:0,wo:0,at:'',ps:0,rt:0});
  DB.expenses.forEach(e=>{if(e.date&&!e.auto){const x=g(e.date);x.ex+=e.amount;x.n++;}});(DB.noSpendDays||[]).forEach(d=>g(d).n=g(d).n||1);
  DB.studyLog.forEach(s=>s.date&&(g(s.date).st+=s.hrs));DB.habits.forEach(h=>(h.log||[]).forEach(d=>g(d).hb++));
  DB.tasks.forEach(t=>t.done&&t.doneDate&&g(t.doneDate).tk++);(DB.gym.workouts||[]).forEach(w=>w.date&&(g(w.date).wo=1));
  Object.entries(DB.corpAttendance).forEach(([d,v])=>g(d).at=attType(v));DB.posts.forEach(p=>p.date&&(g(p.date).ps++));
  const w=DB.work;if(w&&w.days)Object.entries(w.days).forEach(([d,x])=>{const n=Object.values(x.v||{}).filter(Boolean).length;if(n)g(d).rt=n;});
  return m;
}
const dayXP=(x,lim)=>(x.n?5:0)+(x.n&&lim&&x.ex<=lim?10:0)+Math.round(Math.min(x.st,12)*20)+x.hb*10+Math.min(x.tk,10)*15+(x.wo?25:0)+(['wfo','wfh'].includes(x.at)?5:0)+Math.min(x.ps,3)*5+x.rt*5;
const dayLevel=x=>!x?0:(x.n?1:0)+(x.st?1:0)+(x.hb?1:0)+(x.tk||x.rt?1:0)+(x.wo||x.ps?1:0);
function royalStats(){
  const ix=dayIndex(),lim=getDailyBudget(),pay=total(DB.debts,d=>(d.emiLog||[]).filter(e=>!e.inBase).length)*30,law=((DB.lifegram.world||{}).kept||0)*40;let xp=pay+law;
  questSettle(ix);const c=Q();Object.entries(ix).forEach(([d,x])=>{if(d<c.since)xp+=dayXP(x,lim);});Object.values(c.log).forEach(o=>Object.values(o).forEach(v=>xp+=v));xp+=total(DB.tasks.filter(t=>t.done&&t.doneDate>=c.since),taskXP);
  let i=RANKS.length-1;while(i&&xp<RANKS[i][0])i--;
  let streak=0;for(let k=0,d=today();k<400;k++,d=dayAt(d,-1)){if(dayLevel(ix[d])>0)streak++;else if(k)break;}
  return{ix,lim,xp,rank:RANKS[i][1],i,from:RANKS[i][0],next:RANKS[i+1],streak,todayXP:questDayXP(today(),ix[today()])};
}
// ── The three most useful things to do right now ───────────────
function nextMoves(){
  const o=[],t=today(),h=new Date().getHours(),wd=new Date().getDay()%6,add=(p,icn,ti,su,b,go)=>o.push({p,icn,ti,su,b,go});
  const mt=mtLast();if(mt&&mt.call&&mt.call.st==='wait')add(99,'messages-square','The House wants an answer from you',mt.call.topic+', '+mtWhen(mt),'Answer them',`mtOpen('${mt.id}')`);else if(mt&&!mt.seen&&daysBetween(mt.day,t)<4)add(88,'messages-square','The cabinet met '+qlDay(mt.day).toLowerCase(),mt.title,'Read it',`mtOpen('${mt.id}')`);
  ruList().filter(r=>r.on!==false&&r.note&&r.note.d===t).forEach(r=>add(93,'flame',r.note.t,'Your rule “'+r.name+'”','Got it',`ruSeen('${r.id}')`));
  const late=DB.tasks.filter(x=>!x.done&&x.due&&x.due<=t).sort((a,b)=>a.due.localeCompare(b.due))[0],hi=DB.tasks.find(x=>!x.done&&x.priority==='high');
  if(late)add(95,'list-checks',late.title,late.due===t?'Due today':'Was due '+qlDay(late.due),'Mark done',`toggleTask('${late.id}');renderDashboard()`);
  else if(hi)add(70,'list-checks',hi.title,'Your top priority','Mark done',`toggleTask('${hi.id}');renderDashboard()`);
  const due=upcoming(3).find(u=>u.kind==='bill');if(due)add(90,'calendar-check',due.what,(due.date===t?'Today':'By '+qlDay(due.date))+(due.amt?', '+fmt(due.amt):''),'Open',`navigate('${due.go}')`);
  if(wd&&!DB.corpAttendance[t]&&!DB.shift&&h>=7&&h<20)add(85,'building-2','Start your work day','Your hours count from the first tap','Office','shiftStart(\'wfo\');renderDashboard()');
  const r=routineFor(t),d=workDay(t),left=r.filter(x=>!routineDone(x,d.v[x.id])).length;if(wd&&r.length&&left&&h>=11&&(DB.shift||DB.corpAttendance[t]))add(75,'list-checks',left+' routine item'+(left>1?'s':'')+' left','Tick them and your update writes itself','Open routine',"navigate('corporate')");
  const gaps=qlGapDays();if(gaps.length&&(!$('#desk')||(DB.settings.dash.off||[]).includes('desk')))add(gaps.length>2?80:55,'wallet','Fill in '+gaps.length+' day'+(gaps.length>1?'s':'')+' of spending',gaps.slice(0,3).map(qlDay).join(', '),'Fill in',`openQuickLog('','${gaps[0]}')`);
  if(!DB.expenses.some(e=>e.date===t&&!e.auto)&&h>=18)add(72,'wallet','What did you spend today?','Ten seconds, one line','Log it','openQuickLog()');
  const wk=total(DB.studyLog.filter(s=>s.date>ymdLocal(daysAgo(7))),s=>s.hrs);if(wk<STUDY_GOAL)add(h>=17?65:45,'graduation-cap',wk?(STUDY_GOAL-wk).toFixed(1)+' study hours to go this week':'Begin this week’s study','One hour today is worth 20 XP','Log study',"navigate('skills')");
  const hb=DB.habits.filter(x=>!(x.log||[]).includes(t));if(hb.length)add(h>=20?68:40,'target',hb[0].name,hb.length>1?'and '+(hb.length-1)+' more habit'+(hb.length>2?'s':''):'Last habit for today','Done',`toggleHabitToday('${hb[0].id}')`);
  const unp=DB.students.filter(s=>!s.paid&&s.fee);if(unp.length)add(50,'hand-coins','Collect '+fmt(total(unp,s=>s.fee)),unp.length+' student'+(unp.length>1?'s':'')+' yet to pay','See who',"navigate('income')");
  const w=DB.lifegram.world;if(w&&w.election&&!w.election.my&&elPhase(w.election)==='voting')add(70,'vote','Polls are open','Closes in '+leftText(w.election.end-Date.now()),'Vote',"lgTab='election';navigate('lifegram')");
  if(w&&w.cases){const hr=openCases().find(x=>x.st==='order');if(hr&&wd&&(DB.shift||attType(DB.corpAttendance[t])==='wfo'))add(88,'shield','Court order: go home on time','Leave by '+hrLeaveBy()+' today','See the order',"lgTab='court';navigate('lifegram')");const c=openCases().find(x=>x.st==='plea'||x.st==='verdict');if(c)add(74,'shield',c.st==='plea'?'You have a court date':'The judge is waiting',c.st==='plea'?'Tell your side before '+qlDay(c.by)+' ends':'Pay '+fmt(c.fine)+' or do a task','Go to court',"lgTab='court';navigate('lifegram')");}
  if(w&&w.budgets){const b=budFor(budNextYm());if(b&&b.st!=='passed')add(66,'wallet',monthName(b.ym)+' budget needs a vote',fmt(budTotal(b))+' for the month','Open budget',"lgTab='gov';navigate('lifegram')");}
  if(w&&w.protest&&!w.protest.promise)add(64,'flame','People are protesting','The tax money is not being used','See why',"lgTab='gov';navigate('lifegram')");
  const ow=spOpen().filter(s=>daysBetween(s.date,t)>=ctl('split.days'));if(ow.length)add(57,'hand-coins','Collect '+fmt(total(ow))+' from friends',[...new Set(ow.map(s=>s.reason).filter(Boolean))].slice(0,3).join(', ')||ow.length+' not paid yet','See who',"navigate('income');$('#split-board').scrollIntoView({block:'center'})");
  if(w&&w.purse&&purseIn()>w.purse.moved)add(58,'hand-coins','Move '+fmt(purseIn()-w.purse.moved)+' tax to the purse','Keep it in a separate account','Open purse',"lgTab='gov';navigate('lifegram')");
  return o.sort((a,b)=>b.p-a.p).slice(0,3);
}
function renderRoyalDash(){
  if(!$('#dash'))return;const s=royalStats(),t=today();
  const mv=nextMoves();$('#moves').innerHTML=mv.length?mv.map((m,i)=>`<article class="move"><span>${ico(m.icn)}</span><div><h3>${E(mask(m.ti))}</h3><p>${E(mask(m.su))}</p></div><button class="btn ${i?'btn-outline':'btn-amber'} btn-sm" data-go="${E(m.go)}">${m.b}</button></article>`).join(''):'<article class="move"><span>'+ico('crown')+'</span><div><h3>All clear, Your Majesty</h3><p>Nothing is waiting for you.</p></div></article>';
  $$('#moves [data-go]').forEach((b,i)=>b.onclick=()=>{const j=mv[i].go;new Function(j)();});
  const p=s.next?(s.xp-s.from)/(s.next[0]-s.from)*100:100;
  $('#rank').innerHTML=`<div class="rank"><div class="crest">${ico('crown')}<i>${s.i+1}</i></div><div><h2>${s.rank}</h2><p>${s.next?(s.next[0]-s.xp).toLocaleString('en-IN')+' XP to '+s.next[1]:'The highest rank'}</p></div><div class="flame">${ico('flame')}<b>${s.streak}</b></div></div>${bar(p)}`;
  $('#quests').innerHTML=questRows();questCheer(s);renderStage();renderDeck();renderDesk();renderPulse();renderWrCard();
  const up=upcoming(10);$('#d-up').innerHTML=up.length?up.slice(0,5).map(u=>upRow({...u,what:mask(u.what)})).join(''):'<p class="text-dim">Nothing in the next 10 days.</p>';
  renderHouseCard();
  // The year, one stitch per day
  const wks=innerWidth<769?18:innerWidth<1200?30:53,st=dayAt(t,-(wks*7-1)+(6-(new Date().getDay()+6)%7));let c='',lab='',pm='';
  for(let w=0;w<wks;w++){const d0=dayAt(st,w*7),mo=ymName(d0.slice(0,7),{month:'short'});lab+=`<span>${mo!==pm&&+d0.slice(8)<=7?mo:''}</span>`;pm=mo;for(let i=0;i<7;i++){const d=dayAt(d0,i),l=dayLevel(s.ix[d]);c+=d>t?'<i class="x"></i>':`<i class="l${l}${d===t?' now':''}" title="${qlDay(d)}: ${l} of 5" onclick="openDay('${d}')"></i>`;}}
  const act=Object.entries(s.ix).filter(([d,x])=>d>=st&&d<=t&&dayLevel(x)>0).length;
  $('#tapestry').innerHTML=`<div class="tap-m" style="--n:${wks}">${lab}</div><div class="tap" style="--n:${wks}">${c}</div><p class="text-dim mt8">${act} active days here. Each stitch counts spending, study, habits, work and fitness or journal. Tap one to open the day.</p>`;
  // One habit shows five weeks, two show two weeks, more show one, so the card is always full
  const hb=DB.habits.slice(0,6),hw=hb.length===1?5:hb.length===2?2:1,wkd=Array.from({length:7*hw},(_,i)=>dayAt(t,i-7*hw+1));
  $('#d-habits').innerHTML=hb.length?hb.map(h=>{const L=h.log||[],n=wkd.filter(d=>L.includes(d)).length,k=calcStreak(L);return`<div class="hb1"><header><b>${E(h.name)}</b><span>${k>1?k+' day streak':n+' of '+wkd.length+' days'}</span></header><div class="hb-g">${wkd.slice(0,7).map(d=>`<em class="${new Date(d+'T12:00').getDay()===new Date().getDay()?'now':''}">${new Date(d+'T12:00').toLocaleDateString('en-IN',{weekday:'narrow'})}</em>`).join('')}${wkd.map(d=>{const on=L.includes(d);return`<button class="${on?'on':''}${d===t?' now':''}" aria-label="${E(h.name)}, ${qlDay(d)}" aria-pressed="${on}" onclick="habitFlip('${h.id}','${d}')"></button>`;}).join('')}</div></div>`;}).join(''):'<p class="text-dim">Add habits in Tasks & Routine.</p>';
  renderMemories();renderPhoneAsk();
}
function habitFlip(id,d){const h=DB.habits.find(x=>x.id===id);h.log=h.log||[];h.log=h.log.includes(d)?h.log.filter(x=>x!==d):[...h.log,d];saveDB();renderHabits();renderDashboard();}

// ═══════════════════════════════════════════════════════════════
// COMMAND BAR — find anything, or just say what happened
// ═══════════════════════════════════════════════════════════════
function openCmd(){closeSidebar();$('#cmd').classList.add('open');const i=$('#cmd-in');i.value='';cmdRun();i.focus({preventScroll:true});}
function closeCmd(){$('#cmd').classList.remove('open');}
function parseDo(s){
  let m;const num=x=>parseFloat(x);
  if((m=s.match(/^(?:task|todo|remind me to)\s+(.+)/i))){let x=m[1],due='';const tm=x.match(/\btomorrow\b/i),td=x.match(/\btoday\b/i),dw=x.match(/\bon (sun|mon|tues|wednes|thurs|fri|satur)day\b/i);if(tm){due=dayAt(today(),1);x=x.replace(tm[0],'');}else if(td){due=today();x=x.replace(td[0],'');}else if(dw){const n=['sun','mon','tues','wednes','thurs','fri','satur'].indexOf(dw[1].toLowerCase());due=dayAt(today(),(n-new Date().getDay()+7)%7||7);x=x.replace(dw[0],'');}x=qlClean(x);if(x)return['Add task: '+x+(due?', '+qlDay(due).toLowerCase():''),()=>{DB.tasks.push({id:uid(),title:x,cat:'personal',priority:'medium',done:false,date:today(),due});}];}
  if((m=s.match(/^(?:study|studied)\s+(.+?)\s+([\d.]+)\s*(h|hr|hrs|hours?|m|min|mins|minutes)$/i))||(m=s.match(/^(?:study|studied)\s+([\d.]+)\s*(h|hr|hrs|hours?|m|min|mins|minutes)\s+(.+)$/i)&&(()=>{const k=s.match(/^(?:study|studied)\s+([\d.]+)\s*(h|hr|hrs|hours?|m|min|mins|minutes)\s+(.+)$/i);return[0,k[3],k[1],k[2]];})())){const h=/^m/i.test(m[3])?num(m[2])/60:num(m[2]),tp=(DB.skills.find(k=>k.name.toLowerCase()===m[1].toLowerCase())||{name:qlClean(m[1])}).name;if(h>0&&h<=16)return['Log '+(Math.round(h*10)/10)+'h of '+tp,()=>DB.studyLog.push({id:uid(),date:today(),hrs:Math.round(h*100)/100,topic:tp})];}
  if((m=s.match(/^water\s*(\d+)?/i))){const n=+(m[1]||1);return['Add '+n+' glass'+(n>1?'es':'')+' of water',()=>{DB.gym.water[today()]=(DB.gym.water[today()]||0)+n;}];}
  if((m=s.match(/^weight\s+([\d.]+)/i)))return['Log weight '+m[1]+' kg',()=>{DB.gym.weights=DB.gym.weights.filter(w=>w.date!==today());DB.gym.weights.push({id:uid(),date:today(),kg:num(m[1])});}];
  if((m=s.match(/^(?:earned|got|received|income)\s+(\d[\d,]*)\s*(?:from|for)?\s*(.*)/i)))return['Add income '+fmt(qlNum(m[1]))+(m[2]?' from '+m[2]:''),()=>DB.income.push(moneyIn({id:uid(),date:today(),type:/salary/i.test(m[2])?'salary':'freelance',amount:qlNum(m[1]),note:qlClean(m[2])}))];
  if((m=s.match(/^(?:note|post|journal)\s+(.+)/i)))return['Post in LifeGram: '+m[1].slice(0,60),()=>lgPut(m[1])];
  if((m=s.match(/^(?:work|worked on|log)\s+(.+)/i)))return['Work log: '+m[1].slice(0,60),()=>DB.corpLogs.push({id:uid(),date:today(),text:m[1],by:'Me',priority:'medium',status:'completed'})];
  if((m=s.match(/^(?:ask|mommo)\s+(.+)/i)))return['Ask Mommo: '+m[1].slice(0,60),()=>{navigate('mommo');$('#mommo-input').value=m[1];askMommo();}];
  return null;
}
let cmdL=[],cmdI=0;
function cmdRun(){
  const s=$('#cmd-in').value.trim(),q=s.toLowerCase();cmdL=[];const add=(t,sub,ic,fn)=>cmdL.push({t,sub,ic,fn});
  if(s){
    const d=parseDo(s);if(d)add(d[0],'Press Enter',"plus",()=>{d[1]();saveDB();qlRefresh();const p=$('.page.active').id.replace('page-','');navigate(p);toast('Done','good');});
    else if(/\d/.test(s)){const r=qlParse(s);if(r.items.length)add('Log '+r.items.map(i=>i.desc+' '+fmt(i.amount)).join(', '),'Expense','wallet',()=>openQuickLog(s));}
    $$('.nav-item').forEach(n=>{if(n.textContent.toLowerCase().includes(q))add(n.textContent.trim(),'Go to','arrow-right',()=>navigate(n.dataset.page));});
    if(q.length>1){const hit=(a,f,sub,pg,ic,go)=>a.filter(x=>f(x).toLowerCase().includes(q)).slice(-4).reverse().forEach(x=>add(f(x).slice(0,80),sub(x),ic,()=>go?go(x):navigate(pg)));
      hit(DB.tasks,x=>x.title||'',x=>x.done?'Task, done':'Task','tasks','list-checks');hit(DB.expenses,x=>x.desc||'',x=>fmt(x.amount)+', '+qlDay(x.date),'finance','wallet');hit(DB.posts,x=>x.text||'',x=>'Your post, '+qlDay(x.date),'','notebook-pen',x=>openDay(x.date));hit(DB.corpLogs,x=>x.text||'',x=>'Work, '+x.date,'corporate','building-2');hit(DB.goals,x=>x.name||'',()=>'Goal','goals','target');hit(DB.skills,x=>x.name||'',()=>'Topic','skills','graduation-cap');hit(DB.students,x=>x.name||'',()=>'Student','income','hand-coins');}
    if(!cmdL.length)add('Ask Mommo: '+s,'No match in your data','sparkles',()=>{navigate('mommo');$('#mommo-input').value=s;askMommo();});
  }else [['Log expenses','Opens the quick log','wallet',()=>openQuickLog()],['task call the bank tomorrow','Adds a task','list-checks'],['study python 2h','Logs study time','graduation-cap'],['water 2','Adds two glasses','droplet'],['earned 2000 from tutoring','Adds income','hand-coins'],['work fixed the deployment','Adds a work log','building-2'],['ask how am I doing?','Talks to Mommo','sparkles']].forEach(x=>add(x[0],x[1],x[2],x[3]||(()=>{openCmd();$('#cmd-in').value=x[0];cmdRun();return true;})));
  cmdI=0;cmdDraw();
}
function cmdDraw(){$('#cmd-list').innerHTML=cmdL.slice(0,12).map((x,i)=>`<button class="${i===cmdI?'on':''}" onclick="cmdGo(${i})">${ico(x.ic)}<span>${E(x.t)}</span><em>${E(x.sub)}</em></button>`).join('');}
function cmdGo(i){const x=cmdL[i];if(!x)return;closeCmd();x.fn();}
function cmdKey(e){if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();cmdI=(cmdI+(e.key==='ArrowDown'?1:-1)+cmdL.length)%Math.max(1,cmdL.length);cmdDraw();}else if(e.key==='Enter'){e.preventDefault();cmdGo(cmdI);}else if(e.key==='Escape')closeCmd();}
