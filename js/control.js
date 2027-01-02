// ═══════════════════════════════════════════════════════════════
// CONTROL — every rule of the app in one list, so nothing needs a code change
//
// ctl('court.days') gives your value, or the built-in one. Only what you change is saved, in settings.ctl.
// [key, label, hint, type, built-in value, extra]   types: num, on, pick, time, slide
// An entry with get and set belongs to a setting that already lives somewhere else.
// ═══════════════════════════════════════════════════════════════
const WEEK_DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const CTL=[
  ['Cabinet meeting','messages-square',[
    ['meet.on','Hold a meeting every week','','on',true],
    ['meet.day','Meeting day','','pick',6,{o:WEEK_DAYS.map((d,i)=>[i,d])}],
    ['meet.time','Meeting time','It is written at this time, before you open the app','time','05:00'],
    ['meet.len','How long the debate is','','pick',34,{o:[[18,'Short'],[26,'Normal'],[34,'Long'],[44,'Very long']]}],
    ['meet.call','They call you to answer','','pick',2,{o:[[1,'Often'],[2,'If serious'],[3,'If very serious'],[99,'Never']]}],
    ['meet.hit','Support lost for a broken promise','The same number, halved, is won for a kept one','num',4,{min:0,max:20,u:'%'}]]],
  ['Court and laws','shield',[
    ['court.on','Breaking a law goes to court','','on',true],
    ['court.days','Days to answer, pay or finish a task','','num',3,{min:1,max:14,u:'days'}],
    ['fine.min','First fine','','num',20,{min:0,max:5000,step:10,u:'₹'}],
    ['fine.step','Added each time you break it again','','num',20,{min:0,max:2000,step:10,u:'₹'}],
    ['fine.max','Biggest fine','','num',100,{min:0,max:10000,step:10,u:'₹'}],
    ['tax.one','One expense pays only its highest tax','','on',true,{get:()=>lgWorld().oneTax!==false,set:v=>{lgWorld().oneTax=v;}}]]],
  ['Elections and protests','vote',[
    ['quiet.days','Days with no ruler before voting','','num',7,{min:0,max:30,u:'days'}],
    ['protest.on','People protest about unused tax money','','on',true],
    ['idle.days','Days before they protest','They warn you a week earlier','num',30,{min:3,max:180,u:'days'}],
    ['protest.hit','Support lost when a protest begins','','num',8,{min:0,max:30,u:'%'}]]],
  ['Budget and office hours','building-2',[
    ['budget.on','The president presents a budget every month','','on',true],
    ['budget.day','Budget day of the month','','num',1,{min:1,max:22,u:''}],
    ['hours.on','Watch my office hours','','on',true,{get:()=>hrCfg().on,set:v=>{hrCfg().on=v;}}],
    ['hours.lim','A long office day is','','num',10,{min:6,max:16,step:.5,u:'hours',get:()=>+(hrCfg().lim/60).toFixed(2),set:v=>{const h=hrCfg();h.lim=Math.round(v*60);const r=hrRuns(h.lim).now;if(r.length>=2&&!h.done[r[0]])h.done[r[0]]=Math.min(r.length,5);}}],
    ['hours.run','Long days in a row before they protest','','num',3,{min:2,max:10,u:'days'}],
    ['hours.need','Days to go home on time after court','','num',2,{min:1,max:7,u:'days'}]]],
  ['LifeGram','heart',[
    ['lg.every','New posts by themselves','','pick',6,{o:()=>LG_EVERY,get:()=>lgWorld().every,set:v=>{lgWorld().every=+v;}}],
    ['lg.heat','How they talk','','pick','spicy',{o:[['gentle','Gentle'],['spicy','Spicy'],['savage','Savage']],get:()=>lgWorld().heat,set:v=>{lgWorld().heat=v;}}],
    ['lg.keep','Posts kept in the feed','Older ones are removed','num',150,{min:30,max:400,step:10,u:'posts'}],
    ['lg.secret','Likes needed to hear a secret','','num',3,{min:0,max:20,u:'likes'}]]],
  ['Money','wallet',[
    ['money.day','Daily limit','','num',0,{min:0,max:100000,step:10,u:'₹',get:()=>DB.settings.dailyBudget||0,set:v=>{DB.settings.dailyBudget=v;}}],
    ['money.month','Monthly budget','','num',15000,{min:0,max:1000000,step:500,u:'₹',get:()=>DB.settings.budget||0,set:v=>{DB.settings.budget=v;}}],
    ['money.side','Side income goal a month','','num',10000,{min:0,max:1000000,step:500,u:'₹',get:()=>DB.settings.sideGoal||0,set:v=>{DB.settings.sideGoal=v;}}],
    ['money.big','A weekly biggest spend turns red above','','num',1000,{min:50,max:100000,step:50,u:'₹'}],
    ['money.waste','Waste turns red above this part of spending','','num',5,{min:0,max:100,u:'%'}],
    ['money.times','People gossip when one expense is this many daily limits','','num',2,{min:1,max:20,step:.5,u:'times'}],
    ['split.days','Remind me to collect from friends after','','num',3,{min:0,max:60,u:'days'}]]],
  ['Study, tasks and points','graduation-cap',[
    ['study.goal','Study goal a week','','num',15,{min:1,max:100,u:'hours'}],
    ['study.ok','Study turns green from','','num',10,{min:0,max:100,u:'hours'}],
    ['task.wins','Finished tasks a week that count as good','','num',3,{min:1,max:100,u:'tasks'}],
    ['xp.high','Points for a top priority task','','num',20,{min:0,max:500,step:5,u:'XP'}],
    ['xp.medium','Points for a medium task','','num',10,{min:0,max:500,step:5,u:'XP'}],
    ['xp.low','Points for a small task','','num',5,{min:0,max:500,step:5,u:'XP'}]]],
  ['Life score','award',[
    ['score.savings','Savings','How much each part counts. Only the balance between them matters.','slide',15],
    ['score.waste','Little waste','','slide',15],['score.invincible','Promises kept','','slide',15],['score.side','Side income','','slide',15],['score.study','Study','','slide',10],['score.attendance','Office days','','slide',15],['score.tasks','Tasks done','','slide',15],
    ['score.ok','A good score starts at','','num',60,{min:10,max:100,u:'of 100'}]]]
];
const CTL_MAP={};CTL.forEach(g=>g[2].forEach(c=>CTL_MAP[c[0]]=c));
function ctl(k){
  const c=CTL_MAP[k],x=c[5]||{};if(typeof DB==='undefined'||!DB||!DB.settings)return c[4];
  if(x.get)try{const v=x.get();return v==null?c[4]:v;}catch(e){return c[4];}
  const v=(DB.settings.ctl||{})[k];return v==null?c[4]:v;
}
// Rules the older code knows by name
Object.entries({COURT_DAYS:'court.days',FINE_MIN:'fine.min',FINE_MAX:'fine.max',FINE_STEP:'fine.step',IDLE_DAYS:'idle.days',QUIET_DAYS:'quiet.days',HR_RUN:'hours.run',HR_NEED:'hours.need',SECRET_LIKES:'lg.secret',STUDY_GOAL:'study.goal'}).forEach(([n,k])=>Object.defineProperty(window,n,{get:()=>ctl(k)}));
Object.defineProperty(window,'WARN_DAYS',{get:()=>Math.max(1,IDLE_DAYS-7)});

