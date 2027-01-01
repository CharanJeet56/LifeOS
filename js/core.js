// ═══════════════════════════════════════════════════════════════
// SUPABASE CONFIG
// ═══════════════════════════════════════════════════════════════
const SUPA_URL='https://ttedkebbdxxltclumfyr.supabase.co';
const SUPA_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR0ZWRrZWJiZHh4bHRjbHVtZnlyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ2MDc2NjQsImV4cCI6MjA5MDE4MzY2NH0.GOlbwgKDw1sAJtFLga7msHhX5OikKdLunPuhZqeLYJA';
let supa=null;
try{if(window.supabase&&window.supabase.createClient)supa=window.supabase.createClient(SUPA_URL,SUPA_KEY,{
    auth:{
      persistSession:true,
      autoRefreshToken:true,
      detectSessionInUrl:false,
    },
    realtime:{
      params:{eventsPerSecond:0}
    },
    global:{
      fetch:(...args)=>fetch(...args)
    }
  });}catch(e){console.warn('Supabase offline:',e.message);}

// ═══════════════════════════════════════════════════════════════
// DATA LAYER
// ═══════════════════════════════════════════════════════════════
const KEY='lifeos_v3';
// The signed-in user's token. The key above only identifies the project; it opens nothing on its own.
async function authToken(){
  if(!supa)return null;
  const{data}=await supa.auth.getSession();
  return data.session?data.session.access_token:null;
}
async function fnHeaders(){
  const t=await authToken();
  if(!t)throw new Error('Sign in again to use this');
  return{'Content-Type':'application/json','Authorization':'Bearer '+t,'apikey':SUPA_KEY};
}
let DB={};
let syncTimeout=null;
let cloudLoaded=false; // true once this device has seen the latest cloud copy
try{DB=JSON.parse(localStorage.getItem(KEY))||{};}catch(e){DB={};}

