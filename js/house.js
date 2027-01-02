// ═══════════════════════════════════════════════════════════════
// HOUSE — the courtroom, Budget Day and protests
//
// Court:   break a law and you stand trial. Pay a small fine, do a task instead, or appeal once.
// Budget:  on the 1st the president presents a budget made from your real months. The House votes.
// Protest: tax money that sits unused for 30 days brings people to the streets.
// ═══════════════════════════════════════════════════════════════
// The numbers (days to answer, fines, days before a protest) live in control.js and can be changed in System Control
const luck=s=>{let h=7;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return(h%1000)/1000;};
const lgRole=(role,stance,not=[])=>(lgActive().find(m=>m.role===role&&!not.includes(m.id))||lgActive().find(m=>m.id===lgFrom(stance)&&!not.includes(m.id))||lgActive().find(m=>!not.includes(m.id))||lgActive()[0]).id;
const nameOf=id=>(lgMember(id)||{name:'The House'}).name;
const monthName=ym=>new Date(ym+'-15T12:00').toLocaleDateString('en-IN',{month:'long'});
function houseSetup(w){w.cases=w.cases||[];w.budgets=w.budgets||[];}

// ── Court ──────────────────────────────────────────────────────
const openCases=()=>lgWorld().cases.filter(c=>['plea','trial','verdict','serving','order'].includes(c.st));
function openCase(law){
  const w=lgWorld();if(!lgActive().length||!ctl('court.on'))return;
  if(w.cases.some(c=>c.law===law.id&&['plea','trial'].includes(c.st)))return;
  const at=lgRole('Prosecutor','criticises'),df=lgRole('Strategist','defends',[at]),jd=(lgActive().find(m=>m.role==='Judge'&&![at,df].includes(m.id))||{id:lgRole('Chai seller','neutral',[at,df])}).id;
  w.cases=[{id:uid(),law:law.id,text:law.text,at:today(),by:dayAt(today(),COURT_DAYS),st:'plea',n:w.cases.filter(c=>c.law===law.id&&c.verdict==='guilty').length,attacker:at,defender:df,judge:jd},...w.cases].slice(0,40);
}
const fineFor=c=>Math.min(FINE_MAX,FINE_MIN+FINE_STEP*(c.n||0));
const PLEAS=['I forgot, honestly','I had no other choice','I was tired and gave up','I did it on purpose, sorry'];
const pleasOf=c=>c.law===HR?HR_PLEAS:PLEAS;
const REAL=/\b(sick|ill|fever|hospital|accident|died|death|funeral|passed away|depress\w*|emergency|panic|anxiety)\b/i;
function localTrial(c){
  if(REAL.test(c.plea||''))return{attack:'No questions from my side. Life comes first.',defence:'He needs rest, not a trial.',verdict:'free',words:'Case closed. Take care of yourself first. The law can wait.'};
  const warn=c.plea&&!c.n&&luck(c.id)<.45;
  return{attack:'He made this law himself. Then he broke it himself. '+(c.n?'This is time number '+(c.n+1)+'. We are cooked.':'The proof is in 4K.'),defence:c.plea?'He told the truth in front of everyone. That takes guts, no cap.':'He did not come today, but he is trying. Look at the full picture.',verdict:warn?'warning':'guilty',words:warn?'First time, and he was honest. Only a warning. Do not make me regret this.':'Guilty. Small fine, big lesson. Drink some chai and start again.'};
}
function courtPlea(id){const c=lgWorld().cases.find(x=>x.id===id),i=$('#plea-'+id);if(!c||c.st!=='plea')return;const t=(i?i.value:'').trim();if(!t){toast('Say something for yourself first','bad');if(i)i.focus();return;}c.plea=t.slice(0,300);courtTrial(id);}
function pleaPick(id,n){const i=$('#plea-'+id);i.value=pleasOf(lgWorld().cases.find(c=>c.id===id)||{})[n];i.focus({preventScroll:true});}
async function courtTrial(id,absent){
  let c=lgWorld().cases.find(x=>x.id===id);if(!c||c.st!=='plea')return;c.st='trial';saveDB();renderLifeGram();let d=null;
  if(!absent&&!REAL.test(c.plea||''))try{d=await lgCall({mode:'trial',trial:{law:c.text+(c.law===HR?'. He stayed too long on '+c.days.length+' office days in a row: '+c.list+'. The judge does not fine him, she orders him to go home on time':''),plea:c.plea||'',timesBrokenBefore:c.n||0,attacker:c.attacker,defender:c.defender,judge:c.judge}});if(d.error||!d.words)d=null;}catch(e){d=null;}
  c=lgWorld().cases.find(x=>x.id===id);if(!c||c.st!=='trial')return;const r=d||(c.law===HR?hrTrial(c):localTrial(c)),ok=t=>plain(lgClean(t||'')).slice(0,320);
  c.attack=ok(r.attack);c.defence=ok(r.defence);c.words=ok(r.words);c.verdict=['guilty','warning','free'].includes(r.verdict)?r.verdict:'guilty';
  if(c.law===HR){hrVerdict(c);c.fresh=1;saveDB();renderLifeGram();delete c.fresh;return;}
  c.fine=c.verdict==='guilty'?fineFor(c):0;c.st=c.verdict==='guilty'?'verdict':'result';c.until=dayAt(today(),COURT_DAYS);
  const V={guilty:'GUILTY. Fine '+fmt(c.fine)+'.',warning:'Only a warning this time.',free:'He walks free.'};
  if(c.verdict!=='free')lgAdd([lgSay(lgReporter(),'news','Court update. The law "'+c.text+'" was broken. '+V[c.verdict],{comments:[lgComment({author:c.attacker,text:c.attack}),lgComment({author:c.defender,text:c.defence}),lgComment({author:c.judge,text:c.words})].filter(Boolean)})]);
  c.fresh=1;saveDB();renderLifeGram();delete c.fresh;
}
function courtClose(id){const c=lgWorld().cases.find(x=>x.id===id);if(!c)return;c.st='closed';c.end=today();saveDB();renderLifeGram();}
function fineIn(c,amt){lgWorld().purse.in.push({fine:1,law:c.law,d:today(),amt,what:'Court fine, '+c.text});}
function courtPay(id,auto){const c=lgWorld().cases.find(x=>x.id===id);if(!c||!['verdict','serving'].includes(c.st))return;fineIn(c,c.fine);c.st='closed';c.end=today();c.how='paid';saveDB();if(!auto){renderLifeGram();toast(fmt(c.fine)+' fine went to the purse','good');}}
const SERVE=['Study for one hour','Walk for 30 minutes','Clean your desk and bag','Finish one late task','Cook one meal at home'];
function courtServe(id){
  const c=lgWorld().cases.find(x=>x.id===id);if(!c||c.st!=='verdict')return;const n=Math.floor(luck(c.id+'s')*SERVE.length);
  openEditor({title:'Do a task instead',ok:'I will do it',value:{t:SERVE[n]},fields:[{k:'t',label:'Your task',type:'select',opts:SERVE,full:1},{type:'html',html:'<p class="text-dim text-sm">It goes to your task list, due tomorrow. Finish it and the case is closed. Miss it and the '+fmt(c.fine)+' fine is taken.</p>'}],onSave:o=>{
    const task={id:uid(),title:'Court order: '+o.t,cat:/study/i.test(o.t)?'learning':/walk/i.test(o.t)?'fitness':'personal',priority:'high',done:false,date:today(),due:dayAt(today(),1)};DB.tasks.push(task);
    c.st='serving';c.task=task.id;c.until=task.due;saveDB();renderLifeGram();toast('Added to your tasks, due tomorrow','good');
  }});
}
function courtAppeal(id){ // the whole House is the jury, once
  const c=lgWorld().cases.find(x=>x.id===id);if(!c||c.st!=='verdict'||c.appeal)return;const score=computeHealthScore().score;let yes=0,no=0;
  lgActive().forEach(m=>{const st=(lgParty(m.party)||{}).stance,p=(st==='defends'?.75:st==='criticises'?.2:.5)+(score-50)/250;luck(c.id+m.id)<p?yes++:no++;});
  c.appeal={yes,no};if(yes>no)c.fine=Math.max(10,Math.round(c.fine/2));saveDB();renderLifeGram();toast(yes>no?'The jury is with you, '+yes+' to '+no+'. Fine cut to '+fmt(c.fine):'The jury said no, '+no+' to '+yes+'. The fine stays.',yes>no?'good':'bad');
}
function courtDrop(id){const w=lgWorld(),i=w.cases.findIndex(x=>x.id===id),c=w.cases[i];w.cases.splice(i,1);saveDB();renderLifeGram();undoBar('Case removed',()=>{lgWorld().cases.splice(i,0,c);saveDB();renderLifeGram();});}
function courtTick(w){
  let ch=false;const t=today();
  w.cases.forEach(c=>{
    if(c.st==='trial'&&!lgBusyTrial(c)){c.st='plea';ch=true;}
    if(c.st==='plea'&&t>c.by){courtTrial(c.id,true);ch=true;}
    else if(c.st==='result'&&t>c.until){c.st='closed';c.end=t;ch=true;}
    else if(c.st==='verdict'&&t>c.until){courtPay(c.id,true);ch=true;}
    else if(c.st==='serving'){const x=DB.tasks.find(k=>k.id===c.task);if(x&&x.done){c.st='closed';c.end=t;c.how='served';ch=true;lgAdd([lgSay(c.judge,'milestone','He finished his court task. Case closed. Respect.')]);toast('Court task done. Case closed.','good');}else if(t>c.until){courtPay(c.id,true);c.how='missed';ch=true;}}
  });return ch;
}
// A trial that was cut off, for example by closing the app, goes back to the start
const trialSince={};const lgBusyTrial=c=>{const n=Date.now();trialSince[c.id]=trialSince[c.id]||n;return n-trialSince[c.id]<15e4;};
const gavel=(hit)=>`<svg class="gavel${hit?' hit':''}" viewBox="0 0 120 90" aria-hidden="true"><rect class="gv-b" x="14" y="74" width="60" height="10" rx="4"/><g class="gv-h"><rect x="50" y="36" width="66" height="9" rx="4.5"/><rect x="28" y="20" width="32" height="42" rx="5"/><rect class="gv-r" x="24" y="24" width="40" height="7" rx="3"/><rect class="gv-r" x="24" y="51" width="40" height="7" rx="3"/></g></svg>`;
function renderCourt(){
  const typed={};$$('#lg-court textarea').forEach(x=>typed[x.id]=x.value);
  const w=lgWorld(),now=w.cases.filter(c=>c.st!=='closed'),old=w.cases.filter(c=>c.st==='closed'),V={guilty:['Guilty','var(--red)'],warning:['Warning','var(--amber)'],free:['Free to go','var(--green)'],order:['Went home on time','var(--green)']};
  const said=(id,side,t)=>t?`<div class="say ${side}">${lgFace(id)}<div><b>${E(nameOf(id))}</b><small>${side==='att'?'Against you':side==='def'?'On your side':'Judge'}</small><p>${E(t)}</p></div></div>`:'';
  const card=c=>`<section class="card case ${c.st}"><header>${gavel(c.fresh)}<div><h2>${c.law===HR?'You stay in office too long':'Broken law: '+E(plain(c.text))}</h2><p class="text-dim">${c.law===HR?c.list+' on '+c.days.length+' office days in a row. ':c.n?'Broken '+(c.n+1)+' times now. ':'First time in court. '}${c.st==='plea'?'Speak before '+qlDay(c.by)+' ends, or they decide without you.':''}</p></div></header>
    ${c.st==='plea'?`<label for="plea-${c.id}">What happened?</label><textarea id="plea-${c.id}" rows="2" maxlength="300" placeholder="Tell the judge the truth"></textarea><div class="ql-chips scroll mt8">${pleasOf(c).map((p,i)=>`<button class="ql-chip" onclick="pleaPick('${c.id}',${i})">${p}</button>`).join('')}</div><button class="btn btn-amber mt16" onclick="courtPlea('${c.id}')">Start the trial</button>`:''}
    ${c.st==='trial'?'<p class="in-session">The court is in session…</p>':''}
    ${c.plea&&c.st!=='plea'?`<div class="say you">${lgFace('user')}<div><b>You</b><p>${E(c.plea)}</p></div></div>`:''}
    ${['verdict','serving','result','order'].includes(c.st)?said(c.attacker,'att',c.attack)+said(c.defender,'def',c.defence)+said(c.judge,'jud',c.words):''}
    ${c.st==='verdict'?`<div class="verdict"><b>Guilty</b><span>Fine <strong class="money">${fmt(c.fine)}</strong>${c.appeal?', jury voted '+c.appeal.yes+' to '+c.appeal.no:''}. Choose before ${qlDay(c.until)} ends.</span></div><div class="flex gap8 flex-wrap"><button class="btn btn-amber" onclick="courtPay('${c.id}')">Pay to the purse</button><button class="btn btn-outline" onclick="courtServe('${c.id}')">Do a task instead</button>${c.appeal?'':`<button class="btn btn-outline" onclick="courtAppeal('${c.id}')">Appeal</button>`}</div>`:''}
    ${c.st==='order'?hrOrderHTML(c):''}
    ${c.st==='result'?`<div class="verdict ${c.verdict}"><b>${V[c.verdict][0]}</b><span>No fine this time.</span></div><button class="btn btn-amber" onclick="courtClose('${c.id}')">Thanks, judge</button>`:''}
    ${c.st==='serving'?`<div class="verdict"><b>Serving</b><span>${E((DB.tasks.find(x=>x.id===c.task)||{title:'Task removed'}).title.replace('Court order: ',''))}, due ${qlDay(c.until).toLowerCase()}.</span></div><div class="flex gap8 flex-wrap"><button class="btn btn-amber" onclick="navigate('tasks')">Open tasks</button><button class="btn btn-outline" onclick="courtPay('${c.id}')">Pay ${fmt(c.fine)} instead</button></div>`:''}</section>`;
  $('#lg-court').innerHTML=hrBanner()+(now.map(card).join('')||`<section class="card case none">${gavel()}<div><h2>No case today</h2><p class="text-dim">Break a law and you will be standing here. Fines go to your own purse.</p></div></section>`)
    +hrWatch()+`<section class="card"><div class="sec-head">Old cases</div>${old.length?old.slice(0,20).map(c=>`<div class="bill-row"><span style="flex:1"><b>${E(plain(c.text))}</b><small class="text-dim" style="display:block">${qlDay(c.end||c.at)}${c.how==='served'?', task done':c.how==='missed'?', task missed, '+fmt(c.fine)+' paid':c.how==='paid'?', '+fmt(c.fine)+' paid':''}</small></span><em style="font-style:normal;font-weight:650;color:${V[c.verdict][1]}">${V[c.verdict][0]}</em><button class="icon-b" aria-label="Remove case" onclick="courtDrop('${c.id}')">${ico('trash')}</button></div>`).join(''):'<p class="text-dim">A clean record. Slay.</p>'}</section>`;
  Object.entries(typed).forEach(([k,v])=>{const e=document.getElementById(k);if(e)e.value=v;});
}