const ctlChanged=k=>{const c=CTL_MAP[k];return String(ctl(k))!==String(c[4])&&!(c[5]||{}).get;};
function ctlSet(k,v,quiet){
  const c=CTL_MAP[k],x=c[5]||{},was=ctl(k);
  if(c[3]==='num'||c[3]==='slide'){v=parseFloat(v);if(isNaN(v)){ctlDraw(k);return;}v=Math.min(x.max==null?40:x.max,Math.max(x.min||0,v));v=Math.round(v*100)/100;}
  if(c[3]==='pick'&&typeof c[4]==='number')v=+v;
  if(k==='fine.min'&&v>FINE_MAX)DB.settings.ctl={...(DB.settings.ctl||{}),'fine.max':v};
  if(x.set)x.set(v);else{const o={...(DB.settings.ctl||{})};if(String(v)===String(c[4]))delete o[k];else o[k]=v;DB.settings.ctl=o;}
  saveDB();ctlDraw(k);if(/^meet/.test(k)&&typeof mtMoved==='function')mtMoved();
  if(!quiet&&String(was)!==String(v))undoBar('Saved',()=>{ctlSet(k,was,true);});
}
function ctlReset(){
  const n=Object.keys(DB.settings.ctl||{}).length,old=DB.settings.ctl;if(!n){toast('Everything is at its built-in value','info');return;}
  DB.settings.ctl={};saveDB();renderControls();undoBar(n+' rule'+(n>1?'s':'')+' back to built-in',()=>{DB.settings.ctl=old;saveDB();renderControls();});
}
function ctlInput(c){
  const[k,label,,type,,x={}]=c,v=ctl(k),id='ct-'+k.replace('.','-');
  if(type==='on')return`<button class="sw ${v?'on':''}" id="${id}" role="switch" aria-checked="${!!v}" aria-label="${E(label)}" onclick="ctlSet('${k}',${!v})"><i></i></button>`;
  if(type==='pick')return`<select id="${id}" aria-label="${E(label)}" onchange="ctlSet('${k}',this.value)">${(typeof x.o==='function'?x.o():x.o).map(o=>`<option value="${o[0]}" ${String(o[0])===String(v)?'selected':''}>${E(o[1])}</option>`).join('')}</select>`;
  if(type==='time')return`<span onfocusout="const h=this.querySelector('input[type=hidden]');setTimeout(()=>{if(h.value&&h.value!==ctl('${k}'))ctlSet('${k}',h.value)},60)" onclick="if(event.target.tagName==='BUTTON')setTimeout(()=>{const h=this.querySelector('input[type=hidden]');if(h.value&&h.value!==ctl('${k}'))ctlSet('${k}',h.value)},60)">${timeField(id,v,label)}</span>`;
  if(type==='slide')return`<span class="ct-s"><input type="range" min="0" max="40" value="${v}" aria-label="${E(label)}" oninput="this.nextElementSibling.textContent=ctlShare('${k}',+this.value)" onchange="ctlSet('${k}',this.value)"/><b>${ctlShare(k,v)}</b></span>`;
  const s=x.step||1;return`<span class="ct-n">${x.u==='₹'?'<em>₹</em>':''}<span class="step"><button aria-label="Less, ${E(label)}" onclick="ctlSet('${k}',${v}-${s})">−</button><input inputmode="decimal" id="${id}" aria-label="${E(label)}" value="${v}" style="width:${Math.max(52,String(v).length*12+18)}px" onchange="ctlSet('${k}',this.value)"/><button aria-label="More, ${E(label)}" onclick="ctlSet('${k}',${v}+${s})">+</button></span>${x.u&&x.u!=='₹'?`<em>${x.u}</em>`:''}</span>`;
}
const SCORE_KEYS=['savings','waste','invincible','side','study','attendance','tasks'];
const ctlShare=(k,v)=>{const t=total(SCORE_KEYS,x=>'score.'+x===k?v:ctl('score.'+x));return(t?Math.round(v/t*100):0)+'%';};
const ctlRow=c=>`<div class="ct ${ctlChanged(c[0])?'mine':''}" data-k="${c[0]}"><div><span>${E(c[1])}</span>${c[2]?`<small>${E(c[2])}</small>`:''}${ctlChanged(c[0])?`<button class="link" onclick="ctlSet('${c[0]}',CTL_MAP['${c[0]}'][4])">Built-in: ${E(ctlText(c))}</button>`:''}</div>${ctlInput(c)}</div>`;
function ctlText(c){const[,,,t,d,x={}]=c;if(t==='on')return d?'on':'off';if(t==='pick'){const o=(typeof x.o==='function'?x.o():x.o).find(o=>String(o[0])===String(d));return o?o[1]:d;}if(t==='time')return time12(d);return(x.u==='₹'?'₹':'')+d+(x.u&&x.u!=='₹'?' '+x.u:'');}
function ctlDraw(k){
  if(/^score/.test(k)){renderControls();return;}
  const el=$(`.ct[data-k="${k}"]`);if(el)el.outerHTML=ctlRow(CTL_MAP[k]);const r=$('#ct-reset');if(r)r.hidden=!Object.keys(DB.settings.ctl||{}).length;
}
let ctlFind='';
function renderControls(){
  const el=$('#ct-list');if(!el)return;const q=ctlFind.toLowerCase().trim(),hit=(c,g)=>!q||(c[1]+' '+c[2]+' '+g).toLowerCase().includes(q);
  const l=CTL.map(([g,ic,cs])=>[g,ic,cs.filter(c=>hit(c,g))]).filter(x=>x[2].length);
  el.innerHTML=l.map(([g,ic,cs])=>`<section class="card ct-g"><h2>${ico(ic)}${E(g)}</h2>${cs.map(ctlRow).join('')}${g==='Cabinet meeting'&&!q?'<button class="btn btn-outline btn-sm mt16" onclick="seatsOpen()">Choose who sits in the cabinet</button>':''}${g==='Study, tasks and points'&&!q?'<button class="btn btn-outline btn-sm mt16" onclick="goQuests()">Edit quests and their points</button>':''}${g==='Court and laws'&&!q?`<button class="btn btn-outline btn-sm mt16" onclick="navigate('lifegram');lgSetTab('laws')">Open laws and taxes</button>`:''}</section>`).join('')||`<p class="text-dim">No rule has “${E(ctlFind)}” in it. Try a shorter word.</p>`;
  $('#ct-reset').hidden=!Object.keys(DB.settings.ctl||{}).length;
}