const lDay=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const isMap=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
function initDB(d){
  DB=d||{};
  DB.expenses=DB.expenses||[];DB.income=DB.income||[];DB.investments=DB.investments||[];
  DB.debts=DB.debts||[];DB.skills=DB.skills||[];DB.studyLog=DB.studyLog||[];
  DB.tasks=DB.tasks||[];DB.habits=DB.habits||[];DB.timeBlocks=DB.timeBlocks||[];
  DB.corpLogs=DB.corpLogs||[];DB.corpAttendance=DB.corpAttendance||{};
  DB.blockedApps=DB.blockedApps||[];DB.wastedLog=DB.wastedLog||[];
  DB.goals=DB.goals||[];DB.familySupport=DB.familySupport||[];
  DB.courses=DB.courses||[];DB.students=DB.students||[];
  DB.cibilHistory=DB.cibilHistory||[];
  DB.posts=DB.posts||[];
  DB.splits=DB.splits||[];
  DB.focusProfile=DB.focusProfile||{level:1,totalXP:0,streak:0,lastFocusDate:''};
  DB.nextMonthPlan=DB.nextMonthPlan||{month:'',expenses:[],income:[]};
  DB.plans=DB.plans||{}; // multi-month plans keyed by 'YYYY-MM'
  DB.gym=DB.gym||{}; // fitness tracking
  DB.gym.workouts=DB.gym.workouts||[];
  DB.gym.meals=DB.gym.meals||[];
  DB.gym.weights=DB.gym.weights||[];
  DB.gym.water=DB.gym.water||{};      // {date: glasses}
  DB.gym.supps=DB.gym.supps||[];      // [{id,name}]
  DB.gym.suppLog=DB.gym.suppLog||{};  // {date:{suppId:true}}
  DB.gym.targets=DB.gym.targets||{calories:2200,protein:140,water:8};
  DB.lifegram=DB.lifegram||{};        // parliament-style AI feed
  DB.lifegram.posts=DB.lifegram.posts||[];
  DB.lifegram.seenEventKeys=DB.lifegram.seenEventKeys||[];
  DB.lifegram.lastGen=DB.lifegram.lastGen||0;
  DB.settings=DB.settings||{budget:15000,dailyBudget:0,sideGoal:10000,balance:0,autoReset:{}};
  DB.settings.dailyBudget=DB.settings.dailyBudget||0;
  tidyDB();
}
// Fills holes in old or imported entries, so no screen ever shows "undefined" or "NaN"
const TIDY={
  expenses:{desc:'Expense',amount:0,cat:'Other',tag:'Need'},income:{amount:0,type:'other'},investments:{name:'Investment',type:'Other',amount:0},
  debts:{label:'Commitment',total:0,paid:0,emi:0,emiLog:[]},skills:{name:'Topic',total:1,comp:0},studyLog:{hrs:0,topic:'Study'},
  tasks:{title:'Task',cat:'personal',priority:'medium',done:false},habits:{name:'Habit',log:[]},timeBlocks:{label:'Block',start:'09:00',end:'10:00'},
  goals:{name:'Goal',target:0,saved:0},familySupport:{name:'Family',amount:0},students:{name:'Student',fee:0},courses:{name:'Course',lessons:[]},splits:{person:'Someone',amount:0},missions:{per:'week',target:1},
  corpLogs:{text:'Work',status:'completed'},posts:{text:'',ts:0},bills:{desc:'Bill',amount:0,day:1,cat:'Other',tag:'Need'},autoIncome:{desc:'Income',amount:0,day:1,type:'other'},autoTasks:{title:'Task',every:'week',dow:'1',cat:'personal',priority:'medium'},
};
const DATED=['expenses','income','investments','studyLog','timeBlocks','corpLogs','posts','splits'];
function tidyDB(){
  const day=ts=>{const d=ts?new Date(+ts):null;return d&&!isNaN(d)?lDay(d):today();};
  for(const k in TIDY){
    if(!DB[k])continue;if(!Array.isArray(DB[k])){DB[k]=[];continue;}
    if(DB[k].some(x=>!isMap(x)))DB[k]=DB[k].filter(isMap);
    const d=TIDY[k];DB[k].forEach((x,i)=>{
      if(x.id==null)x.id=k+'-'+i+'-'+(x.date||'')+'-'+(x.amount||x.name||'');
      for(const f in d){const v=x[f];if(v==null||v==='')x[f]=Array.isArray(d[f])?[]:d[f];else if(typeof d[f]==='number'&&(typeof v!=='number'||!isFinite(v)))x[f]=parseFloat(v)||d[f];else if(Array.isArray(d[f])&&!Array.isArray(v))x[f]=[];}
      if(DATED.includes(k)&&!/^\d{4}-\d\d-\d\d/.test(x.date||''))x.date=day(x.ts);
      if((k==='bills'||k==='autoIncome')&&!x.last)x.last=today().slice(0,7);   // never log old months by surprise
    });
  }
  DB.habits.forEach(h=>{if(new Set(h.log).size!==h.log.length)h.log=[...new Set(h.log)];});
  if(DB.cibilHistory.some(c=>!isMap(c)||!(c.score>0)))DB.cibilHistory=DB.cibilHistory.filter(c=>isMap(c)&&c.score>0);
  DB.cibilHistory.forEach(c=>{c.date=c.date||today();});
  ['workouts','meals','weights'].forEach(k=>{if(!Array.isArray(DB.gym[k]))DB.gym[k]=[];DB.gym[k].forEach((x,i)=>{x.id=x.id||k+i;x.date=x.date||today();if(k!=='weights')x.name=x.name||'Item';(k==='meals'?['calories','protein']:k==='weights'?['kg']:['sets','reps','weight']).forEach(f=>{x[f]=+x[f]||0;});});});
}
initDB(DB);

