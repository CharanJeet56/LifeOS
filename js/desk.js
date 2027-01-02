// ═══════════════════════════════════════════════════════════════
// MOMMO'S DESK — work that is ready when you open the app
// 1. Slips: things the app noticed by itself, each with a one-tap answer. No AI, no waiting.
// 2. A morning plan: once a day the AI looks at everything and suggests a few steps on a card.
// 3. Missions: a weekly or monthly target with real progress, a pace, and a review when the period ends.
// 4. Small jobs Mommo may do alone, only after you say so. Everything lands in the undo list.
// ═══════════════════════════════════════════════════════════════
const dsk=()=>{const d=isMap(DB.desk)?DB.desk:(DB.desk={});d.no=d.no||{};d.yes=d.yes||{};return d;};

// ── Missions ───────────────────────────────────────────────────
const inDays=(l,a,b)=>l.filter(x=>x.date>=a&&x.date<=b);
const everyday=e=>!e.auto&&!e.fund&&e.cat!=='EMI';
const MIS={ // max: stay under it. otherwise: reach it
  spending:{n:'Everyday spending',u:'₹',max:1,v:(m,a,b)=>total(inDays(DB.expenses,a,b).filter(everyday))},
  category:{n:'Spending on one category',u:'₹',max:1,v:(m,a,b)=>total(inDays(DB.expenses,a,b).filter(e=>everyday(e)&&e.cat===m.k))},
  waste:{n:'Spending marked as waste',u:'₹',max:1,v:(m,a,b)=>total(inDays(DB.expenses,a,b).filter(e=>e.tag==='Waste'))},
  study_hours:{n:'Study hours',u:'h',v:(m,a,b)=>total(inDays(DB.studyLog,a,b),s=>s.hrs)},
  tasks:{n:'Finished tasks',u:'task',v:(m,a,b)=>DB.tasks.filter(t=>t.done&&t.doneDate>=a&&t.doneDate<=b).length},
  office_days:{n:'Office days',u:'day',v:(m,a,b)=>Object.entries(DB.corpAttendance).filter(([d,x])=>d>=a&&d<=b&&attType(x)==='wfo').length},
  habit_days:{n:'Days of one habit',u:'day',v:(m,a,b)=>((DB.habits.find(h=>h.id===m.k)||{}).log||[]).filter(d=>d>=a&&d<=b).length},
  workout_days:{n:'Workout days',u:'day',v:(m,a,b)=>new Set(inDays(DB.gym.workouts,a,b).map(w=>w.date)).size},
};
const misAmt=(m,v)=>{const u=MIS[m.kind].u;v=Math.round(v*10)/10;return u==='₹'?fmt(Math.round(v)):u==='h'?v+'h':v+' '+u+(v===1?'':'s');};
function misSpan(m,back=0){ // the week (Monday to Sunday) or month, some periods ago
  if(m.per==='month'){const ym=ymAdd(ymNow(),-back);return[ym+'-01',dayAt(ymAdd(ym,1)+'-01',-1)];}
  const a=dayAt(lgMonday(),-7*back);return[a,dayAt(a,6)];
}
const missions=()=>(DB.missions||[]).filter(m=>MIS[m.kind]&&!m.end&&(!m.until||m.until>=today())&&(m.kind!=='habit_days'||DB.habits.some(h=>h.id===m.k)));
function misNow(m){
  const k=MIS[m.kind],[a,b]=misSpan(m),t=today(),v=k.v(m,a,b),days=daysBetween(a,b)+1,gone=daysBetween(a,t)+1,left=days-gone+1,share=gone/days,rest=m.target-v;let st,say;
  const end=m.per==='month'?'the month':b===t?'tonight':'Sunday';
  if(k.max){
    st=rest<0?'over':v>m.target*share*1.12&&gone>1?'fast':'good';
    say=rest<0?misAmt(m,-rest)+' over':b===t?misAmt(m,rest)+' left for today':misAmt(m,rest)+' left, about '+misAmt(m,rest/left)+' a day until '+(m.per==='month'?'the month ends':end);
  }else{
    st=rest<=0?'won':v<m.target*Math.max(0,(gone-1)/days)*.8?'fast':'good';
    say=rest<=0?'Target reached':misAmt(m,rest)+' to go in '+left+' day'+(left>1?'s':'')+(k.u==='h'&&left>1?', about '+misAmt(m,rest/left)+' a day':'');
  }
  return{v,st,say,share,p:Math.min(100,v/m.target*100)};
}
const misHit=(m,v)=>MIS[m.kind].max?v<=m.target:v>=m.target;
function misPast(m,n=6){const o=[];for(let i=n;i>=1;i--){const[a,b]=misSpan(m,i);if(b<m.from||a<m.from&&daysBetween(m.from,b)<3)continue;o.push({a,b,v:MIS[m.kind].v(m,a,b)});}return o.map(x=>({...x,ok:misHit(m,x.v)}));}
const misName=(kind,k,target,per)=>{const s=misAmt({kind},target),w=per==='month'?' a month':' a week';return kind==='category'?k+' under '+s+w:kind==='spending'?'Everyday spending under '+s+w:kind==='waste'?'Waste under '+s+w:kind==='study_hours'?'Study '+s+w:kind==='tasks'?'Finish '+s+w:kind==='office_days'?s+' at the office'+w:kind==='habit_days'?((DB.habits.find(h=>h.id===k)||{}).name||'Habit')+', '+s+w:'Work out '+s+w;};
const misSame=(kind,k)=>missions().some(m=>m.kind===kind&&(m.k||'')===(k||''));
function misKey(kind,v){
  if(kind==='category')return[...QL_CATS.filter(c=>c!=='EMI'),...new Set(DB.expenses.map(e=>e.cat))].find(c=>c!=='EMI'&&c.toLowerCase()===String(v||'').toLowerCase())||null;
  if(kind==='habit_days')return(DB.habits.find(h=>h.id===v)||{}).id||null;return'';
}
Object.assign(AG,{
  set_mission:{ic:'target',
    ok:a=>{const kind=Object.hasOwn(MIS,a.measure)?a.measure:'',per=a.period==='month'?'month':'week',target=agNum(a.target,1,1e7),k=kind&&misKey(kind,a.of);if(!kind||!target||k===null||misSame(kind,k)||missions().length>=5)return null;
      if(/_days$/.test(kind)&&target>(per==='month'?31:7))return null;const until=a.until?agDate(a.until):'';return{kind,k,per,target:MIS[kind].u==='₹'?Math.round(target):target,until:until>today()?until:''};},
    say:a=>`Start a mission: ${misName(a.kind,a.k,a.target,a.per)}${a.until?', until '+qlDay(a.until):''}`,
    run:a=>{const id=uid();DB.missions=[...(DB.missions||[]),{id,kind:a.kind,k:a.k,per:a.per,target:a.target,until:a.until,from:today()}];return{op:'rm',c:'missions',id};}},
  change_mission:{ic:'target',
    ok:a=>{const m=missions().find(x=>x.id===a.id),target=agNum(a.target,1,1e7);return m&&target&&target!==m.target?{id:m.id,target:MIS[m.kind].u==='₹'?Math.round(target):target}:null;},
    say:a=>{const m=(DB.missions||[]).find(x=>x.id===a.id);return m?`Change the mission to ${misName(m.kind,m.k,a.target,m.per)} (now ${misAmt(m,m.target)})`:'Change a mission';},
    run:a=>{const m=DB.missions.find(x=>x.id===a.id);if(!m)return null;const u={op:'set',c:'missions',id:m.id,v:{target:m.target}};m.target=a.target;return u;}},
});
function editMission(id){
  const m=(DB.missions||[]).find(x=>x.id===id),v=m||{kind:'category',k:'Food',per:'week',target:''},cats=[...new Set([...QL_CATS,...DB.expenses.map(e=>e.cat)])].filter(c=>c&&c!=='EMI');
  openEditor({title:m?'Edit mission':'New mission',ok:m?'Save':'Start',value:{...v,cat:v.kind==='category'?v.k:'Food',hab:v.kind==='habit_days'?v.k:''},del:m?()=>{binDrop(id);}:null,fields:[
    {k:'kind',label:'What to track',type:'select',opts:Object.entries(MIS).filter(([k])=>k!=='habit_days'||DB.habits.length).map(([k,x])=>[k,x.n])},{k:'cat',label:'Category',type:'select',opts:cats},...(DB.habits.length?[{k:'hab',label:'Habit',type:'select',opts:DB.habits.map(h=>[h.id,h.name])}]:[]),
    {k:'target',label:'Target',type:'number',req:1,hint:'Rupees, hours, tasks or days.'},{k:'per',label:'Every',type:'select',opts:[['week','Week'],['month','Month']]},{k:'until',label:'Until (optional)',type:'date'}],
    onSave:o=>{const k=o.kind==='category'?o.cat:o.kind==='habit_days'?o.hab:'';if(!(o.target>0)){toast('Enter a target','bad');return false;}if(/_days$/.test(o.kind)&&o.target>(o.per==='month'?31:7)){toast('That is more days than the '+o.per+' has','bad');return false;}
      if(!m&&misSame(o.kind,k)){toast('You already have this mission','bad');return false;}
      const n={kind:o.kind,k,per:o.per,target:o.target,until:o.until};if(m)Object.assign(m,n);else DB.missions=[...(DB.missions||[]),{id:uid(),from:today(),...n}];saveDB();renderDesk();toast(m?'Mission saved':'Mission started','good');}});
  const s=$('#ed-kind'),sync=()=>{[['cat','category'],['hab','habit_days']].forEach(([f,k])=>{const e=$('#ed-'+f);if(e)e.closest('.form-row').hidden=s.value!==k;});};s.onchange=sync;sync();
}
function binDrop(id){const m=DB.missions.find(x=>x.id===id);DB.missions=DB.missions.filter(x=>x.id!==id);saveDB();renderDesk();toast('Mission ended','info');const u=document.createElement('button');u.textContent='Undo';u.onclick=()=>{DB.missions.push(m);saveDB();renderDesk();toast('Back again','good');};$('#toast').appendChild(u);}