// ── Drag and drop, with a finger, a mouse or the arrow keys ────
// Rows are .srt[data-g=kind] with a .grip inside. Lists are [data-l=kind]. A row can move to any list of its kind.
const GRIP=l=>`<button type="button" class="grip" aria-label="Move ${E(l)}. Use the up and down keys, or drag."><i></i></button>`;
function sortable(root,done){
  root.onkeydown=e=>{const g=e.target.closest('.grip');if(!g||!/^Arrow(Up|Down)$/.test(e.key))return;e.preventDefault();const it=g.closest('.srt'),up=e.key==='ArrowUp',k=it.dataset.g;
    let to=up?it.previousElementSibling:it.nextElementSibling;
    if(to&&to.matches('.srt'))up?to.before(it):to.after(it);else{const ls=[...root.querySelectorAll(`[data-l="${k}"]`)],n=ls[ls.indexOf(it.parentElement)+(up?-1:1)];if(!n)return;up?n.append(it):n.prepend(it);}
    g.focus();done(it);};
  root.onpointerdown=e=>{
    const g=e.target.closest('.grip');if(!g||e.button>0)return;e.preventDefault();const it=g.closest('.srt'),k=it.dataset.g,sc=it.closest('#modal')||$('#content');let y=e.clientY,x=e.clientX,moved=false;
    root.classList.add('sorting');root.dataset.sort=k;it.classList.add('dragging');
    if(k==='sec')sc.scrollTop+=it.getBoundingClientRect().top-y+24; // the other pages fold away, so keep this row under the finger
    const place=()=>{const el=document.elementFromPoint(x,y);if(!el||!root.contains(el))return;const o=el.closest(`.srt[data-g="${k}"]`);
      if(o&&o!==it){const r=o.getBoundingClientRect(),b=y<r.top+r.height/2?o:o.nextElementSibling;if(b!==it&&it.nextElementSibling!==b||it.parentElement!==o.parentElement){o.parentElement.insertBefore(it,b);moved=true;}}
      else if(!o){const l=el.closest(`[data-l="${k}"]`);if(l&&l!==it.parentElement){l.append(it);moved=true;}}};
    const roll=setInterval(()=>{const r=sc.getBoundingClientRect(),d=y<r.top+70?-12:y>r.bottom-90?12:0;if(d){sc.scrollTop+=d;place();}},16);
    // Listening on the window: a row that moves in the page would lose the finger
    const mv=v=>{if(v.pointerId!==e.pointerId)return;v.preventDefault();x=v.clientX;y=v.clientY;place();},up=v=>{if(v.pointerId!==e.pointerId)return;clearInterval(roll);window.removeEventListener('pointermove',mv);['pointerup','pointercancel'].forEach(n=>window.removeEventListener(n,up));root.classList.remove('sorting');delete root.dataset.sort;it.classList.remove('dragging');if(moved)done(it);};
    window.addEventListener('pointermove',mv,{passive:false});['pointerup','pointercancel'].forEach(n=>window.addEventListener(n,up));
  };
}