function setSyncStatus(s){
  const dot=document.querySelector('.status-dot');
  const lbl=document.getElementById('sync-label');
  if(!dot||!lbl)return;
  const m={idle:['#a391b8','Cloud'],syncing:['#e9c46a','Syncing…'],synced:['#4fd6a0','Synced'],error:['#ff7d8c','Sync failed'],offline:['#cdbfda','Offline']};
  const[c,t]=m[s]||m.idle;dot.style.background=c;lbl.textContent=t;
}
// ── Sync ───────────────────────────────────────────────────────
// Every device remembers the last copy it shared with the cloud (the base). If another device saved in between,
// the two copies are merged entry by entry, so an open laptop can never wipe out what the phone just logged.
const BASE='lifeos_base',BASE_AT='lifeos_base_at';
// 'lifeos_fresh' marks a device that has not seen the cloud copy yet. Until it has, it may only read.
const FRESH='lifeos_fresh';
const putLocal=(k,v)=>{try{localStorage.setItem(k,v);return true;}catch(e){console.warn('Storage full:',k);return false;}};
// When this device runs out of room, old daily copies go first
function keepLocal(k,v){if(putLocal(k,v))return true;localStorage.removeItem('lifeos_snaps');return putLocal(k,v);}
function saveLocal(){const s=JSON.stringify(DB);if(!keepLocal(KEY,s)){localStorage.removeItem(BASE);keepLocal(KEY,s);}return s;}
function setBase(json,at){localStorage.setItem(BASE_AT,at);if(!keepLocal(BASE,json))localStorage.removeItem(BASE);}
const isDirty=()=>localStorage.getItem(BASE)!==JSON.stringify(DB);
function saveDB(){
  try{if(typeof taxSync==='function')taxSync();}catch(e){console.warn('Tax:',e.message);}
  saveLocal();localStorage.setItem(KEY+'_ts',Date.now().toString());
  clearTimeout(syncTimeout);setSyncStatus('syncing');syncTimeout=setTimeout(()=>{syncTimeout=null;pushToDB();},800);
}
const canon=x=>Array.isArray(x)?'['+x.map(canon).join()+']':isMap(x)?'{'+Object.keys(x).filter(k=>x[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join()+'}':JSON.stringify(x===undefined?null:x);
const mergeId=x=>isMap(x)&&x.id!=null?'#'+x.id:canon(x);
// b: the last shared copy, m: mine, t: theirs. Only real changes count, and an edit beats a delete.
function merge3(b,m,t,path=''){
  if(m===undefined&&t===undefined)return undefined;
  const cm=canon(m),ct=canon(t);if(cm===ct)return m;const cb=canon(b);if(cm===cb)return t;if(ct===cb)return m;
  if(m===undefined)return t;if(t===undefined)return m;
  if(Array.isArray(m)&&Array.isArray(t)){
    const B=new Map((Array.isArray(b)?b:[]).map(x=>[mergeId(x),x])),M=new Map(m.map(x=>[mergeId(x),x])),T=new Map(t.map(x=>[mergeId(x),x]));
    if(M.size!==m.length||T.size!==t.length)return m;                                   // twins inside a list cannot be told apart
    const out=[];
    m.forEach(x=>{const k=mergeId(x);if(T.has(k))out.push(merge3(B.get(k),x,T.get(k),path+'[]'));else if(!B.has(k)||canon(B.get(k))!==canon(x))out.push(x);});
    const at=new Map(out.map((x,i)=>[mergeId(x),i]));let prev=null;const add=[];
    t.forEach(x=>{const k=mergeId(x);if(!M.has(k)&&(!B.has(k)||canon(B.get(k))!==canon(x)))add.push([prev,x]);else if(M.has(k)||!B.has(k))prev=k;});
    add.reverse().forEach(([p,x])=>out.splice(p!=null&&at.has(p)?at.get(p)+1:0,0,x));   // keep their order: new expenses at the end, new posts on top
    return out;
  }
  if(isMap(m)&&isMap(t)){const o={},B=isMap(b)?b:{};[...new Set([...Object.keys(m),...Object.keys(t)])].forEach(k=>{const v=merge3(B[k],m[k],t[k],path+'.'+k);if(v!==undefined)o[k]=v;});return o;}
  // Running totals: both changes count
  if(typeof m==='number'&&typeof t==='number'&&typeof b==='number'&&/\.(balance|saved|paid)$/.test(path))return Math.round((m+t-b)*100)/100;
  return m;
}
// Puts a new copy into the live objects, so an open form keeps pointing at the right entry
function graft(o,n){
  if(isMap(o)&&isMap(n)){Object.keys(o).forEach(k=>{if(!(k in n))delete o[k];});Object.keys(n).forEach(k=>{o[k]=graft(o[k],n[k]);});return o;}
  if(Array.isArray(o)&&Array.isArray(n)){const old=new Map(o.filter(x=>isMap(x)&&x.id!=null).map(x=>[x.id,x])),l=n.map(x=>isMap(x)&&x.id!=null&&old.has(x.id)?graft(old.get(x.id),x):x);o.length=0;for(const x of l)o.push(x);return o;}
  return n;
}
async function cloudGet(){
  const{data,error}=await supa.from('lifeos_data').select('data,updated_at').eq('id','main').single();
  if(error&&error.code!=='PGRST116')throw error;
  return data&&data.data&&Object.keys(data.data).length?data:null;
}
// Takes the cloud copy in. Anything on this device that has not been sent yet is merged on top.
function takeCloud(r,keepMine){
  let b=null;if(keepMine)try{b=JSON.parse(localStorage.getItem(BASE));}catch(e){}
  const theirs=r.data,mine=keepMine?merge3(b||undefined,JSON.parse(JSON.stringify(DB)),theirs):theirs;   // no base left: keep everything from both
  const live=DB;initDB(graft(live,mine));
  setBase(JSON.stringify(theirs),r.updated_at);const s=saveLocal();
  if(!keepMine){setBase(s,r.updated_at);localStorage.setItem(KEY+'_ts',new Date(r.updated_at).getTime());}
}
let pushing=null,pushAgain=false;
function pushToDB(){
  if(pushing){pushAgain=true;return pushing;}
  pushing=doPush().finally(()=>{pushing=null;if(pushAgain){pushAgain=false;pushToDB();}});return pushing;
}
async function doPush(){
  if(localStorage.getItem(FRESH)){setSyncStatus('offline');return;}
  if(!supa||!await authToken()){setSyncStatus('offline');return;}
  try{
    let merged=false;
    for(let i=0;i<5;i++){
      const sent=JSON.stringify(DB),base=localStorage.getItem(BASE_AT);
      if(base&&localStorage.getItem(BASE)===sent)break;                                 // nothing new to send
      const row={data:JSON.parse(sent),updated_at:new Date().toISOString()};let at=null;
      if(base){const{data,error}=await supa.from('lifeos_data').update(row).eq('id','main').eq('updated_at',base).select('updated_at');if(error)throw error;at=data&&data[0]&&data[0].updated_at;}
      if(at){setBase(sent,at);break;}
      const r=await cloudGet();
      if(!r){const{error}=await supa.from('lifeos_data').upsert({id:'main',...row});if(error)throw error;const c=await cloudGet();if(c)setBase(sent,c.updated_at);break;}
      if(!base)setBase(JSON.stringify(r.data),r.updated_at);else{takeCloud(r,true);merged=true;}
    }
    setSyncStatus('synced');setTimeout(()=>setSyncStatus('idle'),2500);if(merged)afterSync();
  }catch(e){console.warn('Sync fail:',e.message);setSyncStatus('error');setTimeout(()=>setSyncStatus('offline'),3000);}
}
async function loadDB(){
  if(!localStorage.getItem(KEY))localStorage.setItem(FRESH,'1');
  if(!booted){try{const s=JSON.parse(localStorage.getItem(KEY));initDB(s||{});}catch(e){initDB({});}}
  if(!supa||!await authToken()){setSyncStatus('offline');return;}
  setSyncStatus('syncing');
  try{
    const r=await cloudGet(),base=localStorage.getItem(BASE_AT);
    if(!r){localStorage.removeItem(FRESH);await pushToDB();}
    else if(localStorage.getItem(FRESH)){localStorage.removeItem(FRESH);takeCloud(r,false);}
    else if(!base||!localStorage.getItem(BASE)){                                        // first run with this kind of sync: the newer copy wins, as before
      const mine=parseInt(localStorage.getItem(KEY+'_ts')||'0')>new Date(r.updated_at).getTime();
      if(mine){setBase(JSON.stringify(r.data),r.updated_at);await pushToDB();}else takeCloud(r,false);
    }
    else if(r.updated_at===base){if(isDirty())await pushToDB();}
    else if(isDirty()){takeCloud(r,true);await pushToDB();}
    else takeCloud(r,false);
    cloudLoaded=true;setSyncStatus('synced');setTimeout(()=>setSyncStatus('idle'),2500);
  }catch(e){console.warn('Load fail:',e.message);setSyncStatus('offline');}
}

// Coming back to an open tab: fetch what other devices saved. Leaving: send anything still waiting.
let hiddenAt=0;
let booted=false; // true after sign-in and first load
const midTyping=()=>/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName||'')||!!document.querySelector('#modal-overlay.open,#ql-overlay.open,#wr.open');
function afterSync(){
  if(!booted||midTyping()||(typeof mommoBusy!=='undefined'&&mommoBusy))return;
  const p=document.querySelector('.page.active'),c=$('#content'),y=c.scrollTop;if(!p)return;
  if(p.id==='page-mommo'){renderDashboard();return;}
  navigate(p.id.replace('page-',''));c.scrollTop=y;
}
document.addEventListener('visibilitychange',async()=>{
  if(document.hidden){hiddenAt=Date.now();if(syncTimeout){clearTimeout(syncTimeout);syncTimeout=null;pushToDB();}return;}
  if(!booted||!hiddenAt||Date.now()-hiddenAt<20000||syncTimeout)return;
  const was=localStorage.getItem(BASE_AT),day=today();await loadDB();runAutopilot();if(ymdLocal(new Date(hiddenAt))!==day)deskAuto();
  if(was!==localStorage.getItem(BASE_AT)||ymdLocal(new Date(hiddenAt))!==day)afterSync();
});
addEventListener('online',()=>{if(booted)loadDB().then(afterSync);});
// A page left open all day looks once a minute whether another device saved something
setInterval(async()=>{
  if(!booted||!cloudLoaded||document.hidden||syncTimeout||pushing||!supa)return;
  try{const{data}=await supa.from('lifeos_data').select('updated_at').eq('id','main').single();if(data&&data.updated_at!==localStorage.getItem(BASE_AT)){await loadDB();afterSync();}}catch(e){}
},60000);

// ═══════════════════════════════════════════════════════════════
// UTILS
// ═══════════════════════════════════════════════════════════════
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function fmt(n){n=Number(n)||0;return(n<0?'−':'')+'₹'+Math.abs(n).toLocaleString('en-IN',{maximumFractionDigits:2});}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
let toastT;
function toast(msg,type='info'){
  const t=document.getElementById('toast');t.textContent=msg;
  t.style.borderColor=type==='good'?'var(--green)':type==='bad'?'var(--red)':'var(--amber)';
  t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),4000);
}
function $$(s){return document.querySelectorAll(s);}
function $(s){return document.querySelector(s);}
function daysAgo(n){const d=new Date();d.setDate(d.getDate()-n);return d;}

