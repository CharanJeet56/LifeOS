// ═══════════════════════════════════════════════════════════════
// RULES — your own "when this, then that", built by dragging blocks
// Checked while the app is open. A rule acts once a day, week or month, never again and again.
// ═══════════════════════════════════════════════════════════════
const ruWeek=()=>lgMonday(),ruEx=(f,g=()=>true)=>total(DB.expenses.filter(e=>!e.fund&&e.date>=f&&e.date<=today()&&g(e)));
// key: words, unit, first value, how to read the number now, and when it is true. Extra: cat, o (choices), per
const RU_WHEN={
  day:{t:'I spend over',e:'today',u:'₹',d:500,v:()=>ruEx(today()),ok:(n,x)=>n>x},
  week:{t:'I spend over',e:'this week',u:'₹',d:3000,v:()=>ruEx(ruWeek(),e=>e.cat!=='EMI'),ok:(n,x)=>n>x},
  month:{t:'I spend over',e:'this month',u:'₹',d:15000,v:()=>ruEx(ymNow()+'-01'),ok:(n,x)=>n>x},
  catw:{t:'A category goes over',e:'this week',u:'₹',d:1000,cat:1,v:w=>ruEx(ruWeek(),e=>(e.cat||'Other')===w.c),ok:(n,x)=>n>x},
  catm:{t:'A category goes over',e:'this month',u:'₹',d:3000,cat:1,v:w=>ruEx(ymNow()+'-01',e=>(e.cat||'Other')===w.c),ok:(n,x)=>n>x},
  one:{t:'One expense today is over',u:'₹',d:1000,v:()=>Math.max(0,...DB.expenses.filter(e=>e.date===today()&&!e.fund).map(e=>e.amount)),ok:(n,x)=>n>x},
  waste:{t:'Waste this month goes over',u:'₹',d:500,v:()=>ruEx(ymNow()+'-01',e=>e.tag==='Waste'),ok:(n,x)=>n>x},
  safe:{t:'Safe to spend today falls below',u:'₹',d:100,v:()=>safeToSpend().safe,ok:(n,x)=>n<x},
  inc:{t:'Money received today is over',u:'₹',d:1000,v:()=>total(DB.income.filter(i=>i.date===today())),ok:(n,x)=>n>x},
  late:{t:'Late tasks reach',u:'tasks',d:5,v:()=>DB.tasks.filter(x=>!x.done&&x.due&&x.due<today()).length,ok:(n,x)=>n>=x},
  study:{t:'Study this week is under',u:'hours',d:5,v:()=>total(DB.studyLog.filter(s=>s.date>=ruWeek()),s=>s.hrs),ok:(n,x)=>n<x},
  office:{t:'Office today is longer than',u:'hours',d:10,v:()=>Math.round(attMins(DB.corpAttendance[today()])/6)/10,ok:(n,x)=>n>x},
  gaps:{t:'Days with nothing logged reach',u:'days',d:2,v:()=>qlGapDays().length,ok:(n,x)=>n>=x},
  quiet:{t:'I have not posted for',u:'days',d:4,v:()=>{const d=DB.posts.map(p=>p.date).sort().pop();return d?daysBetween(d,today()):99;},ok:(n,x)=>n>=x},
  wday:{t:'The day is',d:6,o:WEEK_DAYS.map((d,i)=>[i,d]),v:()=>new Date().getDay(),ok:(n,x)=>n===+x},
  mday:{t:'The date of the month is',u:'',d:1,v:()=>new Date().getDate(),ok:(n,x)=>n===+x},
  hour:{t:'The time is after',d:20,o:Array.from({length:24},(_,i)=>[i,ampm(i*60)]),v:()=>new Date().getHours(),ok:(n,x)=>n>=+x}
};
const RU_THEN={
  warn:{t:'Warn me',ic:'flame',ph:'Stop. That is enough for today.'},
  task:{t:'Add a task for today',ic:'list-checks',ph:'Check my spending'},
  post:{t:'Someone posts in LifeGram',ic:'messages-square',who:1,ph:'He did it again. Somebody take his phone.'},
  court:{t:'Open a court case',ic:'shield',ph:'No big food orders'},
  purse:{t:'Put a fine in the purse',ic:'hand-coins',n:50},
  limit:{t:'Change my daily limit to',ic:'target',n:300},
  raise:{t:'Bring it to the next cabinet meeting',ic:'users',ph:'Too much money on food'},
  urgent:{t:'Call an urgent cabinet meeting',ic:'messages-square',none:1}
};
const RU_IDEAS=[
  {name:'Food alarm',when:[{k:'catw',c:'Food',x:1200}],then:[{k:'warn',t:'Food is over ₹1,200 this week. Cook at home today.'},{k:'post',t:'Food money is gone again. The kitchen is right there, bro.'}],every:'week'},
  {name:'Friday study check',when:[{k:'wday',x:5},{k:'study',x:8}],then:[{k:'task',t:'Study for two hours'},{k:'raise',t:'Study was under 8 hours by Friday'}],every:'week'},
  {name:'Too many late tasks',when:[{k:'late',x:5}],then:[{k:'task',t:'Finish or delete three late tasks'},{k:'raise',t:'Late tasks are piling up'}],every:'week'},
  {name:'Big spend goes to court',when:[{k:'one',x:2000}],then:[{k:'court',t:'No single spend over ₹2,000'}],every:'day'}];
