// ═══════════════════════════════════════════════════════════════
// INIT / BOOT
// ═══════════════════════════════════════════════════════════════
function init(){
  renderDashboard();renderTimeBlocks();renderHabits();
  updateCibilDisplay();
  // Restore balance input
  if($('#balance-input'))$('#balance-input').value=DB.settings.balance||'';
  // Restore auto-reset selects
  const ar=DB.settings.autoReset||{};
  if($('#autoreset-daily'))$('#autoreset-daily').value=ar.daily||'';
  if($('#autoreset-weekly'))$('#autoreset-weekly').value=ar.weekly||'';
  // Set default date on expense pickers to today
  const t=today();
  if(document.getElementById('exp-date-picker'))document.getElementById('exp-date-picker').value=t;
  initCoreListeners();
  initSettingsListeners();
}

// ═══════════════════════════════════════════════════════════════
// LOCK SCREEN
// ═══════════════════════════════════════════════════════════════
const LOCK_KEY     = 'lifeos_pw_2'; // new key, so older saved passwords stop working
const LOCK_SESSION = 'lifeos_session';

function lockGetPw(){
  return localStorage.getItem(LOCK_KEY) || '';
}

function lockCheck(){
  // If session is still valid (same browser tab session), skip lock
  if(sessionStorage.getItem(LOCK_SESSION) === 'unlocked'){
    document.getElementById('lock-screen').style.display = 'none';
    return;
  }
  // Number pad on phones when the password is all digits
  document.getElementById('lock-input').inputMode=/^\d*$/.test(lockGetPw())?'numeric':'text';
  lockLabel();
  setTimeout(()=>{
    const inp = document.getElementById('lock-input');
    if(inp) inp.focus();
  }, 100);
}

function lockLabel(){
  const first=!lockGetPw();
  document.querySelector('#pin>.lock-label').textContent=first?'Choose a PIN for this device':'Enter your PIN';
  document.querySelector('#pin>.lock-btn').textContent=first?'Set PIN':'Unlock';
  document.querySelector('#pin>.lock-change-link').hidden=first;
}

// Unlock as soon as the right password is typed
function lockTyping(){
  const pin=lockGetPw();if(pin&&document.getElementById('lock-input').value===pin)lockSubmit();
}

function lockSubmit(){
  const inp = document.getElementById('lock-input');
  const err = document.getElementById('lock-error');
  const val = inp.value.trim();

  if(!val){ err.textContent = 'Enter your PIN'; return; }

  // First time on this device: what you type becomes the PIN
  if(!lockGetPw()){
    if(val.length < 4){ err.textContent = 'Use at least 4 digits'; return; }
    localStorage.setItem(LOCK_KEY, val);
  }
  if(val === lockGetPw()){
    // Correct — unlock
    sessionStorage.setItem(LOCK_SESSION, 'unlocked');
    const screen = document.getElementById('lock-screen');
    screen.style.transition = 'opacity .4s';
    screen.style.opacity = '0';
    setTimeout(()=>{ screen.style.display = 'none'; }, 400);
    err.textContent = '';
  } else {
    // Wrong — shake + error
    inp.value = '';
    err.textContent = 'Wrong PIN. Try again.';
    inp.style.borderColor = 'var(--red)';
    inp.classList.remove('wrong'); void inp.offsetWidth; inp.classList.add('wrong');
    setTimeout(()=>{
      inp.style.borderColor = '';
      err.textContent = '';
    }, 2000);
  }
}

function lockShowChange(){
  const panel = document.getElementById('lock-change-panel');
  panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
  if(panel.style.display === 'block'){
    document.getElementById('lock-cur-pw').focus();
  }
}

function lockChangePassword(){
  const cur  = document.getElementById('lock-cur-pw').value.trim();
  const nw   = document.getElementById('lock-new-pw').value.trim();
  const conf = document.getElementById('lock-conf-pw').value.trim();
  const err  = document.getElementById('lock-change-error');

  if(cur !== lockGetPw()){
    err.textContent = 'Current PIN is wrong.'; return;
  }
  if(!nw || nw.length < 3){
    err.textContent = 'New PIN must be at least 3 characters.'; return;
  }
  if(nw !== conf){
    err.textContent = 'PINs do not match.'; return;
  }

  localStorage.setItem(LOCK_KEY, nw);lockLabel();
  err.style.color = '#4fd6a0';
  err.textContent = 'PIN changed. Unlocking…';

  setTimeout(()=>{
    sessionStorage.setItem(LOCK_SESSION, 'unlocked');
    const screen = document.getElementById('lock-screen');
    screen.style.transition = 'opacity .4s';
    screen.style.opacity = '0';
    setTimeout(()=>{ screen.style.display = 'none'; }, 400);
  }, 1000);
}

// Also add a "Lock" option in the UI (called from sidebar)
function lockApp(){
  sessionStorage.removeItem(LOCK_SESSION);
  location.reload();
}