// ═══════════════════════════════════════════════════════════════
// RESPONSIVE / SIDEBAR
// ═══════════════════════════════════════════════════════════════
function toggleSidebar(){
  const sb=document.getElementById('sidebar');const ov=document.getElementById('sidebar-overlay');
  sb.classList.toggle('open');ov.classList.toggle('open');
}
function closeSidebar(){
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('open');
}

// ═══════════════════════════════════════════════════════════════
// NAVIGATION
// ═══════════════════════════════════════════════════════════════
const PAGE_TITLES={dashboard:'Dashboard',corporate:'Corporate',autopilot:'Autopilot',finance:'Finance Engine',nextplan:'Monthly Planner',credit:'Credit + Invest',invincibles:'Invincibles',skills:'Skills & Learning',tasks:'Tasks & Routine',income:'Income',wrapped:'Wrapped',goals:'Goals & Family',analytics:'Analytics',report:'Reports',sysctl:'System Control',desk:'Mommo’s desk',fitness:'Fitness',mommo:'Mommo AI',lifegram:'LifeGram'};
function greeting(){const h=new Date().getHours();return h<4?'Still up, Charan?':(h<12?'Good morning':h<17?'Good afternoon':'Good evening')+', Charan';}
function navigate(page){
  $$('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.page===page));
  $$('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+page));
  $('#page-title-text').textContent=page==='dashboard'?greeting():(PAGE_TITLES[page]||page);
  $$('#tabbar [data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===page));
  $('#content').scrollTop=0;
  closeSidebar();
  deskSeat(page);
  if(page==='dashboard')renderDashboard();
  if(page==='finance'){renderExpenses();renderFinanceSummary();}
  if(page==='skills')renderSkills();
  if(page==='tasks'){renderTasks();renderHabits();renderTimeBlocks();}
  if(page==='invincibles')renderDebts();
  if(page==='corporate')renderWork();
  if(page==='autopilot')renderAutopilot();
  if(page==='sysctl')renderSystem();
  if(page==='credit'){renderInvestments();renderCibilHistory();}
  if(page==='wrapped')renderWrapped();
  if(page==='nextplan')renderNextPlan();
  if(page==='income'){renderIncome();renderCourses();renderStudents();renderSplits();}
  if(page==='goals'){renderGoals();renderFamily();}
  if(page==='fitness')renderFitness();
  if(page==='mommo')renderMommo();
  if(page==='lifegram')renderLifeGram();
  if(page==='analytics'){renderAnalytics();}
  if(page==='report')renderReportPage();
  if(page==='desk'){renderPhoneAsk();renderDesk();}
  renderIntel(page);
  pageEnter(page);
  saveCurrentPage(page);
}
$$('.nav-item').forEach(n=>n.addEventListener('click',()=>navigate(n.dataset.page)));
// Persist current page across refresh
function saveCurrentPage(page){ try{sessionStorage.setItem('lifeos_page',page);}catch(e){} }
function restoreCurrentPage(){
  const p=sessionStorage.getItem('lifeos_page');
  if(p&&p!=='dashboard'&&document.getElementById('page-'+p)) navigate(p);
}

// ═══════════════════════════════════════════════════════════════
// CLOCK
// ═══════════════════════════════════════════════════════════════
function updateClock(){
  const now=new Date();
  $('#live-clock').textContent=now.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true});
  $('#topbar-date').textContent=now.toLocaleDateString('en-IN',{day:'2-digit',month:'short'});
  const lc=$('#lock-clock');if(lc){lc.textContent=now.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',hour12:true}).replace(/\s*[ap]m/i,'');$('#lock-date').textContent=now.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'});}
  $('#sidebar-date').textContent=now.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});
}
setInterval(updateClock,1000);updateClock();