// ── Budget Day ─────────────────────────────────────────────────
const median=a=>{const s=a.slice().sort((x,y)=>x-y),n=s.length;return n?n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2:0;};
const FIXED=/emi|health|medic|util|recharge|fee|rent|insur|home|school|college/i,to50=n=>Math.round(n/50)*50;
// The usual month for each category, from the last three months. A one-time expense does not become a habit.
function budgetDraft(ym){
  const ms=[1,2,3].map(n=>ymAdd(ym,-n)).filter(m=>DB.expenses.some(e=>(e.date||'').startsWith(m))),by=ms.map(m=>{const o={};inYm(DB.expenses,m).filter(e=>!e.fund).forEach(e=>{const c=e.cat||'Other';o[c]=(o[c]||0)+e.amount;});return o;});
  const pm=lgPM(),st=pm&&(lgParty(pm.party)||{}).stance,cut=st==='defends'?.05:st==='criticises'?.15:.1,cats=[...new Set(by.flatMap(Object.keys))],lines=[];
  cats.forEach(c=>{const u=median(by.map(o=>o[c]||0));if(c!=='EMI'&&u>=100)lines.push({c,usual:Math.round(u),amt:to50(u*(FIXED.test(c)||u<500?1:1-cut))||50});});
  lines.sort((a,b)=>b.amt-a.amt);const top=lines.slice(0,7),names=new Set([...top.map(l=>l.c),'EMI']);
  const due=total(DB.debts.filter(d=>d.total>d.paid&&d.emi>0),d=>d.emi),emi=due||median(by.map(o=>o.EMI||0));if(emi)top.unshift({c:'EMI',usual:Math.round(median(by.map(o=>o.EMI||0))),amt:Math.round(emi)});
  const rest=median(by.map(o=>Object.entries(o).filter(([c])=>!names.has(c)).reduce((x,[,v])=>x+v,0)));if(rest>=50)top.push({c:'*',usual:Math.round(rest),amt:to50(rest*(1-cut))||50});
  return{id:uid(),ym,by:pm?pm.id:lgRole('Budget hawk','criticises'),st:'draft',at:today(),cut:Math.round(cut*100),lines:top,income:Math.round(median(ms.map(m=>total(inYm(DB.income,m)))))};
}
const budTotal=b=>total(b.lines,l=>l.amt),budName=c=>c==='*'?'Everything else':plain(catName(c));
const budFor=ym=>lgWorld().budgets.find(b=>b.ym===ym);
const budNextYm=()=>+today().slice(8)>=25?ymAdd(ymNow(),1):ymNow();
function budPresent(ym,auto){
  const w=lgWorld(),b=budgetDraft(ym);if(!b.lines.length){if(!auto)toast('Log a month of expenses first','bad');return false;}
  w.budgets=[b,...w.budgets.filter(x=>x.ym!==ym)].slice(0,14);
  lgAdd([lgSay(b.by,'news','Budget Day! '+monthName(ym)+' plan is ready: '+fmt(budTotal(b))+' for the full month. I made it from your real spending, so no excuses.')]);saveDB();if(!auto){lgSetTab('gov');toast('The budget is ready. Check it, then send it to the House.','good');}return true;
}
function budEdit(id){
  const b=lgWorld().budgets.find(x=>x.id===id);if(!b)return;
  openEditor({title:monthName(b.ym)+' budget',ok:'Save',value:Object.fromEntries(b.lines.map((l,i)=>['l'+i,l.amt])),fields:[...b.lines.map((l,i)=>({k:'l'+i,label:E(budName(l.c))+' (₹)',type:'number',hint:'Usual '+fmt(l.usual)})),{k:'nc',label:'Add another category',ph:'Gym'},{k:'na',label:'Amount (₹)',type:'number'}],
    onSave:o=>{b.lines.forEach((l,i)=>l.amt=Math.max(0,o['l'+i]||0));if(o.nc&&o.na>0)b.lines.push({c:o.nc,usual:0,amt:o.na});b.lines=b.lines.filter(l=>l.amt>0);b.st='draft';delete b.votes;delete b.on;saveDB();renderLifeGram();}});
}
let budBusy=false;
async function budVote(id){
  if(budBusy)return;let b=lgWorld().budgets.find(x=>x.id===id);if(!b)return;budBusy=true;renderLifeGram();let d={};const tot=budTotal(b);
  try{d=await lgCall({mode:'budget',budget:{month:monthName(b.ym),presentedBy:b.by,total:tot,usualIncome:b.income,lines:b.lines.map(l=>({name:budName(l.c),planned:l.amt,usual:l.usual}))}});}catch(e){d={};}
  budBusy=false;b=lgWorld().budgets.find(x=>x.id===id);if(!b)return;const over=b.income&&tot>b.income;let yes=3,no=0;
  lgActive().forEach(m=>{const x=(d.votes||[]).find(q=>lgMember(q.author)===m),st=(lgParty(m.party)||{}).stance;(x?x.vote==='yes':luck(b.id+m.id+tot)<(st==='defends'?.85:st==='criticises'?.4:.6)-(over?.35:0))?yes++:no++;});
  b.votes={yes,no};b.speech=d.speech?plain(lgClean(d.speech)).slice(0,300):'';b.st=yes>no?'passed':'rejected';
  lgAdd([lgSay(b.by,'news',(b.speech?b.speech+' ':'')+'Result: '+yes+' yes, '+no+' no. '+(b.st==='passed'?'The '+monthName(b.ym)+' budget passed!':'The House said no.'),{comments:(d.votes||[]).filter(x=>x.reason).slice(0,8).map(x=>lgComment({author:x.author,text:(x.vote==='yes'?'Yes. ':'No. ')+x.reason})).filter(Boolean)})]);
  if(b.st==='passed')budApply(b);const pm=lgPM();if(pm)lgPop(pm.party,b.st==='passed'?3:-3);
  saveDB();renderLifeGram();toast(b.st==='passed'?'Budget passed, '+yes+' to '+no:'Budget rejected, '+no+' to '+yes,b.st==='passed'?'good':'bad');
}
function budForce(id){const b=lgWorld().budgets.find(x=>x.id===id),pm=lgPM();if(!b)return;b.st='passed';b.forced=1;if(pm)lgPop(pm.party,-5);lgAdd([lgSay(lgFrom('criticises'),'controversial','The House said no and they passed the budget anyway. That is so not okay.')]);budApply(b);saveDB();renderLifeGram();toast('Passed by order'+(pm?'. Support went down.':'.'),'info');}
// A passed budget becomes your monthly budget when its month begins
function budApply(b){if(b.on||b.ym>ymNow())return false;b.on=1;b.was=DB.settings.budget||0;DB.settings.budget=budTotal(b);return true;}
function budgetTick(w){
  let ch=false;const ym=ymNow(),b=budFor(ym);
  if(b&&b.st==='passed'&&!b.on&&budApply(b)){ch=true;toast(monthName(ym)+' budget is now active: '+fmt(DB.settings.budget),'good');}
  if(!b&&ctl('budget.on')&&+today().slice(8)>=ctl('budget.day')&&+today().slice(8)<=ctl('budget.day')+6&&w.budDay!==ym){w.budDay=ym;ch=true;budPresent(ym,true);}
  return ch;
}
function budgetCard(){
  const w=lgWorld(),nx=budNextYm(),b=budFor(nx)||budFor(ymNow()),cur=budFor(ymNow());
  const draft=b=>{const t=budTotal(b),over=b.income&&t>b.income;return`<p>${E(nameOf(b.by))} wants <b class="money">${fmt(t)}</b> for ${monthName(b.ym)}.${b.income?` You usually earn <span class="money">${fmt(b.income)}</span>${over?', so this plan is <b style="color:var(--red)">'+fmt(t-b.income)+' too much</b>.':', so '+fmt(b.income-t)+' is left to save.'}`:''}</p>
    <div class="bud-l">${b.lines.map(l=>`<div><span>${E(budName(l.c))}</span><small>${l.usual&&l.usual!==l.amt?'usual '+fmt(l.usual):''}</small><b class="money">${fmt(l.amt)}</b></div>`).join('')}</div>
    ${b.st==='rejected'?`<p class="text-dim">Rejected, ${b.votes.no} to ${b.votes.yes}. Change it and try again.</p>`:'<p class="text-dim text-sm">If it passes, this becomes your monthly budget'+(b.ym>ymNow()?' on 1 '+monthName(b.ym):'')+'.</p>'}
    <div class="flex gap8 flex-wrap mt8"><button class="btn btn-amber btn-sm" ${budBusy?'disabled':''} onclick="budVote('${b.id}')">${budBusy?'Voting…':'Send to the House'}</button><button class="btn btn-outline btn-sm" onclick="budEdit('${b.id}')">Change amounts</button>${b.st==='rejected'?`<button class="btn btn-outline btn-sm" onclick="budForce('${b.id}')">Pass it anyway</button>`:''}</div>`;};
  const live=b=>{const ex=inYm(DB.expenses,b.ym).filter(e=>!e.fund),names=new Set(b.lines.map(l=>l.c)),t=budTotal(b),sp=total(ex);return`<p><b class="money">${fmt(Math.round(sp))}</b> of <span class="money">${fmt(t)}</span> used in ${monthName(b.ym)}${b.forced?', passed by order':b.votes?', passed '+b.votes.yes+' to '+b.votes.no:''}.</p>
    ${b.lines.map(l=>{const s=total(ex.filter(e=>l.c==='*'?!names.has(e.cat||'Other'):(e.cat||'Other')===l.c)),r=l.amt?s/l.amt:0;return`<div class="bud-r ${r>1?'over':''}"><div class="flex justify-between gap8"><span>${E(budName(l.c))}</span><small class="money">${fmt(Math.round(s))} of ${fmt(l.amt)}</small></div><div class="prog-wrap"><div class="prog-fill" style="width:${Math.min(100,r*100)}%"></div></div></div>`;}).join('')}<button class="btn btn-outline btn-sm mt8" onclick="budEdit('${b.id}')">Change it</button>`;};
  const wait=b=>`<p>The ${monthName(b.ym)} budget passed: <b class="money">${fmt(budTotal(b))}</b>. It starts on 1 ${monthName(b.ym)}.</p><button class="btn btn-outline btn-sm mt8" onclick="budEdit('${b.id}')">Change it</button>`;
  const none=`<p class="text-dim">The president presents a budget on day ${ctl('budget.day')} of the month, made from your last three months.</p><button class="btn btn-amber btn-sm mt8" onclick="budPresent('${nx}')">Present the ${monthName(nx)} budget</button>`;
  return`<section class="card budget"><div class="sec-head">Budget Day</div>${cur&&cur.st==='passed'&&cur!==b?live(cur)+'<hr/>':''}${!b?none:b.st==='passed'?(b.ym>ymNow()?wait(b):live(b))+(b.ym<nx?'<hr/>'+none:''):draft(b)}</section>`;
}