// ── Arrange: menu, phone bar, LifeGram tabs, dashboard ─────────
let NAV_DEF=null;
const NAV_NAMES={...PAGE_TITLES};
const navNow=()=>{ // your layout, with any page that is new in the app added to its usual section
  const L=JSON.parse(JSON.stringify((DB.settings.look||{}).nav||NAV_DEF)),has=new Set(L.flatMap(s=>s.p)),all=new Set(NAV_DEF.flatMap(s=>s.p));L.forEach(s=>s.p=s.p.filter(p=>all.has(p)));
  NAV_DEF.forEach(d=>d.p.forEach(p=>{if(!has.has(p))(L.find(s=>s.s===d.s)||L[L.length-1]).p.push(p);}));return L;
};
function applyNav(){
  const nav=$('#sidebar nav');if(!NAV_DEF){NAV_DEF=[];[...nav.children].forEach(n=>n.matches('.nav-section')?NAV_DEF.push({s:n.textContent,p:[]}):NAV_DEF[NAV_DEF.length-1].p.push(n.dataset.page));}
  const s=DB.settings.look||{},nm=s.names||{},by=new Map([...$$('.nav-item')].map(n=>[n.dataset.page,n]));
  Object.keys(NAV_NAMES).forEach(p=>{PAGE_TITLES[p]=nm[p]||NAV_NAMES[p];const n=by.get(p);if(n)n.lastChild.textContent=PAGE_TITLES[p];});
  const sig=JSON.stringify(navNow());if(nav.dataset.sig!==sig){nav.dataset.sig=sig;const f=document.createDocumentFragment();navNow().forEach(x=>{if(!x.p.some(p=>by.get(p)))return;const h=document.createElement('div');h.className='nav-section';h.textContent=x.s;f.append(h);x.p.forEach(p=>f.append(by.get(p)));});nav.replaceChildren(f);}
  let sec=null,n=0;[...nav.children].forEach(c=>{if(c.matches('.nav-section')){if(sec)sec.hidden=!n;sec=c;n=0;}else if(!(s.hide||[]).includes(c.dataset.page))n++;});if(sec)sec.hidden=!n;
  const bar=s.bar||['dashboard','finance','mommo'],b=[...$$('#tabbar button[data-tab]')];bar.forEach((p,i)=>{if(!b[i]||!by.get(p)||b[i].dataset.tab===p&&!nm[p])return;b[i].dataset.tab=p;b[i].setAttribute('onclick',`navigate('${p}')`);b[i].innerHTML=by.get(p).querySelector('.ni').innerHTML+E(({dashboard:'Home',finance:'Money',mommo:'Mommo'})[p]&&!nm[p]?({dashboard:'Home',finance:'Money',mommo:'Mommo'})[p]:PAGE_TITLES[p].split(/ [&+]| /)[0]);b[i].classList.toggle('active',!!$('#page-'+p+'.active'));});
  const tb=$('#lg-tabs'),ord=s.tabs||[];if(tb&&ord.length)ord.forEach(t=>{const x=tb.querySelector(`[data-t="${t}"]`);if(x)tb.append(x);});
}
const lookSet=(k,v)=>{DB.settings.look={...(DB.settings.look||{}),[k]:v};saveDB();applyLook();};
function renderArrange(){
  const el=$('#ar-body');if(!el)return;const s=DB.settings.look||{},hide=s.hide||[],L=navNow(),by=p=>document.querySelector(`.nav-item[data-page="${p}"]`);
  const eye=(p,on)=>['dashboard','sysctl'].includes(p)?'':`<button class="icon-b" aria-label="${on?'Hide':'Show'} ${E(PAGE_TITLES[p])}" onclick="arEye('${p}',${!on})">${ico(on?'eye':'eye-off')}</button>`;
  el.innerHTML=`<section class="card" id="ar-nav"><div class="dash-head"><h2>Menu</h2><span class="dl-h"><button class="link" onclick="arSection()">Add a section</button>${s.nav||s.names?'<button class="link" onclick="arReset()">Reset</button>':''}</span></div><p class="text-dim text-sm">Hold the dots and drag. Move a page to any section.</p><div data-l="sec">${L.map((x,i)=>`<div class="srt ar-sec" data-g="sec" data-s="${E(x.s)}"><header>${GRIP(x.s)}<b>${E(x.s)}</b><button class="icon-b" aria-label="Rename ${E(x.s)}" onclick="arSection(${i})">${ico('pencil-line')}</button></header><div data-l="pg">${x.p.map(p=>`<div class="srt ar-pg ${hide.includes(p)?'off':''}" data-g="pg" data-p="${p}">${GRIP(PAGE_TITLES[p])}<span class="ar-i">${by(p).querySelector('.ni').innerHTML}</span><span>${E(PAGE_TITLES[p])}</span><button class="icon-b" aria-label="Rename ${E(PAGE_TITLES[p])}" onclick="arName('${p}')">${ico('pencil-line')}</button>${eye(p,!hide.includes(p))}</div>`).join('')}</div></div>`).join('')}</div></section>
  <div><section class="card mb14"><div class="dash-head"><h2>Phone bar</h2></div><p class="text-dim text-sm">The plus and More stay where they are.</p>${(s.bar||['dashboard','finance','mommo']).map((p,i)=>`<div class="form-row"><label for="ar-b${i}">${['First','Second','Third'][i]} button</label><select id="ar-b${i}" onchange="arBar(${i},this.value)">${L.flatMap(x=>x.p).map(q=>`<option value="${q}" ${q===p?'selected':''}>${E(PAGE_TITLES[q])}</option>`).join('')}</select></div>`).join('')}</section>
  <section class="card mb14" id="ar-tabs"><div class="dash-head"><h2>LifeGram tabs</h2></div><div data-l="tab">${[...$$('#lg-tabs button')].map(b=>`<div class="srt ar-pg" data-g="tab" data-t="${b.dataset.t}">${GRIP(b.textContent)}<span>${E(b.textContent)}</span></div>`).join('')}</div></section>
  <section class="card" id="ar-dash"><div class="dash-head"><h2>Dashboard</h2></div><div data-l="ds">${dashCfg().order.map(k=>{const on=!dashCfg().off.includes(k),n=DASH.find(x=>x[0]===k)[1];return`<div class="srt ar-pg ${on?'':'off'}" data-g="ds" data-d="${k}">${GRIP(n)}<span>${E(n)}</span><button class="icon-b" aria-label="${on?'Hide':'Show'} ${E(n)}" onclick="arDash('${k}',${!on})">${ico(on?'eye':'eye-off')}</button></div>`;}).join('')}</div></section></div>`;
  sortable($('#ar-nav'),()=>{lookSet('nav',[...$$('#ar-nav .ar-sec')].map(x=>({s:x.dataset.s,p:[...x.querySelectorAll('.ar-pg')].map(p=>p.dataset.p)})));});
  sortable($('#ar-tabs'),()=>lookSet('tabs',[...$$('#ar-tabs .srt')].map(x=>x.dataset.t)));
  sortable($('#ar-dash'),()=>{dashCfg().order=[...$$('#ar-dash .srt')].map(x=>x.dataset.d);saveDB();if($('#dash'))applyDash();});
}
function arEye(p,on){const h=new Set((DB.settings.look||{}).hide||[]);on?h.delete(p):h.add(p);lookSet('hide',[...h]);renderArrange();}
function arDash(k,on){const d=dashCfg();d.off=d.off.filter(x=>x!==k);if(!on)d.off.push(k);saveDB();if($('#dash'))applyDash();renderArrange();}
function arBar(i,p){const b=[...((DB.settings.look||{}).bar||['dashboard','finance','mommo'])],j=b.indexOf(p);if(j>=0)b[j]=b[i];b[i]=p;lookSet('bar',b);renderArrange();}
function arName(p){openEditor({title:'Rename this page',value:{n:PAGE_TITLES[p]},fields:[{k:'n',label:'Name',full:1,hint:'Leave it empty for the usual name, '+E(NAV_NAMES[p])+'.'}],onSave:o=>{const m={...((DB.settings.look||{}).names||{})},v=qlClean(o.n).slice(0,28);if(!v||v===NAV_NAMES[p])delete m[p];else m[p]=v;lookSet('names',m);renderArrange();if($('#page-sysctl.active'))$('#page-title-text').textContent=PAGE_TITLES.sysctl;}});}
function arSection(i){
  const L=navNow(),x=L[i];openEditor({title:x?'Rename this section':'New section',value:{n:x?x.s:''},fields:[{k:'n',label:'Name',req:1,full:1}],...(x&&!x.p.length?{del:()=>{L.splice(i,1);lookSet('nav',L);renderArrange();}}:{}),onSave:o=>{const v=qlClean(o.n).slice(0,24);if(L.some((s,j)=>j!==i&&s.s===v)){toast('There is already a section with this name','bad');return false;}if(x)x.s=v;else L.push({s:v,p:[]});lookSet('nav',L);renderArrange();if(!x)toast('Drag pages into it. An empty section stays hidden.','info');}});
}
function arReset(){const s=DB.settings.look||{},old={nav:s.nav,names:s.names};DB.settings.look={...s};delete DB.settings.look.nav;delete DB.settings.look.names;saveDB();applyLook();renderArrange();undoBar('Menu is back to normal',()=>{Object.assign(DB.settings.look,old);saveDB();applyLook();renderArrange();});}