// ── Slips: what the app noticed ────────────────────────────────
const lateTasks=()=>DB.tasks.filter(t=>!t.done&&t.due&&t.due<today()).sort((a,b)=>a.due.localeCompare(b.due));
const lostOthers=()=>{const from=dayAt(today(),-60),o=[];for(const e of DB.expenses){if(e.cat!=='Other'||e.date<from||e.auto||!e.desc||/^expense$/i.test(e.desc))continue;const g=qlGuess(e.desc);if(g.sure&&g.cat!=='Other'&&g.cat!=='EMI')o.push({type:'edit_expense',id:e.id,category:g.cat,_d:e.desc+' to '+g.cat});if(o.length>19)break;}return o;};
const mAvg=(f,n=4)=>{const s=lgMonday(),w=Array.from({length:n},(_,i)=>f(dayAt(s,-7*(i+1)),dayAt(s,-7*i-1)));return{avg:total(w,x=>x)/n,min:Math.min(...w)};};
function deskFind(){
  const t=today(),d=dsk(),o=[],h=new Date().getHours(),add=(p,key,ic,ti,su,b)=>{const no=d.no[key];if(no&&no>=t)return;o.push({p,key,ic,ti,su,b});},say=x=>agDay(x).replace(/^./,c=>c.toLowerCase());
  if(DB.shift&&DB.shift.date<t&&shiftMins(DB.shift)>720)add(99,'shift','building-2','You did not finish '+say(DB.shift.date),'You started at '+clock12(DB.shift.start)+'. When did you leave?',[['Set the time',()=>shiftLate()]]);
  // work days nobody marked
  const A=DB.corpAttendance;if(Object.keys(A).filter(x=>x>=dayAt(t,-30)).length>=5){
    const miss=[1,2,3,4,5,6,7].map(i=>dayAt(t,-i)).filter(x=>new Date(x+'T12:00').getDay()%6&&!A[x]&&!(DB.shift&&DB.shift.date===x));
    if(miss.length){const x=miss[0];add(90,'day:'+x,'building-2','Where did you work '+(x===dayAt(t,-1)?'yesterday':'on '+qlDay(x))+'?',miss.length>1?miss.length-1+' more day'+(miss.length>2?'s are':' is')+' blank after this':'This day is still blank',[['Office',()=>deskMark(x,'wfo')],['Home',()=>deskMark(x,'wfh')],['Leave',()=>deskMark(x,'leave')]]);}
  }
  const gap=qlGapDays().filter(x=>x>=dayAt(t,-4))[0];
  if(gap)add(84,'gap:'+gap,'wallet','Did you spend anything '+(gap===dayAt(t,-1)?'yesterday':'on '+qlDay(gap))+'?','Nothing is logged for that day',[['Add it',()=>openQuickLog('',gap)],['Nothing',()=>{DB.noSpendDays=[...(DB.noSpendDays||[]),gap].slice(-120);saveDB();renderDashboard();toast('Marked as a no-spend day','good');}]]);
  const lt=lateTasks();if(lt.length&&!(DB.settings.auto||{}).move)add(82,'late','list-checks',lt.length===1?'One task is late':lt.length+' tasks are late',lt.slice(0,3).map(x=>x.title).join(', ')+(lt.length>3?' and '+(lt.length-3)+' more':''),[['Move to today',lt.slice(0,20).map(x=>({type:'move_task',id:x.id,due:t})),'move'],...(lt.length>2?[['Spread over 3 days',lt.slice(0,20).map((x,i)=>({type:'move_task',id:x.id,due:dayAt(t,i%3)})),'move']]:[])]);
  if(!(DB.settings.auto||{}).sort){const s=lostOthers();if(s.length)add(60,'sort','wallet',s.length+' expense'+(s.length>1?'s belong':' belongs')+' in a better category',s.slice(0,3).map(x=>x._d).join(', '),[['Sort '+(s.length>1?'them':'it'),s,'sort']]);}
  // the daily limit against what is really left
  const b=safeToSpend(),lim=DB.settings.dailyBudget||0;
  const after=b.left-1,ch=lgWorld().laws.some(l=>l.kind==='law'&&lawLive(l));   // days after today, because today may be spent already
  if(b.budget&&b.remain<=0&&after>=2&&!ch)add(76,'broke','flame','This month’s budget is finished',(b.remain<0?fmt(Math.round(-b.remain))+' over':'Nothing left')+', with '+after+' days to go',[['Buy only needs until then',[{type:'start_challenge',text:'Buy only what I need',days:b.left}]]]);
  else if(b.budget&&lim&&after>=2){const fair=Math.floor(b.remain/after/10)*10;
    if(fair>=30&&lim>fair*1.15)add(76,'limit','target',fmt(lim)+' a day is too much for this month',fmt(Math.round(b.remain))+' is left for the next '+after+' days',[['Set '+fmt(fair)+' a day',[{type:'set_daily_limit',amount:fair}]]]);
    else if(fair>lim*1.4&&+t.slice(8)<6)add(50,'limit','target','A new month, a new limit?','Your limit is '+fmt(lim)+' a day. The budget allows '+fmt(fair),[['Set '+fmt(fair)+' a day',[{type:'set_daily_limit',amount:fair}]]]);}
  // a habit that slipped yesterday
  const y=dayAt(t,-1),hb=DB.habits.find(x=>!(x.log||[]).includes(y)&&[2,3,4,5,6,7].filter(i=>(x.log||[]).includes(dayAt(t,-i))).length>=4);
  if(hb)add(70,'hab:'+hb.id+':'+y,'repeat','Did you do “'+hb.name+'” yesterday?','You rarely miss it',[['Yes, tick it',[{type:'tick_habit',id:hb.id,date:y}]],['No',null]]);
  // something paid every month by hand
  const M=[1,2,3].map(n=>ymAdd(ymNow(),-n)),by={};DB.expenses.forEach(e=>{const i=M.indexOf((e.date||'').slice(0,7));if(i<0||e.auto||e.cat==='EMI'||!e.desc||isPrivate(e.desc)||/^(expense|upi payment|bank payment|cash withdrawal)$/i.test(e.desc))return;const k=e.desc.toLowerCase().trim();(by[k]=by[k]||[[],[],[]])[i].push(e);});
  const rep=Object.entries(by).filter(([k,l])=>l.every(x=>x.length===1)&&l[0][0].amount>=50).map(([k,l])=>l.map(x=>x[0])).find(l=>Math.max(...l.map(x=>x.amount))<=Math.min(...l.map(x=>x.amount))*1.05&&!(DB.bills||[]).some(x=>x.desc.toLowerCase()===l[0].desc.toLowerCase()));
  if(rep)add(55,'bill:'+rep[0].desc.toLowerCase(),'repeat',rep[0].desc+' comes every month',fmt(rep[0].amount)+', three months in a row',[['Log it by itself',[{type:'add_bill',desc:rep[0].desc,amount:rep[0].amount,day:+rep[0].date.slice(8),category:rep[0].cat}]]]);
  // mission reviews
  missions().forEach(m=>{const l=misPast(m,1)[0];if(!l||m.rev===l.a)return;const mx=MIS[m.kind].max,u=MIS[m.kind].u,R=v=>u==='₹'?Math.round(v/50)*50:Math.max(1,Math.round(v)),nx=l.ok?R(m.target*(mx?.9:1.15)):R(mx?(m.target+l.v)/2:Math.max(1,(m.target+l.v)/2)),done=()=>{m.rev=l.a;saveDB();},step=nx&&nx!==m.target&&!(l.ok&&/_days$/.test(m.kind)&&nx>(m.per==='week'?7:31));
    add(88,'rev:'+m.id+l.a,'target',(l.ok?'Mission done: ':'Missed this one: ')+misName(m.kind,m.k,m.target,m.per),'You ended '+(m.per==='month'?'last month':'last week')+' at '+misAmt(m,l.v)+(l.ok?'. Ready for a harder one?':'. A target you can reach works better.'),[...(step?[[(mx?'Make it ':'Aim for ')+misAmt(m,nx),()=>{done();deskSteps([{type:'change_mission',id:m.id,target:nx}]);}]]:[]),['Keep it',()=>{done();renderDesk();toast('Same target again. Go for it.','good');}]]);});
  // how an earlier change is going
  const L=(DB.agentLog||[]).find(x=>!x.undone&&x.steps.some(s=>s.u&&s.u.op==='setting'&&s.u.k==='dailyBudget'&&s.u.to===lim));
  if(L&&lim){const from=ymdLocal(new Date(L.at)),n=daysBetween(from,t);if(n>=5&&n<=21){const ix=dayIndex(),ds=Array.from({length:n},(_,i)=>dayAt(from,i+0)).filter(x=>x<t&&ix[x]&&ix[x].n),ok=ds.filter(x=>ix[x].ex<=lim).length;if(ds.length>=4)add(48,'fu:'+L.id,'trending-up',ok+' of '+ds.length+' days within your '+fmt(lim)+' limit',ok/ds.length>=.7?'The new limit is working. Keep it.':'It is hard to hold. A small challenge may help.',ok/ds.length>=.7?[['Good',null,'',60]]:[['3 days, needs only',[{type:'start_challenge',text:'Buy only what I need',days:3}]],['Leave it',null,'',60]]);}}
  // a first mission, from his own numbers
  if(!missions().length){
    const c={};inDays(DB.expenses,dayAt(lgMonday(),-28),dayAt(lgMonday(),-1)).filter(e=>everyday(e)&&!['Other','Home Expense','Recharge','Utilities','Health','Education','Pocket Money'].includes(e.cat)).forEach(e=>c[e.cat]=(c[e.cat]||0)+e.amount);
    const top=Object.entries(c).sort((a,b)=>b[1]-a[1])[0],st=mAvg((a,b)=>MIS.study_hours.v({},a,b)).avg;
    if(top&&top[1]/4>=200){const v=Math.round(top[1]/4*.9/50)*50;add(45,'m1','target','Try a mission: '+top[0]+' under '+fmt(v)+' a week','You usually spend '+fmt(Math.round(top[1]/4))+' a week on it',[['Start it',[{type:'set_mission',measure:'category',of:top[0],target:v,period:'week'}]]]);}
    else if(st>=1){const v=Math.ceil(st*1.2);add(45,'m1','target','Try a mission: study '+v+' hours a week','Your average is '+st.toFixed(1)+'h',[['Start it',[{type:'set_mission',measure:'study_hours',target:v,period:'week'}]]]);}
  }
  // earned trust: offer to do it alone
  const au=DB.settings.auto||{};[['move','You always move late tasks to today','Shall I do that by myself each morning?'],['sort','You always let me sort expenses','Shall I fix categories by myself from now on?']].forEach(([k,ti,su])=>{if((d.yes[k]||0)>=3&&au[k]==null)add(65,'trust:'+k,'sparkles',ti,su,[['Yes, do it alone',()=>{DB.settings.auto={...(DB.settings.auto||{}),[k]:true};saveDB();deskAuto();renderDashboard();toast('I will do it and tell you. Undo works as always.','good');}],['Keep asking',()=>{DB.settings.auto={...(DB.settings.auto||{}),[k]:false};saveDB();renderDesk();}]]);});
  return o.sort((a,b)=>b.p-a.p);
}
function deskMark(x,w){ // marks the day only. Hours stay empty, because the app does not know them
  const old=DB.corpAttendance[x];DB.corpAttendance[x]={type:w,mins:0};deskLog([{say:'Mark '+agDay(x)+' as '+({wfo:'an office day',wfh:'a home day',leave:'leave'})[w],u:{op:'att',date:x,old:old===undefined?null:old}}]);
}
function deskLog(steps,by){
  const id=uid();DB.agentLog=[{id,at:Date.now(),steps,...(by?{by}:{})},...(DB.agentLog||[])].slice(0,40);saveDB();if(by)return id;agRefresh();agBadge();
  toast(steps.length===1?mask(steps[0].say.replace(/ \(now .*\)$/,'')):steps.length+' changes made','good');const u=document.createElement('button');u.textContent='Undo';u.onclick=()=>agUndo(id);$('#toast').appendChild(u);return id;
}
function deskSteps(raw,by){
  const done=[];raw.forEach(r=>{const a=agCheck([r])[0];if(!a)return;const say=agSay(a);let u=null;try{u=AG[a.type].run(a);}catch(e){console.warn('Step failed',a.type,e);}if(u)done.push({say,u});});
  if(!done.length){if(!by){toast('This is already in place','info');renderDashboard();}return null;}return deskLog(done,by);
}
let deskL=[];
function deskTap(i,j,el){
  const s=deskL[i],b=s&&s.b[j];if(!b)return;const li=el.closest('li');if(li&&!calm())li.classList.add('gone');
  const go=()=>{if(b[1]===null||b[1]===undefined){deskNo(s.key,b[3]||3);return;}if(b[2]){const d=dsk();d.yes[b[2]]=(d.yes[b[2]]||0)+1;}if(typeof b[1]==='function')b[1]();else deskSteps(b[1]);if(li)setTimeout(()=>{if(li.isConnected)li.classList.remove('gone');},600);};
  setTimeout(go,calm()?0:180);
}
function deskNo(key,n=3){const d=dsk();d.no[key]=dayAt(today(),n);const old=dayAt(today(),-30);Object.keys(d.no).forEach(k=>{if(d.no[k]<old)delete d.no[k];});saveDB();renderDesk();}