// ═══════════════════════════════════════════════════════════════
// SIGN IN — a real account. The PIN above is only a quick lock on a signed-in device.
// ═══════════════════════════════════════════════════════════════
let signedIn=null,leaving=false;
function showSignIn(on){
  document.getElementById('signin').hidden=!on;
  document.getElementById('pin').hidden=on;
}
async function signInSubmit(ev){
  ev.preventDefault();
  const btn=document.getElementById('signin-btn'),err=document.getElementById('signin-error');
  err.textContent='';btn.disabled=true;btn.textContent='Signing in…';
  try{
    if(!supa)throw new Error('offline');
    const{error}=await supa.auth.signInWithPassword({email:document.getElementById('signin-email').value.trim(),password:document.getElementById('signin-pw').value});
    if(error)throw error;
    document.getElementById('signin-pw').value='';
    sessionStorage.setItem(LOCK_SESSION,'unlocked');
    signedIn();
  }catch(e){
    const m=String(e.message||e);
    err.textContent=/invalid login/i.test(m)?'Wrong email or password.':/rate|too many/i.test(m)?'Too many tries. Wait a minute, then try again.':/fetch|network|offline/i.test(m)?'No connection. Check your internet and try again.':m;
  }
  btn.disabled=false;btn.textContent='Sign in';
}
// Signing out also removes the copy of your data kept in this browser
async function signOut(){
  if(!confirm('Sign out of LifeOS on this device?'))return;
  if(syncTimeout){clearTimeout(syncTimeout);syncTimeout=null;await pushToDB();}
  const unsent=await hasUnsent();
  if(unsent&&!confirm('Some entries have not reached the cloud yet and will be lost. Sign out anyway?'))return;
  leaving=true;
  try{await supa.auth.signOut({scope:'local'});}catch(e){}
  Object.keys(localStorage).forEach(k=>{if(/^(lifeos_|mommo_|sb-)/.test(k))localStorage.removeItem(k);});
  sessionStorage.clear();location.reload();
}
async function changeAccountPassword(ev){
  ev.preventDefault();
  const cur=$('#pw-cur').value,nw=$('#pw-new').value,msg=$('#pw-msg'),btn=$('#pw-btn');
  const say=(t,good)=>{msg.textContent=t;msg.style.color=good?'var(--green)':'var(--red)';};
  if(nw!==$('#pw-conf').value)return say('The two new passwords do not match.');
  if(nw===cur)return say('Choose a password different from the current one.');
  btn.disabled=true;btn.textContent='Changing…';say('');
  try{
    const{data:{session}}=await supa.auth.getSession();
    if(!session)throw new Error('Sign in again first.');
    const chk=await supa.auth.signInWithPassword({email:session.user.email,password:cur});
    if(chk.error)throw new Error(/invalid login/i.test(chk.error.message)?'Current password is wrong.':chk.error.message);
    const up=await supa.auth.updateUser({password:nw,current_password:cur});
    if(up.error)throw up.error;
    const others=await supa.auth.signOut({scope:'others'});
    $('#pw-form').reset();
    say('Password changed.'+(others.error?'':' Other devices will need to sign in again.'),true);
  }catch(e){say(/fetch|network/i.test(e.message)?'No connection. Try again.':e.message);}
  btn.disabled=false;btn.textContent='Change password';
}
const hasUnsent=async()=>!localStorage.getItem(BASE_AT)||isDirty();
async function ensureSignedIn(){
  if(await authToken()){localStorage.setItem('lifeos_signed','1');return;}
  // Offline with an expired token: the saved sign-in is still there, so open the local copy
  if(Object.keys(localStorage).some(k=>/^sb-.*-auth-token$/.test(k)))return;
  sessionStorage.removeItem(LOCK_SESSION);
  document.getElementById('lock-screen').style.cssText='';
  showSignIn(true);
  await new Promise(r=>{signedIn=r;});
  if(!localStorage.getItem('lifeos_signed'))localStorage.setItem(FRESH,'1');
  localStorage.setItem('lifeos_signed','1');
  showSignIn(false);
  document.getElementById('lock-screen').style.display='none';
}

async function boot(){
  await ensureSignedIn();
  lockCheck();
  // This device's own copy opens at once. The cloud copy is checked right after, and merged in.
  let quick=false;if(!localStorage.getItem(FRESH))try{const l=JSON.parse(localStorage.getItem(KEY));if(l&&l.expenses){initDB(l);quick=true;}}catch(e){}
  if(!quick)await loadDB();
  buildDash();initKit();initSystem();initShell();
  init();if(!quick){runAutopilot();initLifeGram();}
  const st=(DB.settings.look||{}).start;
  if(sessionStorage.getItem('lifeos_page'))restoreCurrentPage();else if(st&&st!=='dashboard')navigate(st);
  if(document.querySelector('#page-dashboard.active'))$('#page-title-text').textContent=greeting();
  initQuickLog();
  booted=true;
  if(quick){const was=localStorage.getItem(BASE_AT);await loadDB();runAutopilot();if(was!==localStorage.getItem(BASE_AT))afterSync();initLifeGram();}
  deskStart();
  if(supa)supa.auth.getSession().then(({data})=>{if(data.session){$('#acct-email').textContent='Signed in as '+data.session.user.email;$('#pw-user').value=data.session.user.email;}});
  if(supa)supa.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT'&&!leaving)location.reload();});
}
boot();
// Fast opening, and opening without a connection
if('serviceWorker'in navigator&&(location.protocol==='https:'||location.search==='?sw'))addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