// ── Who sits in the cabinet ────────────────────────────────────
function seatsOpen(){
  const s=mtSeats(),inn=[...s.gov,...s.opp,...s.mid],out=lgActive().map(m=>m.id).filter(x=>!inn.includes(x)),row=id=>{const m=lgMember(id),p=lgParty(m.party)||{};return`<div class="srt ar-pg" data-g="seat" data-m="${E(id)}">${GRIP(m.name)}${lgFace(id,'sm')}<span><b>${E(m.name)}</b><small>${E(m.role||'')}, ${E(p.name||'')}</small></span></div>`;};
  openModal('Who sits in the cabinet',`<div id="seat-ed"><p class="text-dim">Drag people in or out. The president always has a chair.</p><h3>In the meeting</h3><div data-l="seat" id="seat-in">${inn.map(row).join('')}</div><h3>Watching from outside</h3><div data-l="seat" id="seat-out">${out.map(row).join('')}</div></div><div class="flex gap8 mt16">${lgWorld().seats?'<button class="btn btn-outline btn-sm" onclick="delete lgWorld().seats;saveDB();seatsOpen()">Let the app choose</button>':''}</div>`);
  sortable($('#seat-ed'),()=>{const l=[...$$('#seat-in .srt')].map(x=>x.dataset.m);if(l.length<3){toast('A meeting needs at least 3 people','bad');seatsOpen();return;}lgWorld().seats=l;saveDB();mtMoved();});
}