// ── Jobs he let Mommo do alone ─────────────────────────────────
function deskAuto(){
  const a=DB.settings.auto||{},t=today(),d=dsk(),raw=[];
  if(a.move)lateTasks().slice(0,20).forEach(x=>raw.push({type:'move_task',id:x.id,due:t}));if(a.sort)raw.push(...lostOthers());
  if(!raw.length)return;const id=deskSteps(raw,'auto');if(id){d.auto={id,day:t};saveDB();}
}
function deskAlone(){
  const a=DB.settings.auto||{};openModal('What Mommo may do alone',`<p class="text-dim mb16">Everything else waits for your tap. Each change is in the list of changes, with an undo.</p>${[['move','Move late tasks to today','Every morning'],['sort','Put expenses in the right category','Only when your own history or a rule makes it clear'],['think','Prepare a plan each morning','One AI request a day. It only suggests.']].map(([k,n,s])=>`<label class="ed-check"><input type="checkbox" ${(k==='think'?a[k]!==false:a[k])?'checked':''} onchange="deskSet('${k}',this.checked)"/><span>${n}<small>${s}</small></span></label>`).join('')}<button class="btn btn-outline mt16" onclick="agLogOpen()">See all changes</button>`);
}
function deskSet(k,on){DB.settings.auto={...(DB.settings.auto||{}),[k]:on};saveDB();if(on&&k!=='think')deskAuto();renderDesk();toast(on?'Allowed':'I will ask you first','info');}