// ── Protests ───────────────────────────────────────────────────
function idleInfo(){ // how long has the purse had money that nobody used
  const P=lgWorld().purse,left=purseLeft();if(left<100)return null;const lo=P.out.map(x=>x.d).sort().pop()||'',later=P.in.filter(x=>x.d>lo).map(x=>x.d).sort();
  const since=lo&&left-total(P.in.filter(x=>x.d>lo),x=>x.amt)>0?lo:later[0]||lo||today();return{left,since,days:daysBetween(since,today())};
}
function protestTeam(){const w=lgWorld(),pm=lgPM(),l=w.parties.filter(p=>(!pm||p.id!==pm.party)&&lgActive().some(m=>m.party===p.id));return l.find(p=>p.stance==='criticises')||l.sort((a,b)=>w.pop[b.id]-w.pop[a.id])[0]||w.parties[0];}
const protestLead=p=>{const l=lgActive().filter(m=>m.party===p.id);return(l.find(m=>m.role==='Leader')||l[0]||lgActive()[0]).id;};
function protestHit(n){const pm=lgPM();if(pm)lgPop(pm.party,-n);const t=protestTeam();if(!pm||t.id!==pm.party)lgPop(t.id,Math.ceil(n/2));}
function protestTick(w){
  if(!lgActive().length)return false;if(!ctl('protest.on')){if(!w.protest)return false;w.protest=null;return true;}const i=idleInfo(),p=w.protest,t=today();
  if(!i||i.days<IDLE_DAYS){
    if(p){w.protest=null;const pm=lgPM();if(pm)lgPop(pm.party,5);lgAdd([lgSay(protestLead(protestTeam()),'news','Protest over. The money is finally doing something. We ate.')]);return true;}
    if(i&&i.days>=WARN_DAYS&&w.warned!==i.since){w.warned=i.since;lgAdd([lgSay(lgReporter(),'news',fmt(i.left)+' tax money has been sleeping for '+i.days+' days. If nobody uses it in '+(IDLE_DAYS-i.days)+' days, people will protest.')]);return true;}
    return false;
  }
  if(isQuiet())return false;
  if(!p){const team=protestTeam();w.protest={at:t,hit:t};protestHit(ctl('protest.hit'));lgAdd([lgSay(protestLead(team),'controversial','WE ARE OUTSIDE. '+fmt(i.left)+' of tax money and zero use for '+i.days+' days. Where is our money, bro?',{comments:[lgComment({author:lgFrom('gossips'),text:'I am only here for the free samosas.'}),lgPM()?lgComment({author:lgPM().id,text:'I hear you. Give me some time.'}):null].filter(Boolean)})]);return true;}
  if(p.promise){if(t<=p.promise)return false;p.promise=null;p.hit=t;p.lied=(p.lied||0)+1;protestHit(10);lgAdd([lgSay(protestLead(protestTeam()),'controversial','They gave us a date. The date is gone. The money is still sleeping. Caught in 4K.')]);return true;}
  if(daysBetween(p.hit,t)>=7){p.hit=t;const wk=Math.max(1,Math.floor(daysBetween(p.at,t)/7));protestHit(Math.min(12,4*wk));lgAdd([lgSay(protestLead(protestTeam()),'controversial','Week '+(wk+1)+' of the protest. Still outside. Still no project.')]);return true;}
  return false;
}
function protestDate(){
  openEditor({title:'Give them a date',ok:'Promise it',value:{d:dayAt(today(),7)},fields:[{k:'d',label:'The money will be used by',type:'date',req:1,full:1,hint:'Up to 14 days from now. Support stops falling until then. Miss it and it falls harder.'}],onSave:o=>{
    if(o.d<=today()||o.d>dayAt(today(),14)){toast('Pick a day in the next 14 days','bad');return false;}
    const w=lgWorld(),pm=lgPM();if(!w.protest)return;w.protest.promise=o.d;lgAdd([lgSay(pm?pm.id:lgReporter(),'news','I promise: the tax money will be used by '+qlDay(o.d)+'. You can hold me to it.')]);saveDB();renderLifeGram();}});
}
function protestBanner(){
  const w=lgWorld(),p=w.protest,i=idleInfo();if(!p||!i)return'';const team=protestTeam(),S=['USE THE MONEY',fmt(i.left)+' WHERE?',i.days+' DAYS, 0 WORK','WAKE UP','NOT SLAY'];
  return`<section class="card protest" style="--c:${team.color}"><div class="signs" aria-hidden="true">${S.map((s,n)=>`<i style="--n:${n}">${E(s)}</i>`).join('')}</div><h2>People are protesting</h2><p><b class="money">${fmt(i.left)}</b> of tax money has not been used for ${i.days} days. ${p.promise?'You promised to use it by '+qlDay(p.promise)+'.':lgPM()?'The president loses support every week.':''}</p><div class="flex gap8 flex-wrap mt8"><button class="btn btn-amber btn-sm" onclick="$('#gov-proj').scrollIntoView({behavior:'smooth',block:'center'})">Use the money</button>${p.promise?'':'<button class="btn btn-outline btn-sm" onclick="protestDate()">Give a date</button>'}${w.election?'':'<button class="btn btn-outline btn-sm" onclick="lgCallElection()">Call an election</button>'}</div></section>`;
}

// ── Clock and briefing ─────────────────────────────────────────
function houseTick(){const w=lgWorld(),a=courtTick(w),b=budgetTick(w),c=protestTick(w),d=hrTick(w);if(a||b||c||d){saveDB();if($('#page-lifegram.active')&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))renderLifeGram();}}
function houseBrief(){
  const w=lgWorld(),c=w.cases[0],b=budFor(ymNow())||budFor(budNextYm()),i=idleInfo();
  const hr=hrCfg(w),hn=hr.on?hrRuns(hr.lim).now.length:0;
  return{...(hn>1?{longOfficeDaysInARow:hn}:{}),court:c?{law:plain(c.text),stage:c.st,verdict:c.verdict||'none yet'}:null,budget:b?{month:monthName(b.ym),total:budTotal(b),status:b.st}:null,protest:w.protest&&i?{about:'tax money not used',amount:i.left,days:i.days,promisedDate:w.protest.promise||null}:null};
}