// ── Categories and words ───────────────────────────────────────
const CAT_DEF=[...QL_CATS],CAT_FIXED=['EMI','Other'];
const catsNow=()=>{const l=(DB.settings.cats||CAT_DEF).filter(c=>!CAT_FIXED.includes(c));return[...l,...CAT_FIXED];};
function applyCats(){
  QL_CATS.splice(0,QL_CATS.length,...catsNow());
  ['#exp-cat','#plan-exp-cat'].forEach(s=>{const e=$(s);if(!e)return;const v=e.value;e.replaceChildren(...QL_CATS.map(c=>new Option(c,c)));e.value=QL_CATS.includes(v)?v:QL_CATS[0];});
}
const catSave=l=>{DB.settings.cats=l;saveDB();applyCats();renderWords();};
function renderWords(){
  const el=$('#wd-body');if(!el)return;const l=catsNow().filter(c=>!CAT_FIXED.includes(c)),n={};DB.expenses.forEach(e=>n[e.cat]=(n[e.cat]||0)+1);const own=Object.keys(n).filter(c=>c&&!QL_CATS.includes(c)).sort((a,b)=>n[b]-n[a]).slice(0,30);
  el.innerHTML=`<section class="card" id="wd-cats"><div class="dash-head"><h2>Categories</h2><span class="dl-h"><button class="link" onclick="catAdd()">Add</button>${DB.settings.cats?'<button class="link" onclick="delete DB.settings.cats;saveDB();applyCats();renderWords()">Reset</button>':''}</span></div><p class="text-dim text-sm">This is the list you pick from when you log money. Drag to change the order. Taking one out never changes old expenses.</p><div data-l="cat">${l.map(c=>`<div class="srt ar-pg" data-g="cat" data-c="${E(c)}">${GRIP(c)}<span>${E(c)}</span><small>${n[c]||0}</small><button class="icon-b" aria-label="Take ${E(c)} out" onclick="catDrop(this.parentElement.dataset.c)">${ico('x')}</button></div>`).join('')}</div><p class="text-dim text-sm mt8">EMI and Other are always at the end, because other parts of the app need them.</p>${own.length?`<h4 class="mt16">You also used these</h4><div class="ql-chips">${own.map(c=>`<button class="ql-chip" data-c="${E(c)}" onclick="catSave([...catsNow().filter(x=>!CAT_FIXED.includes(x)),this.dataset.c])">${ico('plus')} ${E(c)}</button>`).join('')}</div>`:''}</section>
  <section class="card"><div class="dash-head"><h2>Words that sort themselves</h2><button class="link" onclick="wordEdit()">Add</button></div><p class="text-dim text-sm">When what you type has the word, the category is chosen for you. This also works for bank messages.</p>${(DB.rules||[]).map(r=>`<div class="bill-row"><div style="flex:1;min-width:0">“${E(r.has)}” goes to <b>${E(r.cat)}</b>, ${E(r.tag)}</div><button class="icon-b" aria-label="Edit ${E(r.has)}" onclick="wordEdit('${E(r.id)}')">${ico('pencil-line')}</button></div>`).join('')||'<p class="text-dim mt16">No words yet. Try “chai” goes to Food.</p>'}</section>`;
  sortable($('#wd-cats'),()=>catSave([...$$('#wd-cats .srt')].map(x=>x.dataset.c)));
}
function catDrop(c){const old=DB.settings.cats;catSave(catsNow().filter(x=>x!==c&&!CAT_FIXED.includes(x)));undoBar(c+' taken out',()=>{if(old)DB.settings.cats=old;else delete DB.settings.cats;saveDB();applyCats();renderWords();});}
function catAdd(){openEditor({title:'New category',fields:[{k:'n',label:'Name',req:1,full:1,ph:'Gifts'}],onSave:o=>{const v=qlClean(o.n).slice(0,30);if(QL_CATS.some(c=>c.toLowerCase()===v.toLowerCase())){toast('You already have this one','bad');return false;}catSave([...catsNow().filter(c=>!CAT_FIXED.includes(c)),v]);}});}
function wordEdit(id){
  DB.rules=DB.rules||[];const r=DB.rules.find(x=>x.id===id);
  openEditor({title:r?'Edit word':'New word',value:r||{tag:'Need',cat:'Food'},fields:[{k:'has',label:'When I type',req:1,full:1,ph:'chai'},{k:'cat',label:'Category',type:'cat'},{k:'tag',label:'Tag',type:'select',opts:TAGS}],...(r?{del:()=>{DB.rules=DB.rules.filter(x=>x!==r);saveDB();renderWords();undoBar('Word removed',()=>{DB.rules.push(r);saveDB();renderWords();});}}:{}),onSave:o=>{if(r)Object.assign(r,o);else DB.rules.push({id:uid(),...o});saveDB();renderWords();}});
}

// ── The page ───────────────────────────────────────────────────
let sysTab='rules';
function sysGo(t){sysTab=t;renderSystem();$('#content').scrollTop=0;}
function renderSysTab(){
  $$('#sys-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.s===sysTab));$$('#page-sysctl>[data-s]').forEach(x=>x.hidden=x.dataset.s!==sysTab);
  ({rules:renderControls,own:renderRules,arrange:renderArrange,words:renderWords,app:()=>{}})[sysTab]();
}