// ── The morning plan ───────────────────────────────────────────
const DESK_OK=['add_task','move_task','add_habit','set_daily_limit','set_monthly_budget','edit_expense','start_challenge','set_mission','change_mission','draft_budget','add_goal'];
let deskBusy=false,deskWait=0;
async function deskThink(force){
  const d=dsk(),a=DB.settings.auto||{};if(deskBusy||!booted||!cloudLoaded||document.hidden)return;
  if(!force&&(d.day===today()||a.think===false||new Date().getHours()<4||Date.now()<deskWait||DB.expenses.length+DB.tasks.length<5))return;
  deskBusy=true;renderDesk();
  const no=[...(DB.desk.act&&DB.desk.act.st==='skip'?DB.desk.act.items.map((x,i)=>(DB.desk.act.said||[])[i]||agSay(x)):[]),...(d.said||[])].filter(Boolean).slice(0,12),did=(DB.agentLog||[]).slice(0,8).map(x=>(x.undone?'Undone: ':'Done: ')+x.steps.map(s=>s.say).join('; '));
  const q='Plan my day. Look at everything in the data: money, tasks, work, study, habits and missions. First say in one or two short sentences what matters most today, with one real number. Then write ACTIONS with 1 to 4 steps that help me today or this week, the most useful first. Good steps: move a late task to a realistic day, add the next small step of something big, fix a wrong category or tag, adjust a limit, start a short challenge or a mission. Do not log expenses, income, study, work or attendance, because you do not know what I did. Never mention loans, EMIs, lenders or commitments, because this shows on a screen other people can see.'+(no.length?' I said no to these before, so do not suggest them again: '+no.join('; ')+'.':'')+(did.length?' Recent changes: '+did.join(' | ')+'.':'');
  try{
    const r=await fetch(MOMMO_FN_URL,{method:'POST',headers:await fnHeaders(),body:JSON.stringify({question:mask(q)+AG_HOW,context:agSlim({canChange:JSON.parse(mask(JSON.stringify(agContext()))),...safeContext()},'plan my day'),history:[],wait:60})}),x=await r.json();if(!x.answer)throw new Error(x.error||'No answer');
    const T=agTake(x.answer),items=T.acts.filter(s=>DESK_OK.includes(s.type)).slice(0,4),text=mask(cleanMommoText(T.text)).slice(0,400);if(!text&&!items.length)throw new Error('empty');
    Object.assign(dsk(),{day:today(),text,at:Date.now(),said:no.slice(0,12),act:items.length?{id:uid(),day:today(),st:'new',items}:null});saveDB();
  }catch(e){deskWait=Date.now()+18e5;console.warn('Desk:',e.message);if(force)toast(_isTransient(e.message)?'Mommo is resting. Try again in a few minutes.':'Mommo could not plan just now','bad');}
  deskBusy=false;renderDesk();
}