// ═══════════════════════════════════════════════════════════════
// MODAL
// ═══════════════════════════════════════════════════════════════
function openModal(title,html){$('#modal-title').textContent=title;$('#modal-body').innerHTML=html;$('#modal-overlay').classList.add('open');}
function closeModal(){$('#modal-overlay').classList.remove('open');}
function initCoreListeners(){
  $('#modal-overlay').addEventListener('click',e=>{if(e.target===$('#modal-overlay'))closeModal();});
}

// The page itself never scrolls, only #content does. iOS still pans the window for the keyboard,
// so sheets follow the visible area and everything snaps back when the keyboard closes.
// iPhone keyboards cover the page without resizing it, and iOS slides everything up to reveal a field that is too low.
// So the field is brought to the top part of the screen first, and any leftover slide is undone.
function initShell(){
  const touch=matchMedia('(hover:none) and (pointer:coarse)'),text=e=>e&&/^(INPUT|TEXTAREA)$/.test(e.tagName)&&!/checkbox|radio|range|color|date|time|month|file|button|submit/.test(e.type);
  const high=()=>Math.max(innerHeight,document.body.offsetHeight);
  function lift(e){
    const box=e.closest('#modal,.ql-body,#content');if(!box)return;
    const r=e.getBoundingClientRect(),top=box.getBoundingClientRect().top+20;if(e.id==='mommo-input'){box.scrollTop+=r.top-high()*.4;return;}
    if(r.bottom>high()*.4||r.top<top)box.scrollTop+=r.top-Math.max(top,Math.min(high()*.2,170));
  }
  const settle=()=>{const e=document.activeElement;if(!touch.matches||!scrollY&&!(window.visualViewport&&visualViewport.offsetTop))return;if(!text(e)||e.getBoundingClientRect().bottom+scrollY<high()*.46)scrollTo(0,0);};
  document.addEventListener('focusin',ev=>{const e=ev.target;if(!touch.matches||!text(e))return;document.body.classList.add('kb');lift(e);[60,250,500].forEach(n=>setTimeout(settle,n));});
  document.addEventListener('focusout',()=>setTimeout(()=>{if(!text(document.activeElement)){document.body.classList.remove('kb');scrollTo(0,0);iosFill.regrow();}},160));
  if(window.visualViewport)visualViewport.addEventListener('resize',settle);
}