const ruList=()=>DB.ownRules||(DB.ownRules=[]);
const ruState=w=>{const c=RU_WHEN[w.k];try{const n=c.v(w);return{n,ok:!!c.ok(n,+w.x)};}catch(e){return{n:0,ok:false};}};
const ruTrue=r=>r.when.length>0&&(r.join==='or'?r.when.some(w=>ruState(w).ok):r.when.every(w=>ruState(w).ok));
const ruPeriod=r=>r.every==='month'?ymNow():r.every==='week'?ruWeek():today();
const ruWhenText=w=>{const c=RU_WHEN[w.k];return(w.k.startsWith('cat')?(w.c||'A category')+' goes over':c.t)+' '+(c.o?(c.o.find(o=>o[0]==w.x)||[0,w.x])[1]:c.u==='₹'?fmt(+w.x||0):w.x+(c.u?' '+c.u:''))+(c.e?' '+c.e:'');};
const ruThenText=a=>{const c=RU_THEN[a.k];return c.t+(c.n?' '+fmt(+a.x||0):a.t?': '+a.t:'');};

function ruRun(r){
  const did=[],steps=[],w=lgWorld();
  r.then.forEach(a=>{const t=plain(a.t||RU_THEN[a.k].ph||'');
    if(a.k==='warn'){r.note={d:today(),t};did.push(t);}
    if(a.k==='task'){const x=agCheck([{type:'add_task',title:t,due:today()}])[0];if(x)steps.push({say:agSay(x),u:AG.add_task.run(x)});}
    if(a.k==='limit'){const x=agCheck([{type:'set_daily_limit',amount:+a.x}])[0];if(x)steps.push({say:agSay(x),u:AG.set_daily_limit.run(x)});}
    if(a.k==='post')lgAdd([lgSay((lgMember(a.who)||{}).id||lgFrom('criticises'),'gossip',t)]);
    if(a.k==='court')openCase({id:'own-'+r.id,text:t});
    if(a.k==='purse'&&+a.x>0)w.purse.in.push({fine:1,law:'own-'+r.id,d:today(),amt:Math.round(+a.x),what:'My rule, '+r.name});
    if(a.k==='raise')w.raise=[...(w.raise||[]).filter(x=>x.t!==t),{t,d:today()}].slice(-6);
    if(a.k==='urgent')setTimeout(()=>mtHold(true),1500);});
  if(steps.length)deskLog(steps,'auto');return did;
}
function ruTick(){
  if(!booted||!cloudLoaded||document.hidden||($('#ru-ed')&&$('#modal-overlay.open')))return;const hit=[];
  ruList().forEach(r=>{if(r.on===false||!r.then.length)return;const p=ruPeriod(r);if(r.last===p||!ruTrue(r))return;r.last=p;r.count=(r.count||0)+1;r.at=Date.now();hit.push([r,ruRun(r)]);});
  if(!hit.length)return;saveDB();const[r,d]=hit[0];toast(hit.length>1?hit.length+' of your rules acted':(d[0]||'Your rule “'+r.name+'” acted'),d[0]?'bad':'info');
  if($('#page-dashboard.active'))renderDashboard();if($('#page-lifegram.active')&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))renderLifeGram();if($('#page-sysctl.active')&&sysTab==='own')renderRules();
}

