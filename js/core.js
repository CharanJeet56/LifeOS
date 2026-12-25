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
}
initDB(DB);

function setSyncStatus(s){
  const dot=document.querySelector('.status-dot');
  const lbl=document.getElementById('sync-label');
  if(!dot||!lbl)return;
  const m={idle:['#a391b8','Cloud'],syncing:['#e9c46a','Syncing…'],synced:['#4fd6a0','Synced'],error:['#ff7d8c','Sync failed'],offline:['#cdbfda','Offline']};
  const[c,t]=m[s]||m.idle;dot.style.background=c;lbl.textContent=t;
}
function saveDB(){
  try{if(typeof taxSync==='function')taxSync();}catch(e){console.warn('Tax:',e.message);}
  localStorage.setItem(KEY,JSON.stringify(DB));localStorage.setItem(KEY+'_ts',Date.now().toString());
  clearTimeout(syncTimeout);setSyncStatus('syncing');syncTimeout=setTimeout(()=>{syncTimeout=null;pushToDB();},800);
}
// 'lifeos_fresh' marks a device that has not seen the cloud copy yet. Until it has, it may only read.
const FRESH='lifeos_fresh';
async function pushToDB(){
  if(localStorage.getItem(FRESH)){setSyncStatus('offline');return;}
  if(!supa||!await authToken()){setSyncStatus('offline');return;}
  try{const{error}=await supa.from('lifeos_data').upsert({id:'main',data:DB,updated_at:new Date().toISOString()});if(error)throw error;setSyncStatus('synced');setTimeout(()=>setSyncStatus('idle'),2500);}
  catch(e){console.warn('Sync fail:',e.message);setSyncStatus('error');setTimeout(()=>setSyncStatus('offline'),3000);}
}
async function loadDB(){
  if(!localStorage.getItem(KEY))localStorage.setItem(FRESH,'1');
  try{const s=JSON.parse(localStorage.getItem(KEY));if(s)initDB(s);else initDB({});}catch(e){initDB({});}
  if(!supa||!await authToken()){setSyncStatus('offline');return;}
  setSyncStatus('syncing');
  try{
    const{data,error}=await supa.from('lifeos_data').select('data,updated_at').eq('id','main').single();
    if(error&&error.code!=='PGRST116')throw error;
    if(data&&data.data&&Object.keys(data.data).length>0){
      const cu=new Date(data.updated_at).getTime();const lu=parseInt(localStorage.getItem(KEY+'_ts')||'0');
      if(cu>=lu||localStorage.getItem(FRESH)){initDB(data.data);localStorage.removeItem(FRESH);localStorage.setItem(KEY,JSON.stringify(DB));localStorage.setItem(KEY+'_ts',cu);}
      else await pushToDB(); // this device has newer entries that never reached the cloud
    }else{localStorage.removeItem(FRESH);await pushToDB();}
    cloudLoaded=true;setSyncStatus('synced');setTimeout(()=>setSyncStatus('idle'),2500);
  }catch(e){console.warn('Load fail:',e.message);setSyncStatus('offline');}
}

// Coming back to an open tab: fetch what other devices saved, so an old copy never overwrites it.
// Leaving: send anything still waiting.
let hiddenAt=0;
let booted=false; // true after sign-in and first load
document.addEventListener('visibilitychange',async()=>{
  if(document.hidden){hiddenAt=Date.now();if(syncTimeout){clearTimeout(syncTimeout);syncTimeout=null;pushToDB();}return;}
  if(!booted||!hiddenAt||Date.now()-hiddenAt<20000||syncTimeout)return;
  await loadDB();
  runAutopilot();
  const p=document.querySelector('.page.active');if(p)navigate(p.id.replace('page-',''));
  renderDashboard();
});

// ═══════════════════════════════════════════════════════════════
// UTILS
// ═══════════════════════════════════════════════════════════════
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function fmt(n){return '₹'+Number(n||0).toLocaleString('en-IN');}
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
const PAGE_TITLES={dashboard:'Dashboard',corporate:'Corporate',autopilot:'Autopilot',finance:'Finance Engine',nextplan:'Monthly Planner',credit:'Credit + Invest',invincibles:'Invincibles',skills:'Skills & Learning',tasks:'Tasks & Routine',distraction:'Anti-Distraction',income:'Income & Teaching',goals:'Goals & Family',analytics:'Analytics',report:'Reports',sysctl:'System Control',lifefeed:'LifeFeed',fitness:'Fitness',mommo:'Mommo AI',lifegram:'LifeGram'};
function greeting(){const h=new Date().getHours();return h<4?'Still up, Charan?':(h<12?'Good morning':h<17?'Good afternoon':'Good evening')+', Charan';}
function navigate(page){
  $$('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.page===page));
  $$('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+page));
  $('#page-title-text').textContent=page==='dashboard'?greeting():(PAGE_TITLES[page]||page);
  $$('#tabbar [data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===page));
  $('#content').scrollTop=0;
  closeSidebar();
  if(page==='dashboard')renderDashboard();
  if(page==='finance'){renderExpenses();renderFinanceSummary();}
  if(page==='skills')renderSkills();
  if(page==='tasks'){renderTasks();renderHabits();renderTimeBlocks();}
  if(page==='invincibles')renderDebts();
  if(page==='corporate')renderWork();
  if(page==='autopilot')renderAutopilot();
  if(page==='sysctl')renderSystem();
  if(page==='credit'){renderInvestments();renderCibilHistory();}
  if(page==='distraction')renderDistStats();
  if(page==='nextplan')renderNextPlan();
  if(page==='income'){renderIncome();renderCourses();renderStudents();renderSplits();}
  if(page==='goals'){renderGoals();renderFamily();}
  if(page==='fitness')renderFitness();
  if(page==='mommo')renderMommo();
  if(page==='lifegram')renderLifeGram();
  if(page==='analytics'){renderAnalytics();}
  if(page==='report')renderReportPage();
  if(page==='lifefeed')renderLifeFeed();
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
  $('#live-clock').textContent=now.toTimeString().slice(0,8);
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