// Installed on an iPhone with a see-through status bar, iOS lays the page out one status bar short,
// unless the document is taller than that. It also shrinks once the keyboard has been open.
// So: make the document as tall as the screen, measure, and keep it only if the space really arrived.
// Icons added after 25 Dec 2026 start below the status bar and need none of this.
const iosFill=(()=>{
  const r=document.documentElement,full=()=>innerHeight>=innerWidth?Math.max(screen.height,screen.width):Math.min(screen.height,screen.width),wait=n=>new Promise(f=>setTimeout(f,n));
  const inset=()=>{const d=document.createElement('div');d.style.cssText='position:absolute;visibility:hidden;height:var(--safe-t)';document.body.appendChild(d);const h=d.offsetHeight;d.remove();return h;};
  const put=()=>r.style.setProperty('--apph',innerHeight+'px'),short=()=>full()-innerHeight>4;
  let on=false,busy=false;
  function flip(){const a=$('#app'),c=$('#content'),y=c.scrollTop;a.style.display='none';void a.offsetHeight;a.style.display='';c.scrollTop=y;}
  async function start(){
    if(navigator.standalone!==true||inset()<20||!short())return;
    r.style.setProperty('--scr',full()+'px');put();r.classList.add('tall');on=true;
    for(let i=0;i<3&&short();i++){await wait(120+i*180);if(short())flip();put();}
    if(short()){on=false;r.classList.remove('tall');r.style.removeProperty('--apph');}
  }
  async function regrow(){if(!on||busy)return;busy=true;for(let i=0;i<3&&short();i++){flip();await wait(90);put();}put();busy=false;}
  addEventListener('resize',()=>{if(on)put();});
  addEventListener('orientationchange',()=>setTimeout(()=>{if(on){r.style.setProperty('--scr',full()+'px');regrow();}else start();},350));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)on?regrow():start();});
  return{start,regrow,get on(){return on;}};
})();
iosFill.start();