// ── The list ───────────────────────────────────────────────────
function renderRules(){
  const el=$('#ru-body');if(!el)return;const l=ruList(),have=new Set(l.map(r=>r.name)),ideas=RU_IDEAS.filter(x=>!have.has(x.name));
  el.innerHTML=`<section class="card mb14"><div class="dash-head"><h2>My rules</h2><button class="btn btn-amber btn-sm" onclick="ruEdit()">New rule</button></div><p class="text-dim">Say when something happens, then what the app should do. It checks while LifeOS is open.</p>
    ${l.map(r=>{const on=r.on!==false,now=on&&ruTrue(r);return`<div class="ru ${on?'':'off'}"><header><b>${E(r.name)}</b><button class="sw ${on?'on':''}" role="switch" aria-checked="${on}" aria-label="${E(r.name)}" onclick="ruOn('${r.id}')"><i></i></button></header>
      <p><em>When</em> ${r.when.map(w=>E(ruWhenText(w))).join(r.join==='or'?' <em>or</em> ':' <em>and</em> ')}</p><p><em>Then</em> ${r.then.map(a=>E(ruThenText(a))).join(', ')}</p>
      <footer><small class="${now?'hot':''}">${!on?'Paused':now?(r.last===ruPeriod(r)?'True now, already acted '+({day:'today',week:'this week',month:'this month'})[r.every||'day']:'True now'):'Waiting'}${r.count?', acted '+r.count+' time'+(r.count>1?'s':''):''}</small><button class="link" onclick="ruEdit('${r.id}')">Edit</button></footer></div>`;}).join('')||'<p class="text-dim mt16">You have no rules yet. Start from an idea below, or make your own.</p>'}</section>
    ${ideas.length?`<section class="card"><div class="dash-head"><h2>Start from an idea</h2></div>${ideas.map(x=>`<div class="bill-row"><div style="flex:1;min-width:0"><b>${x.name}</b><div class="text-dim text-sm">When ${x.when.map(ruWhenText).map(E).join(' and ')}</div></div><button class="btn btn-outline btn-sm" onclick="ruEdit('',${RU_IDEAS.indexOf(x)})">Use it</button></div>`).join('')}</section>`:''}`;
}
function ruOn(id){const r=ruList().find(x=>x.id===id);r.on=r.on===false;if(r.on)delete r.last;saveDB();renderRules();}