// ── Drawing ────────────────────────────────────────────────────
function deskUndoAuto(){const d=dsk();if(d.auto)agUndo(d.auto.id);}
let deskAll=false,deskSlot=null;
const onDesk=()=>$('#page-desk').classList.contains('active'),deskSeen=()=>onDesk()||$('#page-dashboard').classList.contains('active');
const deskM=s=>onDesk()?String(s||''):mask(s);   // only the dashboard hides names
// One desk, two places: it moves to its own page when you open that page, and back to the dashboard after
function deskSeat(page){
  if(!$('#desk')){if(page!=='desk')return;renderDashboard();}const a=$('#ph-ask'),b=$('#desk');if(!b)return;if(!deskSlot)deskSlot=b.parentElement;
  const to=page==='desk'?$('#desk-home'):page==='dashboard'?deskSlot:null;if(to&&b.parentElement!==to)to.append(a,b);
}
function renderDeskLog(){
  const l=(DB.agentLog||[]).slice(0,8);$('#desk-log').innerHTML=`<div class="dash-head"><h2>What Mommo changed</h2>${l.length?`<span class="dl-h">${DB.agentLog.length>8?'<button class="link" onclick="agLogOpen()">See all</button>':''}<button class="link" onclick="agForget()">Clear all</button></span>`:''}</div>${l.length?l.map(x=>`<div class="bill-row"><div style="flex:1;min-width:0"${x.undone?' class="text-dim"':''}>${x.steps.map(s=>E(agWas(s.say))).join('<br>')}<div class="text-dim text-sm">${lfTimeAgo(x.at)}${x.by==='auto'?', by itself':''}</div></div>${x.undone?'<span class="text-dim text-sm">Undone</span>':`<button class="btn btn-outline btn-sm" onclick="agUndo('${E(x.id)}');renderDesk()">Undo</button>`}<button class="icon-b" aria-label="Remove from the list" onclick="agForget('${E(x.id)}')">${ico('x')}</button></div>`).join(''):'<p class="text-dim">Nothing yet. Every change Mommo makes for you is listed here, with an undo.</p>'}`;
}
function renderDesk(){
  const el=$('#desk');if(!el||!deskSeen())return;const full=onDesk();if(full)renderDeskLog();const d=dsk(),fresh=d.day===today();
  try{deskL=deskFind();}catch(e){console.warn('desk',e);deskL=[];}
  const show=deskAll||full?deskL:deskL.slice(0,3),ms=missions(),au=d.auto&&d.auto.day===today()&&(DB.agentLog||[]).find(x=>x.id===d.auto.id&&!x.undone);
  const slips=show.length?`<ul class="dz-l">${show.map((s,i)=>`<li style="--i:${i}"><i>${ico(s.ic)}</i><div><b>${E(deskM(s.ti))}</b><p class="${/₹/.test(s.su)?'money':''}">${E(deskM(s.su))}</p><div class="dz-b">${s.b.map((b,j)=>`<button class="btn ${j?'btn-outline':'btn-amber'} btn-sm" onclick="deskTap(${i},${j},this)">${E(b[0])}</button>`).join('')}</div></div><button class="dz-x" aria-label="Not now" onclick="deskNo('${E(s.key).replace(/&#39;/g,'')}')">${ico('x')}</button></li>`).join('')}</ul>${deskL.length>3&&!full?`<button class="link" onclick="deskAll=!deskAll;renderDesk()">${deskAll?'Show less':'Show '+(deskL.length-3)+' more'}</button>`:''}`
    :`<div class="dz-ok">${ico('check')}<div><b>Nothing needs you</b><p>I will put a slip here when something does.</p></div></div>`;
  const plan=deskBusy?'<p class="dz-t wait">Looking through your day…</p>':fresh&&d.text?`<p class="dz-t">${E(deskM(d.text))}</p>`:`<p class="dz-t">${deskL.length?deskL.length+' small thing'+(deskL.length>1?'s are':' is')+' waiting for you.':'All quiet on your desk.'}</p>`;
  el.innerHTML=`<div class="dz"><div class="dz-a"><header><span class="mommo-mark sm">${ico('sparkles')}</span><h2>Mommo’s desk</h2><button class="link" onclick="deskAlone()">What I do alone</button></header>${plan}${au?`<p class="dz-auto">${ico('check')}<span>Done for you: ${E(deskM(au.steps.length===1?au.steps[0].say:au.steps.length+' small fixes'))}</span><button class="link" onclick="deskUndoAuto()">Undo</button></p>`:''}
    ${!deskBusy&&fresh&&d.act&&['new','done'].includes(d.act.st)?agCard(d.act):''}${deskBusy?'':`<button class="link dz-re" onclick="deskThink(true)">${fresh?'Plan again':'Plan my day'}</button>`}</div>
    <div class="dz-s"><h3>Waiting for you</h3>${slips}</div>
    <div class="dz-m"><header><h3>Missions</h3><button class="link" onclick="editMission()">New mission</button></header>${ms.length?ms.map(misHTML).join(''):'<p class="text-dim">Pick one number to keep an eye on, like food under a limit or study hours a week.</p>'}</div></div>`;
}
function misHTML(m){
  const n=misNow(m),past=misPast(m),max=MIS[m.kind].max;
  return`<button class="ms s-${n.st}" onclick="editMission('${E(m.id)}')"><span class="ms-n"><b>${E(misName(m.kind,m.k,m.target,m.per))}</b>${past.length?`<em aria-label="${past.filter(x=>x.ok).length} of ${past.length} reached">${past.map(x=>`<i class="${x.ok?'ok':''}"></i>`).join('')}</em>`:''}</span><span class="ms-b"><i style="width:${n.p}%"></i><u style="left:${Math.min(100,n.share*100)}%"></u></span><span class="ms-s"><strong class="${MIS[m.kind].u==='₹'?'money':''}">${misAmt(m,n.v)}</strong><span class="${MIS[m.kind].u==='₹'?'money':''}">${E(n.say)}</span></span></button>`;
}
// Runs after the cloud copy is in, and again when a new day begins
function deskStart(){try{deskAuto();}catch(e){console.warn('auto',e);}renderDesk();setTimeout(()=>deskThink(),2500);}
setInterval(()=>{if(booted&&cloudLoaded&&!document.hidden&&deskSeen())deskThink();},120000);