// ── The builder ────────────────────────────────────────────────
let ruD=null;
function ruEdit(id,idea){const r=id&&ruList().find(x=>x.id===id),b=idea!=null?RU_IDEAS[idea]:null;ruD=JSON.parse(JSON.stringify(r||{id:'',name:b?b.name:'',when:b?b.when:[],then:b?b.then:[],join:'and',every:b?b.every:'day'}));ruDraw();}
function ruVal(k,c,v,i){const id=`ru-${k}${i}`,set=`ruD.${k}[${i}]`;return c.o?`<select aria-label="${E(c.t)}" onchange="${set}.x=+this.value;ruNow()">${c.o.map(o=>`<option value="${o[0]}" ${o[0]==v.x?'selected':''}>${E(o[1])}</option>`).join('')}</select>`:`${c.u==='₹'||c.n?'<em>₹</em>':''}<input id="${id}" inputmode="decimal" aria-label="${E(c.t)}" value="${E(v.x)}" oninput="${set}.x=parseFloat(this.value)||0;ruNow()"/>${c.u&&c.u!=='₹'?`<em>${c.u}</em>`:''}`;}
function ruDraw(){
  const d=ruD,cats=[...new Set([...QL_CATS,...DB.expenses.slice(-400).map(e=>e.cat).filter(Boolean)])],x=(k,i)=>`<button type="button" class="icon-b" aria-label="Remove" onclick="ruD.${k}.splice(${i},1);ruDraw()">${ico('x')}</button>`;
  const when=d.when.map((w,i)=>{const c=RU_WHEN[w.k];return`<div class="srt bk wn" data-g="when" data-i="${i}">${GRIP(c.t)}<div><span>${i?`<button type="button" class="ru-j" onclick="ruD.join=ruD.join==='or'?'and':'or';ruDraw()">${d.join==='or'?'or':'and'}</button> `:''}${c.cat?`<select aria-label="Category" onchange="ruD.when[${i}].c=this.value;ruNow()">${cats.map(q=>`<option ${q===w.c?'selected':''}>${E(q)}</option>`).join('')}</select> goes over`:c.t}</span><span class="bk-v">${ruVal('when',c,w,i)}${c.e?`<em>${c.e}</em>`:''}</span><small class="ru-n" data-n="${i}"></small></div>${x('when',i)}</div>`;}).join('');
  const then=d.then.map((a,i)=>{const c=RU_THEN[a.k];return`<div class="srt bk tn" data-g="then" data-i="${i}">${GRIP(c.t)}<div><span>${ico(c.ic)} ${c.t}</span>${c.n?`<span class="bk-v">${ruVal('then',c,a,i)}</span>`:c.none?'':`${c.who?`<select aria-label="Who posts" onchange="ruD.then[${i}].who=this.value">${lgActive().map(m=>`<option value="${E(m.id)}" ${m.id===a.who?'selected':''}>${E(m.name)}</option>`).join('')}</select>`:''}<input aria-label="${E(c.t)}" maxlength="140" value="${E(a.t||'')}" placeholder="${E(c.ph)}" oninput="ruD.then[${i}].t=this.value"/>`}</div>${x('then',i)}</div>`;}).join('');
  const pal=(o,z)=>Object.entries(o).map(([k,c])=>`<button type="button" class="pal ${z==='when'?'wn':'tn'}" data-z="${z}" data-k="${k}">${ico('plus')} ${E(c.t+(c.e?' … '+c.e:''))}</button>`).join('');
  const top=$('#ru-ed')?$('#modal').scrollTop:0;
  openModal(d.id?'Edit rule':'New rule',`<div id="ru-ed"><div class="form-row"><label for="ru-name">Name</label><input id="ru-name" maxlength="40" value="${E(d.name)}" placeholder="Food alarm" oninput="ruD.name=this.value"/></div>
    <div class="ru-z wn" data-l="when" data-z="when"><h3>When</h3>${when||'<p class="text-dim">Drag a yellow block here, or tap one.</p>'}</div><div class="ru-pal">${pal(RU_WHEN,'when')}</div>
    <div class="ru-z tn" data-l="then" data-z="then"><h3>Then</h3>${then||'<p class="text-dim">Drag a green block here, or tap one.</p>'}</div><div class="ru-pal">${pal(RU_THEN,'then')}</div>
    <div class="form-row mt16"><label for="ru-every">How often it may act</label><select id="ru-every" onchange="ruD.every=this.value">${[['day','Once a day'],['week','Once a week'],['month','Once a month']].map(o=>`<option value="${o[0]}" ${o[0]===d.every?'selected':''}>${o[1]}</option>`).join('')}</select></div>
    <p class="ru-now" id="ru-now" role="status"></p><div class="flex gap8 flex-wrap mt16"><button class="btn btn-amber" onclick="ruSave()">Save rule</button>${d.id?'<button class="btn btn-outline" onclick="ruDel()">Delete</button>':''}</div></div>`);
  const ed=$('#ru-ed');$('#modal').scrollTop=top;sortable(ed,it=>{const k=it.dataset.g;ruD[k]=[...ed.querySelectorAll(`.srt[data-g="${k}"]`)].map(x=>ruD[k][+x.dataset.i]);ruDraw();});
  ed.querySelectorAll('.pal').forEach(ruPal);ruNow();
}
function ruAdd(z,k){const c=(z==='when'?RU_WHEN:RU_THEN)[k];if(ruD[z].length>=6){toast('Six blocks are enough for one rule','info');return;}ruD[z].push(z==='when'?{k,x:c.d,...(c.cat?{c:'Food'}:{})}:{k,...(c.n?{x:c.n}:c.none?{}:{t:''}),...(c.who?{who:(lgActive()[0]||{}).id}:{})});ruDraw();}
function ruPal(b){ // tap to add, or carry it into the box
  let sx=0,sy=0,g=null,drag=false;const{z,k}=b.dataset;
  b.onpointerdown=e=>{if(e.button>0)return;sx=e.clientX;sy=e.clientY;drag=false;
    const mv=v=>{if(!drag){if(Math.hypot(v.clientX-sx,v.clientY-sy)<8)return;if(v.pointerType==='touch'&&Math.abs(v.clientX-sx)>Math.abs(v.clientY-sy)){end();return;}drag=true;try{b.setPointerCapture(e.pointerId);}catch(_){}g=b.cloneNode(true);g.classList.add('ghost');document.body.append(g);$('#ru-ed').classList.add('drop-'+z);}v.preventDefault();g.style.left=v.clientX+'px';g.style.top=v.clientY+'px';},
      up=v=>{const t=drag&&document.elementFromPoint(v.clientX,v.clientY),in_=t&&t.closest(`.ru-z[data-z="${z}"]`);const was=drag;end();if(was){b.dataset.no=1;setTimeout(()=>delete b.dataset.no,50);if(in_)ruAdd(z,k);}},
      end=()=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',end);if(g)g.remove();g=null;const ed=$('#ru-ed');if(ed)ed.classList.remove('drop-'+z);};
    window.addEventListener('pointermove',mv,{passive:false});window.addEventListener('pointerup',up);window.addEventListener('pointercancel',end);};
  b.onclick=()=>{if(!b.dataset.no)ruAdd(z,k);};
}
function ruNow(){ // shows the real number under every block, so you know if the value makes sense
  $$('#ru-ed .ru-n').forEach(s=>{const w=ruD.when[+s.dataset.n],c=RU_WHEN[w.k],r=ruState(w);s.textContent='Now: '+(c.o?(c.o.find(o=>o[0]===r.n)||[0,r.n])[1]:c.u==='₹'?fmt(Math.round(r.n)):Math.round(r.n*10)/10+(c.u?' '+c.u:''));s.classList.toggle('hot',r.ok);});
  const e=$('#ru-now');if(e)e.textContent=!ruD.when.length||!ruD.then.length?'':ruTrue(ruD)?'This is true right now, so it will act as soon as you save it.':'This is not true right now, so it will wait.';
}
function ruSave(){
  const d=ruD;if(!d.when.length){toast('Add one “when” block first','bad');return;}if(!d.then.length){toast('Add one “then” block first','bad');return;}
  d.name=qlClean(d.name).slice(0,40)||ruWhenText(d.when[0]).slice(0,40);d.then.forEach(a=>{if(a.t!=null)a.t=qlClean2(a.t)||RU_THEN[a.k].ph;});delete d.last;
  const l=ruList(),i=l.findIndex(x=>x.id===d.id);if(i>=0)l[i]={...d};else l.push({...d,id:uid(),on:true});saveDB();closeModal();ruD=null;renderRules();toast('Rule saved','good');setTimeout(ruTick,900);
}
const qlClean2=s=>String(s||'').replace(/[<>`]/g,'').replace(/\s+/g,' ').trim().slice(0,140);
function ruDel(){const l=ruList(),i=l.findIndex(x=>x.id===ruD.id),r=l[i];l.splice(i,1);saveDB();closeModal();renderRules();undoBar('Rule deleted',()=>{ruList().splice(i,0,r);saveDB();renderRules();});}
function ruSeen(id){const r=ruList().find(x=>x.id===id);if(r)delete r.note;saveDB();renderDashboard();}
let lookSig='';
setInterval(()=>{ // a change made on another device reaches this one too
  if(typeof DB==='undefined'||!DB||!booted)return;const s=JSON.stringify([DB.settings.look,DB.settings.cats]);if(s!==lookSig){if(lookSig){applyLook();applyCats();}lookSig=s;}ruTick();},15000);
