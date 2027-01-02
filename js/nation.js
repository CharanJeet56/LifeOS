// ═══════════════════════════════════════════════════════════════
// NATION — elections with real dates, governments, forever laws and the tax purse
//
// Timeline of an election: the president steps down 7 days before voting opens,
// nobody rules until the result, and purse projects are frozen in between.
// ═══════════════════════════════════════════════════════════════
const DAY_MS=864e5,FOREVER='9999-12-31';
const elValue=(a,b)=>({startD:ymdLocal(new Date(a)),startT:clock(a),endD:ymdLocal(new Date(b)),endT:clock(b)});
const whenText=t=>qlDay(ymdLocal(new Date(t)))+', '+new Date(t).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',hour12:true});
const leftText=ms=>{const m=Math.max(0,Math.round(ms/6e4)),d=Math.floor(m/1440),h=Math.floor(m%1440/60);return d?d+'d '+h+'h':h?h+'h '+m%60+'m':m+' min';};
const lgReporter=()=>(lgActive().find(m=>m.role==='Reporter')||lgPick(lgActive())).id;
const lgFrom=stance=>{const w=lgWorld(),ids=w.parties.filter(p=>p.stance===stance).map(p=>p.id),l=lgActive().filter(m=>ids.includes(m.party));return lgPick(l.length?l:lgActive()).id;};

function nationSetup(w){
  w.purse=w.purse||{in:[],out:[],moved:0};w.projects=w.projects||[];w.terms=w.terms||[];
  houseSetup(w);
  if(!w.v2){w.v2=1;w.laws.unshift({id:'tax-big',kind:'tax',text:'Big Spend Tax',limit:500,rate:10,on:'any',skip:true,by:'user',status:'passed',at:today(),from:today(),until:FOREVER});}
}

// ── The purse ──────────────────────────────────────────────────
const taxLaws=w=>w.laws.filter(l=>l.kind==='tax'&&l.status==='passed'&&!l.off);
const taxOf=(amount,rate)=>Math.round(amount*rate/100);
// A tax is a list of rules read left to right. AND ties rules together, OR starts a new set, NOT flips one rule.
const RULES={cat:['Category is','category is','category is not'],text:['Description contains','description contains','description does not contain'],over:['Amount is over','amount is over','amount is not over'],under:['Amount is under','amount is under','amount is not under'],tag:['Tag is','tag is','tag is not'],day:['Day is','day is','day is not']};
const DAYS7=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
// Taxes made before rules existed only had a scope and a limit
const lawRules=l=>l.rules||[...(l.on==='waste'?[{f:'tag',v:'Waste'}]:l.on&&l.on!=='any'?[{f:'cat',v:l.on}]:[]),...(l.limit?[{j:'and',f:'over',v:l.limit}]:[])];
// Every category typed by hand lives under Other. No tags picked means all of them.
const customCats=()=>{const n={};DB.expenses.forEach(e=>{const c=e.cat||'Other';if((c==='Other'||!QL_CATS.includes(c)))n[c]=(n[c]||0)+1;});return Object.keys(n).sort((a,b)=>(b==='Other')-(a==='Other')||n[b]-n[a]);};
const subName=c=>c==='Other'?'No name given':c;
function ruleHit(r,e){
  const v=String(r.v==null?'':r.v).trim(),wd=()=>new Date(e.date+'T12:00').getDay();let ok=false;
  if(r.f==='cat')ok=v==='Other'?!QL_CATS.includes(e.cat)||e.cat==='Other'?!(r.sub||[]).length||r.sub.includes(e.cat||'Other'):false:e.cat===v;else if(r.f==='tag')ok=e.tag===v;else if(r.f==='over')ok=e.amount>+v;else if(r.f==='under')ok=e.amount<+v;
  else if(r.f==='day')ok=v==='Weekday'?wd()%6!==0:v==='Weekend'?wd()%6===0:DAYS7[wd()]===v;
  else if(r.f==='text'){const d=((e.desc||'')+' '+(e.note||'')).toLowerCase();ok=v.toLowerCase().split(',').map(x=>x.trim()).filter(Boolean).some(x=>d.includes(x));}
  return r.not?!ok:ok;
}
function rulesHit(R,e){const sets=[[]];R.forEach((r,i)=>{if(i&&r.j==='or')sets.push([]);sets[sets.length-1].push(r);});return sets.some(g=>g.every(r=>ruleHit(r,e)));}
const ruleText=r=>RULES[r.f][r.not?2:1]+' '+(r.f==='over'||r.f==='under'?fmt(+r.v||0):r.f==='text'?String(r.v||'').split(',').map(x=>'“'+x.trim()+'”').join(' or '):r.f==='cat'&&r.v==='Other'?(r.sub||[]).length?'Other ('+r.sub.map(c=>plain(subName(c))).join(', ')+')':'Other':r.v);
const rulesText=R=>R.length?R.map((r,i)=>(i?(r.j==='or'?', or ':' and '):'')+ruleText(r)).join(''):'any expense';
function taxHits(l,e){
  if(e.fund||!(e.amount>0))return false;
  if(l.skip&&(e.auto||e.cat==='EMI'||isPrivate(e.desc)))return false;
  return rulesHit(lawRules(l),e);
}
const taxSig=e=>[e.amount,e.cat,e.tag,e.desc,e.note||'',e.date].join('|');
const oneTax=()=>lgWorld().oneTax!==false;
let taxNew=0,taxAt=0;
// Runs on every save. Each tax entry follows its expense: edit it and the tax changes, delete it and the tax goes back.
function taxSync(){
  const w=DB.lifegram&&DB.lifegram.world;if(!w||!w.purse)return;
  const P=w.purse,byId=new Map(DB.expenses.map(e=>[e.id,e])),old=ymdLocal(daysAgo(45)),had=new Set();
  P.in=P.in.filter(x=>{
    if(x.fine)return true;                     // court fines have no expense behind them
    const e=byId.get(x.exp);
    if(had.has(x.law+':'+x.exp))return false;  // two devices taxed the same expense
    if(!e)return x.d<old;                      // an old expense was tidied away, the tax was still paid
    const sig=taxSig(e);
    if(x.sig==null){if(!(e.amount>(x.limit||0)))return false;x.sig=sig;}
    else if(x.sig!==sig){const l=w.laws.find(q=>q.id===x.law);if(l&&!taxHits(l,e))return false;x.sig=sig;}   // the expense was edited, so ask the law again
    x.base=e.amount;x.amt=taxOf(e.amount,x.rate);x.d=e.date;had.add(x.law+':'+x.exp);return true;
  });
  const one=w.oneTax!==false,top=new Map();    // one expense, one tax: only the highest stays
  if(one){P.in.forEach(x=>{const t=!x.fine&&top.get(x.exp);if(!x.fine&&(!t||x.amt>t.amt))top.set(x.exp,x);});P.in=P.in.filter(x=>x.fine||top.get(x.exp)===x);}
  taxLaws(w).forEach(l=>DB.expenses.forEach(e=>{
    if(e.date<l.from||had.has(l.id+':'+e.id)||!taxHits(l,e))return;
    const amt=taxOf(e.amount,l.rate),old=one&&top.get(e.id);if(amt<1||(old&&old.amt>=amt))return;
    if(old)P.in.splice(P.in.indexOf(old),1);
    const n={law:l.id,exp:e.id,d:e.date,base:e.amount,rate:l.rate,sig:taxSig(e),amt};P.in.push(n);top.set(e.id,n);
    if(Date.now()-taxAt>1500)taxNew=0;taxNew+=amt-(old?old.amt:0);taxAt=Date.now();
  }));
  P.moved=Math.min(P.moved||0,total(P.in,x=>x.amt));
}
// What to add to the "logged" message, once
function taxNote(){const n=Date.now()-taxAt<1500?taxNew:0;taxNew=0;return n?', '+fmt(n)+' tax to the purse':'';}
const purseIn=(a,b)=>total(lgWorld().purse.in.filter(x=>(!a||x.d>=a)&&(!b||x.d<=b)),x=>x.amt);
const purseOut=(a,b)=>total(lgWorld().purse.out.filter(x=>(!a||x.d>=a)&&(!b||x.d<=b)),x=>x.amt);
const purseLeft=()=>purseIn()-purseOut();
function purseMoved(){const w=lgWorld(),n=purseIn()-w.purse.moved;w.purse.moved=purseIn();saveDB();renderLifeGram();toast(fmt(n)+' is safe in the purse','good');}

// ── Projects: what the tax money is for ────────────────────────
const isQuiet=()=>{const e=lgWorld().election;return!!e&&!lgPM()&&Date.now()>=e.start-QUIET_DAYS*DAY_MS;};
function projEdit(id,seed){
  const w=lgWorld(),p=w.projects.find(x=>x.id===id)||seed||{};
  openEditor({title:id?'Edit project':'New project',value:p,ok:id?'Save':'Add project',fields:[{k:'title',label:'What should the purse pay for?',req:1,full:1,ph:'A Python course'},{k:'cost',label:'Cost (₹)',type:'number',req:1},{k:'why',label:'Why it is useful',full:1,ph:'Helps me switch jobs'}],
    del:id?()=>{w.projects=w.projects.filter(x=>x.id!==id);saveDB();renderLifeGram();}:null,
    onSave:o=>{if(!(o.cost>0)){toast('Add a cost','bad');return false;}if(id)Object.assign(p,o);else w.projects.push({id:uid(),...o,status:'open',by:p.by||'user',at:today()});saveDB();renderLifeGram();}});
}
function projPay(id){
  const w=lgWorld(),p=w.projects.find(x=>x.id===id);if(!p)return;
  if(isQuiet()){toast('Nobody rules right now. Projects start again after the result.','bad');return;}
  openEditor({title:'Pay for '+p.title,ok:'Pay from the purse',value:{cost:p.cost,log:true},fields:[{k:'cost',label:'Actual cost (₹)',type:'number',req:1,hint:'The purse has '+fmt(purseLeft())},{k:'log',label:'Also add it to my expenses',type:'check',hint:'It is not taxed and does not touch today’s limit'}],onSave:o=>{
    if(!(o.cost>0)||o.cost>purseLeft()){toast(o.cost>0?'The purse only has '+fmt(purseLeft()):'Add a cost','bad');return false;}
    const t=today(),out={id:uid(),proj:id,what:p.title,d:t,amt:o.cost};
    if(o.log){const e={id:uid(),date:t,amount:o.cost,tag:'Need',desc:p.title,cat:'Other',fund:1};DB.expenses.push(e);out.exp=e.id;}
    w.purse.out.push(out);Object.assign(p,{status:'done',paid:o.cost,doneAt:t});
    const pm=lgPM();if(pm)lgPop(pm.party,4);
    lgAdd([lgSay(pm?pm.id:lgReporter(),'news',(pm?'Promised it, did it. ':'Big W for the House. ')+p.title+' is done, '+fmt(o.cost)+' paid from the tax purse.',{comments:[lgComment({author:lgFrom('criticises'),text:'Okay fine, that one is actually useful. Next.'})].filter(Boolean)})]);
    protestTick(w);saveDB();renderLifeGram();if($('#page-finance.active'))renderExpenses();toast('Done. '+fmt(purseLeft())+' left in the purse','good');
  }});
}
function projUndo(id){
  const w=lgWorld(),p=w.projects.find(x=>x.id===id),o=w.purse.out.find(x=>x.proj===id);if(!p)return;
  if(o){w.purse.out=w.purse.out.filter(x=>x!==o);if(o.exp)DB.expenses=DB.expenses.filter(e=>e.id!==o.exp);}
  p.status='open';delete p.paid;delete p.doneAt;saveDB();renderLifeGram();toast('Money is back in the purse','info');
}
const CABINET=[['A book you will really read',400,'Cheap, and it makes you sharper'],['One month of a course',800,'Learn one skill well'],['Emergency money',1000,'Future you will say thanks'],['Good walking shoes fund',1500,'Your legs carry you all day'],['A treat for someone at home',500,'Tax money should make people smile']];
let cabinet=[],cabBusy=false;
async function cabinetAsk(){
  if(cabBusy)return;cabBusy=true;renderLifeGram();
  try{const d=await lgCall({mode:'cabinet'});if(d.error)throw new Error(d.error);cabinet=(d.ideas||[]).filter(x=>x.title&&x.cost>0&&!isPrivate(x.title)).slice(0,4).map(x=>({title:lgClean(x.title).slice(0,70),cost:Math.round(x.cost),why:lgClean(x.why).slice(0,120),by:(lgMember(x.author)||{}).id}));if(!cabinet.length)throw new Error('empty');}
  catch(e){cabinet=CABINET.slice().sort(()=>Math.random()-.5).slice(0,3).map(x=>({title:x[0],cost:x[1],why:x[2],by:lgPick(lgActive()).id}));}
  cabBusy=false;renderLifeGram();
}
function cabinetPick(i){const x=cabinet.splice(i,1)[0];lgWorld().projects.push({id:uid(),title:x.title,cost:x.cost,why:x.why,by:x.by||'user',status:'open',at:today()});saveDB();renderLifeGram();toast('Added to the plan','good');}

// ── Governments ────────────────────────────────────────────────
const MAN_ST={todo:'Not started',doing:'Working on it',done:'Done'};
function manNext(i){const g=lgWorld().gov,m=g&&g.manifesto[i];if(!m)return;m.st=m.st==='todo'?'doing':m.st==='doing'?'done':'todo';m.at=today();const pm=lgPM();if(pm&&m.st==='done')lgPop(pm.party,2);saveDB();renderLifeGram();}
function manEdit(i){
  const g=lgWorld().gov;if(!g)return;const m=g.manifesto[i];
  openEditor({title:m?'Edit promise':'Add a promise',value:m||{},fields:[{k:'text',label:'What will this government do?',req:1,full:1,ph:'Finish two tasks every day'}],del:m?()=>{g.manifesto.splice(i,1);saveDB();renderLifeGram();}:null,onSave:o=>{if(m)m.text=o.text;else g.manifesto.push({text:o.text,st:'todo'});saveDB();renderLifeGram();}});
}
function termCard(g,m,to){
  const p=lgParty(m.party)||{},a=g.since,b=to;
  return{name:m.name,party:p.name||'',color:p.color||'#c39bff',from:a,to:b,tax:purseIn(a,b),spent:purseOut(a,b),built:lgWorld().projects.filter(x=>x.status==='done'&&x.doneAt>=a&&x.doneAt<=b).length,done:g.manifesto.filter(x=>x.st==='done').length,of:g.manifesto.length};
}
const verdict=t=>{const r=t.of?t.done/t.of:0;return r>=.75?['Huge W','var(--green)']:r>=.4?['Decent','var(--amber)']:['Mid, honestly','var(--red)'];};
function resign(e){
  const w=lgWorld(),m=lgPM();if(!m)return;
  const g=w.gov||{since:w.pm.since||today(),manifesto:[]},day=ymdLocal(new Date(Math.min(Date.now(),Math.max(e.start-QUIET_DAYS*DAY_MS,new Date(g.since+'T12:00').getTime())))),t=termCard(g,m,day);
  w.terms=[t,...w.terms].slice(0,20);e.left={pm:w.pm,gov:w.gov};w.pm=null;w.gov=null;
  lgAdd([lgSay(m.id,'news','I am stepping down today. '+(t.of?t.done+' of '+t.of+' promises done, ':'')+fmt(t.tax)+' tax collected. The chair is empty now. Go vote, bestie.'),lgSay(lgReporter(),'news','BREAKING: '+m.name+' has resigned. No one runs the '+w.name+' until the result. Projects are on pause.')]);
}

// ── Elections ──────────────────────────────────────────────────
const elPhase=e=>Date.now()<e.start?'campaign':Date.now()<e.end?'voting':'counting';
const elFields=[{k:'startD',label:'Voting opens',type:'date',req:1},{k:'startT',label:'at',type:'time',req:1},{k:'endD',label:'Voting closes',type:'date',req:1},{k:'endT',label:'at',type:'time',req:1},{type:'html',html:'<p class="text-dim text-sm">If there is a president, they step down 7 days before voting opens. After that nobody rules until the result.</p>'}];
function elTimes(o,moving){
  const s=new Date(o.startD+'T'+o.startT).getTime(),e=new Date(o.endD+'T'+o.endT).getTime();
  if(!s||!e){toast('Pick both times','bad');return null;}
  if(e<=s){toast('Voting must close after it opens','bad');return null;}
  if(e<=Date.now()){toast('The closing time is already over','bad');return null;}
  if(!moving&&s<Date.now()-6e5){toast('Voting cannot open in the past','bad');return null;}
  return{start:s,end:e};
}
const FALLBACK=[
  {promise:'No payment over the daily limit without sleeping on it',points:['Check the budget every Sunday','Cut one useless spend each week'],project:['A money book',400]},
  {promise:'Study one hour every day',points:['Finish one course chapter a week','Screens off after 11 pm'],project:['One month of a course',800]},
  {promise:'Finish two tasks before lunch',points:['Clear every late task','Plan tomorrow each night'],project:['A desk setup that helps focus',1000]},
  {promise:'Walk twenty minutes every day',points:['Cook at home three times a week','Sleep before midnight'],project:['Good walking shoes fund',1500]}];
function lgCallElection(){
  const w=lgWorld();if(w.election){toast('An election is already planned','bad');return;}
  if(w.parties.filter(p=>lgActive().some(m=>m.party===p.id)).length<2){toast('You need two parties with members','bad');return;}
  const d=new Date();d.setDate(d.getDate()+(lgPM()?8:1));d.setHours(9,0,0,0);const c=new Date(d);c.setDate(c.getDate()+1);c.setHours(21,0,0,0);
  const f=w.parties.map(p=>{const l=lgActive().filter(m=>m.party===p.id);return l.length?{k:'c_'+p.id,label:p.name+' candidate',type:'select',opts:[['','Sit this one out'],...l.map(m=>[m.id,m.name+', '+m.role])],def:(l.find(m=>m.role==='Leader')||l[0]).id}:null;}).filter(Boolean);
  openEditor({title:'Schedule an election',ok:'Announce it',value:elValue(d,c),fields:[...elFields,...f],onSave:o=>{
    const cand=w.parties.map(p=>o['c_'+p.id]).filter(Boolean);if(cand.length<2){toast('Pick at least two candidates','bad');return false;}
    const t=elTimes(o);if(!t)return false;
    w.election={id:uid(),...t,cand:cand.map(id=>({id,promise:''})),my:''};
    lgAdd([lgSay(lgReporter(),'news','Election dates are out! Voting opens '+whenText(t.start)+' and closes '+whenText(t.end)+'. In the race: '+cand.map(id=>lgMember(id).name).join(', ')+'. This will be cinema.')]);
    lgElectionTick();saveDB();lgSetTab('election');campaign();
  }});
}
async function campaign(){
  const e=lgWorld().election,d=await lgCall({mode:'campaign',candidates:e.cand.map(c=>({id:c.id,name:lgMember(c.id).name,party:lgParty(lgMember(c.id).party).name}))});
  if(lgWorld().election!==e&&(lgWorld().election||{}).id!==e.id)return;const E2=lgWorld().election;
  E2.cand.forEach((c,i)=>{
    const s=(d.speeches||[]).find(x=>lgMember(x.author)&&lgMember(x.author).id===c.id),b=FALLBACK[i%FALLBACK.length],ok=t=>plain(lgClean(t||''));
    c.promise=s&&s.promise?ok(s.promise).slice(0,160):b.promise;c.points=(s&&s.points&&s.points.length?s.points.map(ok):b.points).filter(Boolean).slice(0,3).map(x=>x.slice(0,120));
    c.project=s&&s.project&&s.project.title&&s.project.cost>0&&!isPrivate(s.project.title)?{title:ok(s.project.title).slice(0,70),cost:Math.round(s.project.cost)}:{title:b.project[0],cost:b.project[1]};
    lgAdd([lgSay(c.id,'election',s&&s.speech?ok(s.speech).slice(0,500):'My promise to this House: '+c.promise+'. No cap.')]);
  });
  saveDB();renderLifeGram();
}
function lgReschedule(){
  const e=lgWorld().election;if(!e)return;
  openEditor({title:'Change the dates',value:elValue(e.start,e.end),fields:elFields,onSave:o=>{const t=elTimes(o,true);if(!t)return false;Object.assign(e,t);if(Date.now()<e.start)e.opened=0;lgAdd([lgSay(lgReporter(),'news','New election dates. Voting opens '+whenText(t.start)+' and closes '+whenText(t.end)+'.')]);lgElectionTick();saveDB();renderLifeGram();}});
}
function lgCancelElection(){
  const w=lgWorld(),e=w.election;if(!e)return;const back=e.left&&lgMember(e.left.pm.id);
  if(!confirm('Call off this election?'+(back?' '+back.name+' goes back to being president.':'')))return;
  if(back){w.pm=e.left.pm;w.gov=e.left.gov;w.terms.shift();}
  w.election=null;lgAdd([lgSay(lgReporter(),'news','Plot twist. The election is called off.'+(back?' '+back.name+' is back in the chair.':''))]);saveDB();renderLifeGram();
}
function lgVote(id){const e=lgWorld().election;if(!e)return;if(elPhase(e)!=='voting'){toast('Voting is not open yet','bad');return;}e.my=id;saveDB();renderLifeGram();toast('You voted for '+lgMember(id).name,'good');}
function lgTally(e){ // members vote with their party, swayed by popularity, your real score and a little luck fixed per election
  const w=lgWorld(),score=computeHealthScore().score,rnd=s=>{let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return(h%1000)/1000;},v={};e.cand.forEach(c=>v[c.id]=0);
  lgActive().forEach(m=>{let best='',bs=-1e9;e.cand.forEach(c=>{const p=lgParty((lgMember(c.id)||{}).party);if(!p)return;const s=(p.id===m.party?55:0)+w.pop[p.id]*.6+(p.stance==='defends'?score*.35:p.stance==='criticises'?(100-score)*.35:18)+rnd(e.id+m.id+c.id)*45;if(s>bs){bs=s;best=c.id;}});if(best)v[best]++;});
  if(e.my&&v[e.my]!=null)v[e.my]+=3;return v;
}
function lgElectionTick(force){
  const w=lgWorld(),e=w.election;if(!e)return;const now=Date.now();let ch=false;
  if(lgPM()&&(force||now>=e.start-QUIET_DAYS*DAY_MS)){resign(e);ch=true;}
  if(!force&&now>=e.start&&now<e.end&&!e.opened){e.opened=1;ch=true;lgAdd([lgSay(lgReporter(),'news','Polls are OPEN. Closing '+whenText(e.end)+'. Your vote counts as three, so no excuses.')]);}
  if(!force&&now<e.end){if(ch){saveDB();if($('#page-lifegram.active'))renderLifeGram();}return;}
  const ok=e.cand.filter(c=>lgMember(c.id));if(!ok.length){w.election=null;saveDB();return;}
  const v=lgTally(e),win=ok.sort((a,b)=>v[b.id]-v[a.id]||w.pop[lgMember(b.id).party]-w.pop[lgMember(a.id).party])[0],m=lgMember(win.id),p=lgParty(m.party);
  w.past=[{at:now,win:m.name,party:p.name,color:p.color,votes:ok.map(c=>[lgMember(c.id).name,v[c.id]])},...w.past].slice(0,12);
  w.pm={id:m.id,since:today()};w.election=null;lgPop(p.id,8);w.parties.filter(x=>x.id!==p.id).forEach(x=>lgPop(x.id,-3));
  w.gov={since:today(),manifesto:[]};
  if(win.promise){const id=uid();w.laws.unshift({id,text:win.promise,by:m.id,status:'passed',yes:v[win.id],no:0,at:today(),until:dayAt(today(),7),kind:'promise'});w.gov.manifesto.push({text:win.promise,st:'doing',law:id});}
  (win.points||[]).forEach(t=>w.gov.manifesto.push({text:t,st:'todo'}));
  if(win.project){const id=uid();w.projects.push({id,...win.project,why:'Promised in the election',by:m.id,status:'open',at:today()});}
  lgAdd([lgSay(lgReporter(),'news',m.name+' of the '+p.name+' WINS with '+v[win.id]+' votes and is the new President of the '+w.name+'!'),lgSay(m.id,'election','We did it. '+(win.promise?'First rule starts today: '+win.promise+'.':'Work starts now.')+' Judge me by the manifesto.')]);
  saveDB();renderLifeGram();toast(m.name+' is the new president','good');
}

// ── Laws ───────────────────────────────────────────────────────
const lawText=l=>l.kind==='tax'?l.text+': '+l.rate+'% when '+rulesText(lawRules(l)).replace(/^any expense$/,'I spend on anything'):l.text;
// Challenges can run for hours, days, or between two dates
const lawLive=l=>l.status==='passed'&&(l.start||0)<=Date.now()&&(l.end?Date.now()<l.end:l.until>=today());
const lawOver=l=>l.status==='passed'&&(l.end?Date.now()>=l.end:l.until<today());
function lawLeft(l){
  if((l.start||0)>Date.now())return'Starts '+qlDay(ymdLocal(new Date(l.start)))+', ends '+qlDay(l.until);
  if(!l.end){const n=daysBetween(today(),l.until);return n?n+' day'+(n===1?'':'s')+' left':'Last day';}
  const m=Math.max(1,Math.ceil((l.end-Date.now())/6e4));return m<2880?hm(m)+' left':Math.ceil(m/1440)+' days left';
}
function lgPropose(){
  openModal('What kind of law?',`<div class="law-kinds"><button onclick="lawTax()">${ico('hand-coins')}<b>Automatic tax</b><span>Takes a cut of big or useless spends and drops it in the purse. Lasts until you end it.</span></button><button onclick="lawNew(true)">${ico('shield')}<b>Forever rule</b><span>No end date. Counts how many days you hold it.</span></button><button onclick="lawNew(false)">${ico('flame')}<b>Short challenge</b><span>A promise for any hours, days or dates you pick. Keep it for 40 XP.</span></button></div>`);
}
let taxR=[],taxId='';
function ruleRow(r,i){
  const cats=QL_CATS.filter(c=>c!=='EMI'),subs=r.f==='cat'&&r.v==='Other'?customCats():[],sel=(k,o,lab)=>`<select aria-label="${lab}" onchange="ruleSet(${i},'${k}',this.value)">${o.map(x=>{const[a,b]=Array.isArray(x)?x:[x,x];return`<option value="${E(a)}"${String(r[k])===String(a)?' selected':''}>${E(b)}</option>`;}).join('')}</select>`;
  const val=r.f==='cat'?sel('v',cats,'Category'):r.f==='tag'?sel('v',TAGS,'Tag'):r.f==='day'?sel('v',['Weekday','Weekend',...DAYS7],'Day'):r.f==='text'?`<input aria-label="Words to look for" value="${E(r.v||'')}" placeholder="swiggy, zomato" oninput="ruleSet(${i},'v',this.value,1)"/>`:`<input aria-label="Amount" type="number" inputmode="decimal" value="${E(r.v||'')}" placeholder="500" oninput="ruleSet(${i},'v',this.value,1)"/>`;
  return`<div class="rule ${i&&r.j==='or'?'or':''}">${i?`<div class="seg rule-j"><button type="button" class="${r.j!=='or'?'on':''}" onclick="ruleSet(${i},'j','and')">AND</button><button type="button" class="${r.j==='or'?'on':''}" onclick="ruleSet(${i},'j','or')">OR</button></div>`:'<span class="rule-j first">Tax it when</span>'}<div class="rule-b"><button type="button" class="ql-chip ${r.not?'on':''}" aria-pressed="${!!r.not}" onclick="ruleSet(${i},'not',${!r.not})">NOT</button>${sel('f',Object.entries(RULES).map(([k,x])=>[k,x[0]]),'Rule')}${val}<button type="button" class="del-btn" data-ed="1" aria-label="Remove this rule" onclick="taxR.splice(${i},1);ruleDraw()">${ico('x')}</button></div>${subs.length?`<div class="rule-sub"><span>Which ones?</span><button type="button" class="ql-chip ${(r.sub||[]).length?'':'on'}" aria-pressed="${!(r.sub||[]).length}" onclick="ruleSub(${i},-1)">All of Other</button>${subs.map((c,n)=>`<button type="button" class="ql-chip ${(r.sub||[]).includes(c)?'on':''}" aria-pressed="${(r.sub||[]).includes(c)}" onclick="ruleSub(${i},${n})">${E(subName(c))}</button>`).join('')}</div>`:''}</div>`;
}
const RULE_DEF={cat:'Food',tag:'Waste',day:'Weekend',text:'',over:500,under:100};
function ruleSet(i,k,v,quiet){const r=taxR[i];r[k]=v;if(k==='f')r.v=RULE_DEF[v];if(k!=='not'&&k!=='j')delete r.sub;if(quiet)taxTry();else ruleDraw();}
function ruleSub(i,n){const r=taxR[i],c=customCats()[n],top=($('#tax-rules').querySelectorAll('.rule-sub')[0]||{}).scrollTop;r.sub=n<0?[]:(r.sub||[]).includes(c)?r.sub.filter(x=>x!==c):[...(r.sub||[]),c];ruleDraw();const e=$('#tax-rules .rule-sub');if(e&&top)e.scrollTop=top;}
function ruleAdd(j,not){taxR.push({j,not,f:taxR.some(r=>r.f==='cat')?'text':'cat',v:taxR.some(r=>r.f==='cat')?'':'Food'});ruleDraw();}
function ruleDraw(){const el=$('#tax-rules');if(!el)return;el.innerHTML=(taxR.map(ruleRow).join('')||'<p class="text-dim">No rules, so every expense is taxed.</p>')+`<div class="flex gap8 flex-wrap mt8"><button type="button" class="btn btn-outline btn-sm" onclick="ruleAdd('and')">+ AND</button><button type="button" class="btn btn-outline btn-sm" onclick="ruleAdd('or')">+ OR</button><button type="button" class="btn btn-outline btn-sm" onclick="ruleAdd('and',true)">+ AND NOT</button></div>`;taxTry();}
const ruleBad=R=>R.find(r=>!String(r.v==null?'':r.v).trim());
// Runs the draft over the last 30 days, before anything is signed
function taxTry(){
  const el=$('#tax-try');if(!el)return;const rate=+($('#ed-rate')||{}).value||0,skip=($('#ed-skip')||{}).checked,d={rules:taxR,skip},a=dayAt(today(),-29);
  if(ruleBad(taxR)){el.innerHTML='<p>Fill in every rule to see what this tax would take.</p>';return;}
  const oth=taxLaws(lgWorld()).filter(l=>l.id!==taxId),L=DB.expenses.filter(e=>e.date>=a&&e.date<=today()&&taxHits(d,e)).map(e=>{const mine=taxOf(e.amount,rate),his=Math.max(0,...oth.filter(l=>taxHits(l,e)).map(l=>taxOf(e.amount,l.rate)));return{e,mine,his,pays:oneTax()&&his>=mine?0:mine};}),n=L.length,both=L.filter(x=>x.his).length;
  el.innerHTML=`<p class="try-s">${rate}% when ${E(rulesText(taxR)).replace(/^any expense$/,'you spend on anything')}.</p><b class="money">${fmt(total(L,x=>x.pays))}</b><span>from ${n} expense${n===1?'':'s'} in the last 30 days</span>${both?`<p>${both} of them also match${both===1?'es':''} another tax. ${oneTax()?'Only the higher tax is taken.':'Both taxes are taken.'}</p>`:''}${L.sort((x,y)=>y.mine-x.mine).slice(0,4).map(x=>`<div class="try-r"><span>${E(plain(x.e.desc||x.e.cat))}, ${fmt(x.e.amount)}</span><em class="money">${x.pays?fmt(x.pays):'other tax'}</em></div>`).join('')}`;
}
function lawTax(id){
  const w=lgWorld(),l=w.laws.find(x=>x.id===id);taxId=id||'';taxR=(l?JSON.parse(JSON.stringify(lawRules(l))):[{f:'over',v:500}]).map(r=>r.f==='cat'&&!QL_CATS.includes(r.v)?{...r,v:'Other',sub:[r.v]}:r);
  openEditor({title:id?'Edit tax':'New tax',ok:id?'Save':'Sign it',value:l||{rate:10,skip:true},fields:[{k:'text',label:'Name of the tax',req:1,ph:'Food Delivery Tax'},{k:'rate',label:'Tax (%)',type:'number',req:1},{type:'html',html:'<div id="tax-rules"></div>'},{k:'skip',label:'Skip EMIs and automatic bills',type:'check',hint:'You cannot avoid those, so taxing them only hurts'},{type:'html',html:'<div class="tax-try" id="tax-try" aria-live="polite"></div>'}],
    del:id?()=>{w.laws=w.laws.filter(x=>x.id!==id);saveDB();renderLifeGram();toast('Tax ended. Money already in the purse stays.','info');}:null,
    onSave:o=>{
      if(!(o.rate>0&&o.rate<=100)){toast('Tax must be between 1 and 100%','bad');return false;}
      if(ruleBad(taxR)){toast('One rule is empty. Fill it in or remove it.','bad');return false;}
      o.rules=taxR.map((r,i)=>({j:i&&r.j==='or'?'or':'and',not:!!r.not,f:r.f,v:r.f==='over'||r.f==='under'?+r.v||0:qlClean(r.v),...(r.f==='cat'&&r.v==='Other'&&(r.sub||[]).length?{sub:r.sub}:{})}));
      if(l){Object.assign(l,o);delete l.on;delete l.limit;}
      else{const n={id:uid(),kind:'tax',by:'user',status:'passed',at:today(),from:today(),until:FOREVER,...o};w.laws.unshift(n);lgAdd([lgSay('user','law','I signed a new tax. '+lawText(n)+'. It lasts forever.',{open:1,comments:[lgComment({author:lgFrom('defends'),text:'Discipline era. Respect.'}),lgComment({author:lgFrom('criticises'),text:'Good. Now let us see what the purse is used for.'})].filter(Boolean)})]);}
      saveDB();lgSetTab('laws');const n=taxNote();if(n)toast('Saved'+n,'good');
    }});
  $('#modal .ed').addEventListener('input',e=>{if(/^ed-(rate|skip)$/.test(e.target.id))taxTry();});ruleDraw();
}
function taxOne(on){lgWorld().oneTax=on;saveDB();renderLifeGram();toast(on?'One expense now pays only its highest tax':'An expense can now pay more than one tax','info');}
function lawPause(id){const l=lgWorld().laws.find(x=>x.id===id);l.off=!l.off;if(!l.off)l.from=today();saveDB();renderLifeGram();toast(l.off?'Tax paused':'Tax is back on from today','info');}
function lawNew(forever){
  const t=today();
  openEditor({title:forever?'A forever rule':'A short challenge',ok:'Send to the House',fields:[{k:'text',label:'The law',req:1,full:1,ph:forever?'No screens in bed':'No food delivery on weekdays'},...(forever?[]:[{k:'by',label:'Set the time by',type:'select',opts:[['days','Days'],['hours','Hours'],['dates','From and to dates']],def:'days'},{k:'n',label:'How many days',type:'number',def:7},{k:'from',label:'From',type:'date',def:t},{k:'to',label:'To',type:'date',def:dayAt(t,7)}])],onSave:o=>{
    let start=Date.now(),end=0;
    if(!forever){
      if(o.by==='dates'){if(!o.from||!o.to||o.to<o.from||o.to<today()){toast('Pick an end date that is after the start and not in the past','bad');return false;}start=+new Date(o.from+'T00:00');end=+new Date(dayAt(o.to,1)+'T00:00');}
      else{if(!(o.n>0)||o.n>(o.by==='hours'?8760:3650)){toast('Enter how many '+o.by,'bad');return false;}end=start+o.n*(o.by==='hours'?36e5:864e5);}
    }
    const w=lgWorld(),l={id:uid(),text:qlClean(o.text),by:'user',status:'voting',at:today(),until:forever?FOREVER:ymdLocal(new Date(end-1)),kind:forever?'forever':'law'};if(forever)l.held=today();else{l.start=start;l.end=end;}w.laws.unshift(l);saveDB();lgSetTab('laws');lawVote(l.id);
  }});
  if(forever)return;const by=$('#ed-by'),show=()=>{const d=by.value==='dates';['from','to'].forEach(k=>$('#ed-'+k).closest('.form-row').hidden=!d);const n=$('#ed-n').closest('.form-row');n.hidden=d;n.querySelector('label').textContent='How many '+by.value;};by.onchange=show;show();
}
async function lawVote(id){
  const w0=lgWorld(),l0=w0.laws.find(x=>x.id===id),d=await lgCall({mode:'law',law:l0.text+(l0.kind==='forever'?' (forever, no end date)':l0.end?' ('+lawLeft(l0)+')':'')}),l=lgWorld().laws.find(x=>x.id===id);if(!l)return;const yes=[],no=[];
  lgActive().forEach(m=>{const x=(d.votes||[]).find(q=>lgMember(q.author)===m),st=(lgParty(m.party)||{}).stance;(x?x.vote==='yes':Math.random()<(st==='defends'?.8:st==='criticises'?.55:.6))?yes.push(m.id):no.push(m.id);});
  l.yes=yes.length+3;l.no=no.length;l.status=l.yes>l.no?'passed':'rejected';const ok=l.status==='passed';
  lgAdd([lgSay('user','law','I move a law: '+l.text+'. Result: '+l.yes+' for, '+l.no+' against. '+(ok?'Passed.':'Rejected.'),{open:1,comments:(d.votes||[]).filter(x=>x.reason).slice(0,8).map(x=>lgComment({author:x.author,text:(x.vote==='yes'?'Yes. ':'No. ')+x.reason})).filter(Boolean)})]);
  saveDB();renderLifeGram();toast(ok?(l.kind==='forever'?'The law passed. Day one starts now.':'The law passed. '+lawLeft(l)):'The House rejected it',ok?'good':'bad');
}
function lawBroke(id){const l=lgWorld().laws.find(x=>x.id===id),n=daysBetween(l.held||l.at,today());l.best=Math.max(l.best||0,n);l.held=today();l.breaks=(l.breaks||0)+1;lgAdd([lgSay(lgFrom('criticises'),'controversial','He broke the law "'+l.text+'" after '+n+' day'+(n===1?'':'s')+'. See you in court.')]);openCase(l);saveDB();lgSetTab('court');toast('Honest. Now face the court.','info');}
function lawEnd(id){const w=lgWorld(),l=w.laws.find(x=>x.id===id),i=w.laws.indexOf(l);w.laws.splice(i,1);saveDB();renderLifeGram();undoBar('Law removed',()=>{lgWorld().laws.splice(i,0,l);saveDB();renderLifeGram();});}
function lgJudge(id,kept){
  const w=lgWorld(),l=w.laws.find(x=>x.id===id);l.judged=true;l.kept=kept;if(kept)w.kept++;const st=kept?'defends':'criticises',p=w.parties.find(x=>x.stance===st);if(p)lgPop(p.id,4);
  const g=w.gov&&w.gov.manifesto.find(m=>m.law===id);if(g)g.st=kept?'done':'todo';
  lgAdd([lgSay(lgFrom(st),kept?'milestone':'controversial',kept?'He kept the law: '+l.text+'. Massive W.':'The law "'+l.text+'" was broken. By the man who asked for it. See you in court, bro.')]);if(!kept)openCase(l);saveDB();if(kept)renderLifeGram();else lgSetTab('court');toast(kept?'Kept. 40 XP to you.':'You have a court date.',kept?'good':'info');
}

// What the AI is told about the state of the nation
function nationBrief(){
  const w=lgWorld(),e=w.election,g=w.gov;
  return{taxLaws:taxLaws(w).map(lawText),purse:{collected:purseIn(),spent:purseOut(),left:purseLeft()},government:g?{since:g.since,manifesto:g.manifesto.map(m=>({promise:plain(m.text),status:MAN_ST[m.st]}))}:e?'none, the chair is empty until the result':'none yet',
    projects:w.projects.slice(-8).map(p=>({title:plain(p.title),cost:p.cost,status:p.status==='done'?'done':'planned'})),election:e?{phase:elPhase(e),opens:whenText(e.start),closes:whenText(e.end),candidates:e.cand.map(c=>c.id)}:null,...houseBrief(),...mtBrief(),
    saidInLifeGramLately:lgVisible().filter(p=>p.date>=dayAt(today(),-7)&&p.kind!=='funfact').slice(0,14).map(p=>({day:p.date,by:p.author==='user'?'Charan':nameOf(p.author),text:plain(p.text).slice(0,160)}))};
}
function nationEvents(add){
  const by={},c=dayAt(today(),-3);lgWorld().purse.in.forEach(x=>{if(x.d>=c)by[x.d]=(by[x.d]||0)+x.amt;});
  Object.entries(by).forEach(([d,n])=>add('tax:'+d,fmt(n)+' tax went to the purse on '+qlDay(d).toLowerCase(),'gossip','neutral'));
}

// ── Drawing it ─────────────────────────────────────────────────
// The potli: a drawstring purse that fills with coins as the next project gets closer
function potli(level){
  const rows=[[186,5],[170,6],[154,6],[138,6],[122,5],[106,4],[92,3]],all=[];rows.forEach(([y,n],r)=>{for(let i=0;i<n;i++)all.push([100+(i-(n-1)/2)*24+(r%2?5:-3),y]);});
  const n=level<=0?0:Math.max(2,Math.round(Math.min(1,level)*all.length));
  return`<svg class="potli" viewBox="0 0 200 214" role="img" aria-label="Purse, ${Math.round(Math.min(1,Math.max(0,level))*100)} percent of the next goal"><defs><clipPath id="potli-c"><path d="M72 66C40 92 16 130 22 164c5 32 38 42 78 42s73-10 78-42c6-34-18-72-50-98z"/></clipPath></defs>
    <path class="po-b" d="M72 66C40 92 16 130 22 164c5 32 38 42 78 42s73-10 78-42c6-34-18-72-50-98z"/><g clip-path="url(#potli-c)">${all.slice(0,n).map((c,i)=>`<g class="coin" style="--i:${i}"><circle cx="${c[0]}" cy="${c[1]}" r="14"/><circle class="in" cx="${c[0]}" cy="${c[1]}" r="9.5"/></g>`).join('')}</g>
    <path class="po-s" d="M72 66C40 92 16 130 22 164c5 32 38 42 78 42s73-10 78-42c6-34-18-72-50-98"/><path class="po-n" d="M66 62c-8-16-16-28-12-40 10 6 16 2 22-8 6 10 16 10 24-2 8 12 18 12 24 2 6 10 12 14 22 8 4 12-4 24-12 40z"/><path class="po-t" d="M62 64q38 12 76 0M100 70c-10 14-22 16-30 30M100 70c8 14 18 18 34 26"/></svg>`;
}
function renderElection(){
  const w=lgWorld(),e=w.election,el=$('#lg-election');
  let h;
  if(e){
    const ph=elPhase(e),v=lgTally(e),mx=Math.max(1,...Object.values(v)),now=Date.now(),q=e.start-QUIET_DAYS*DAY_MS;
    const st=[...(lgPM()||e.left?[['President steps down',q]]:[]),['Voting opens',e.start],['Voting closes, result out',e.end]],nx=st.find(s=>s[1]>now)||st[st.length-1];
    h=`<div class="card mb14"><div class="el-top"><div><h2>${ph==='campaign'?'The campaign is on':'Polls are open'}</h2><p class="text-dim">${ph==='campaign'?'Nobody can vote yet. Read the manifestos.':'Pick one. Your vote counts as three.'}</p></div><div class="el-count"><b>${leftText(nx[1]-now)}</b><span>until ${nx[0].charAt(0).toLowerCase()+nx[0].slice(1)}</span></div></div>
      <ol class="el-line">${st.map(s=>`<li class="${s[1]<=now?'past':s===nx?'next':''}"><b>${s[0]}</b><span>${s[1]<=now&&s===st[0]&&e.left?'Done, the chair is empty':whenText(s[1])}</span></li>`).join('')}</ol>
      <div class="cands">${e.cand.filter(c=>lgMember(c.id)).map(c=>{const m=lgMember(c.id),p=lgParty(m.party);return`<div class="cand ${e.my===c.id?'on':''}" style="--c:${p.color}">${lgFace(m.id,'lg')}<h3>${E(m.name)}</h3><span>${E(p.name)}</span>${c.promise?`<p>“${E(c.promise)}”</p><ul>${(c.points||[]).map(x=>`<li>${E(x)}</li>`).join('')}${c.project?`<li>Use tax money for: ${E(c.project.title)}, ${fmt(c.project.cost)}</li>`:''}</ul>`:'<p>Writing the manifesto…</p>'}<div class="prog-wrap"><div class="prog-fill" style="width:${v[c.id]/mx*100}%;background:${p.color}"></div></div><small>${ph==='campaign'?'Opinion poll':'Exit poll'}: ${v[c.id]}</small>${ph==='campaign'?'':`<button class="btn ${e.my===c.id?'btn-amber':'btn-outline'} btn-sm" onclick="lgVote('${c.id}')">${e.my===c.id?'Your vote':'Vote'}</button>`}</div>`;}).join('')}</div>
      <div class="flex gap8 flex-wrap mt16"><button class="btn btn-outline btn-sm" onclick="lgReschedule()">Change dates</button>${ph==='voting'?'<button class="btn btn-outline btn-sm" onclick="lgElectionTick(true)">Close voting now</button>':''}<button class="btn btn-outline btn-sm" onclick="lgCancelElection()">Call it off</button></div></div>`;
  }else h=`<div class="card mb14 center"><div class="sec-head" style="justify-content:center">No election planned</div><p class="text-dim">Pick the day voting opens and the day it closes. The winner becomes president and their manifesto becomes the to-do list.</p><button class="btn btn-amber mt16" onclick="lgCallElection()">Schedule an election</button></div>`;
  el.innerHTML=h+`<div class="card"><div class="sec-head">Past elections</div>${w.past.length?w.past.map(p=>`<div class="bill-row"><i class="dot" style="background:${p.color}"></i><div style="flex:1"><b>${E(p.win)}</b>, ${E(p.party)}<div class="text-dim text-sm">${p.votes.map(v=>E(v[0])+' '+v[1]).join(', ')}</div></div><span class="text-dim text-sm">${qlDay(ymdLocal(new Date(p.at)))}</span></div>`).join(''):'<p class="text-dim">History starts with your first election.</p>'}</div>`;
}
function renderLaws(){
  const w=lgWorld(),P=w.purse,fe=w.laws.filter(l=>l.until===FOREVER&&l.status!=='rejected'),sh=w.laws.filter(l=>!fe.includes(l)).slice(0,30),by=l=>l.by!=='user'&&lgMember(l.by)?', promised by '+E(lgMember(l.by).name):'';
  const forever=l=>{
    if(l.kind==='tax'){const got=total(P.in.filter(x=>x.law===l.id),x=>x.amt);return`<div class="card law ${l.off?'':'on'}"><div><h3>${E(l.text)}</h3><p>${l.rate}% when ${E(rulesText(lawRules(l))).replace(/^any expense$/,'you spend on anything')}${l.skip?'. EMIs and bills are skipped.':'.'}</p><p class="text-dim">${l.off?'Paused':got?`<span class="money">${fmt(got)}</span> collected so far`:'Nothing collected yet'}</p></div><div class="flex gap8"><button class="btn btn-outline btn-sm" onclick="lawTax('${l.id}')">Edit</button><button class="btn btn-outline btn-sm" onclick="lawPause('${l.id}')">${l.off?'Turn on':'Pause'}</button></div></div>`;}
    const n=daysBetween(l.held||l.at,today());return`<div class="card law on"><div><h3>${E(l.text)}</h3><p class="text-dim">${l.status==='voting'?'The House is voting…':'Held for '+n+' day'+(n===1?'':'s')+(l.breaks?', broken '+l.breaks+' time'+(l.breaks>1?'s':'')+', best '+Math.max(l.best||0,n):'')}</p></div><div class="flex gap8"><button class="btn btn-outline btn-sm" onclick="lawBroke('${l.id}')">I broke it</button><button class="btn btn-outline btn-sm" aria-label="Remove law" onclick="lawEnd('${l.id}')">${ico('x')}</button></div></div>`;};
  const short=l=>{const on=l.status==='passed'&&!lawOver(l),j=l.status==='passed'&&!l.judged&&(l.start||0)<=Date.now();return`<div class="card law ${on?'on':''}"><div><h3>${E(l.text)}</h3><p class="text-dim">${l.status==='voting'?'The House is voting…':l.status==='rejected'?'Rejected, '+l.no+' against '+l.yes:l.judged?(l.kept?'Kept':'Broken'):(on?lawLeft(l):'Time is up')}${by(l)}</p></div><div class="flex gap8">${j?`<button class="btn btn-amber btn-sm" onclick="lgJudge('${l.id}',true)">I kept it</button><button class="btn btn-outline btn-sm" onclick="lgJudge('${l.id}',false)">I broke it</button>`:''}<button class="btn btn-outline btn-sm" aria-label="Remove law" onclick="lawEnd('${l.id}')">${ico('x')}</button></div></div>`;};
  $('#lg-laws').innerHTML=`<div class="flex justify-between items-center mb14 flex-wrap gap8"><p class="text-dim">${w.kept} challenge${w.kept===1?'':'s'} kept so far.</p><button class="btn btn-amber" onclick="lgPropose()">Make a law</button></div><div class="sec-head">Forever laws</div><label class="ed-check mb14"><input type="checkbox" ${oneTax()?'checked':''} onchange="taxOne(this.checked)"/><span>One expense, one tax<small>If two taxes match the same expense, only the higher one is taken</small></span></label>${fe.map(forever).join('')||'<p class="text-dim mb14">None yet.</p>'}<div class="sec-head mt16">Challenges</div>${sh.map(short).join('')||'<p class="text-dim">No challenge running. Try “No food delivery on weekdays”.</p>'}`;
}
function renderGov(){
  const w=lgWorld(),pm=lgPM(),g=w.gov,p=pm&&lgParty(pm.party),e=w.election,left=purseLeft(),got=purseIn(),quiet=isQuiet(),open=w.projects.filter(x=>x.status!=='done').sort((a,b)=>a.cost-b.cost),done=w.projects.filter(x=>x.status==='done').sort((a,b)=>b.doneAt.localeCompare(a.doneAt)),goal=open[0],owe=got-w.purse.moved,tp=total(w.parties,x=>w.pop[x.id])||1;
  const exp=new Map(DB.expenses.map(x=>[x.id,x])),led=[...w.purse.in.map(x=>({d:x.d,a:x.amt,t:x.fine?plain(x.what):plain((exp.get(x.exp)||{}).desc||'Old expense')+', '+fmt(x.base)})),...w.purse.out.map(x=>({d:x.d,a:-x.amt,t:plain(x.what)}))].sort((a,b)=>b.d.localeCompare(a.d)).slice(0,8);
  const md=g?g.manifesto.filter(m=>m.st==='done').length:0,days=g?daysBetween(g.since,today())+1:0;
  const chair=pm?`<section class="card gov-chair" style="--c:${p?p.color:'var(--amber)'}">${lgFace(pm.id,'lg')}<div><h2>President ${E(pm.name)}</h2><p>${E(p?p.name:'')}, day ${days} in office</p></div><div class="gov-nums"><div><b>${Math.round(w.pop[pm.party]/tp*100)}%</b><span>support</span></div><div><b class="money">${fmt(purseIn(g?g.since:today()))}</b><span>tax collected</span></div><div><b>${md} of ${g?g.manifesto.length:0}</b><span>promises done</span></div></div></section>`
    :`<section class="card gov-chair empty-chair"><span class="face lg" style="--c:var(--text3)">?</span><div><h2>The chair is empty</h2><p>${e?(quiet&&e.left?'The president stepped down. ':'')+'Nobody rules until the result, '+whenText(e.end)+'. Projects are on pause.':'No president yet. The purse still collects tax.'}</p></div><button class="btn btn-amber" onclick="${e?"lgSetTab('election')":'lgCallElection()'}">${e?'See the election':'Schedule an election'}</button></section>`;
  const purse=`<section class="card purse"><div class="purse-pic">${potli(goal?left/goal.cost:left>0?.5:0)}</div><div><div class="sec-head">Tax purse</div><b class="purse-n money">${fmt(Math.max(0,left))}</b><p class="text-dim"><span class="money">${fmt(got)}</span> collected, <span class="money">${fmt(purseOut())}</span> used</p>${goal?`<p>${left>=goal.cost?'Enough for '+E(plain(goal.title))+'. Go for it.':fmt(goal.cost-left)+' more for '+E(plain(goal.title))}</p>`:'<p>Add a project so this money has a job.</p>'}
    ${owe>0?`<div class="purse-owe"><p>The app cannot touch your bank. Move <b class="money">${fmt(owe)}</b> to a separate account or wallet, then tap.</p><button class="btn btn-amber btn-sm" onclick="purseMoved()">I moved it</button></div>`:got?'<p class="text-dim text-sm">All tax money is set aside.</p>':''}</div>
    <div class="purse-led">${led.length?led.map(x=>`<div class="bill-row"><span style="flex:1">${E(x.t)}<small class="text-dim"> ${qlDay(x.d)}</small></span><b class="money" style="color:${x.a>0?'var(--green)':'var(--red)'}">${x.a>0?'+':'−'}${fmt(Math.abs(x.a))}</b></div>`).join(''):'<p class="text-dim">The first tax shows up here when you log an expense over the limit.</p>'}</div></section>`;
  const proj=`<section class="card" id="gov-proj"><div class="flex justify-between items-center flex-wrap gap8 mb14"><div class="sec-head" style="margin:0">What the purse pays for</div><div class="flex gap8"><button class="btn btn-outline btn-sm" ${cabBusy?'disabled':''} onclick="cabinetAsk()">${ico('sparkles')} ${cabBusy?'Thinking…':'Ask the cabinet'}</button><button class="btn btn-amber btn-sm" onclick="projEdit()">Add</button></div></div>
    ${cabinet.length?`<div class="cab">${cabinet.map((x,i)=>`<button onclick="cabinetPick(${i})">${x.by?lgFace(x.by,'sm'):''}<span><b>${E(x.title)}, ${fmt(x.cost)}</b><small>${E(x.why)}</small></span>${ico('plus')}</button>`).join('')}</div>`:''}
    ${open.map(x=>{const r=Math.max(0,Math.min(1,left/x.cost));return`<div class="proj"><div class="flex justify-between gap8 items-center"><div><b>${E(plain(x.title))}</b><small class="text-dim">${E(plain(x.why||''))}</small></div><div class="flex gap8"><button class="btn btn-outline btn-sm" aria-label="Edit ${E(plain(x.title))}" onclick="projEdit('${x.id}')">${ico('pencil-line')}</button><button class="btn ${r>=1&&!quiet?'btn-amber':'btn-outline'} btn-sm" ${r<1||quiet?'disabled':''} onclick="projPay('${x.id}')">Pay</button></div></div><div class="prog-wrap"><div class="prog-fill" style="width:${r*100}%"></div></div><small class="text-dim money">${fmt(Math.min(Math.max(0,left),x.cost))} of ${fmt(x.cost)}</small></div>`;}).join('')||(cabinet.length?'':'<p class="text-dim">Nothing planned. Ask the cabinet for ideas from your own data.</p>')}</section>`;
  const man=pm&&g?`<section class="card"><div class="flex justify-between items-center gap8 mb14"><div class="sec-head" style="margin:0">Manifesto</div><button class="btn btn-outline btn-sm" onclick="manEdit(-1)">Add</button></div><p class="text-dim text-sm mb14">Tap the status when it moves.</p>${g.manifesto.map((m,i)=>`<div class="man ${m.st}"><button class="man-st" onclick="manNext(${i})">${m.st==='done'?ico('check'):''}${MAN_ST[m.st]}</button><span>${E(plain(m.text))}</span><button class="icon-b" aria-label="Edit promise" onclick="manEdit(${i})">${ico('pencil-line')}</button></div>`).join('')||'<p class="text-dim">No promises written down.</p>'}</section>`:'';
  const built=`<section class="card"><div class="sec-head">Delivered</div>${done.length?done.slice(0,12).map(x=>`<div class="bill-row"><i class="tick">${ico('check')}</i><span style="flex:1"><b>${E(plain(x.title))}</b><small class="text-dim"> ${qlDay(x.doneAt)}</small></span><b class="money">${fmt(x.paid)}</b><button class="link" onclick="projUndo('${x.id}')">Undo</button></div>`).join(''):'<p class="text-dim">Nothing yet. The first project paid from the purse lands here.</p>'}</section>`;
  const past=`<section class="card"><div class="sec-head">Past governments</div>${w.terms.length?w.terms.map(t=>{const[vt,vc]=verdict(t);return`<div class="term" style="--c:${t.color}"><div class="flex justify-between gap8"><b>${E(t.name)}</b><em style="color:${vc}">${vt}</em></div><small class="text-dim">${E(t.party)}, ${qlDay(t.from)} to ${qlDay(t.to)}</small><p><span class="money">${fmt(t.tax)}</span> collected, <span class="money">${fmt(t.spent)}</span> used, ${t.built} project${t.built===1?'':'s'}, ${t.done} of ${t.of} promises</p></div>`;}).join(''):'<p class="text-dim">Report cards show up when a president steps down.</p>'}</section>`;
  $('#lg-gov').innerHTML=hrBanner()+protestBanner()+chair+`<div class="gov-grid">${purse}${proj}${budgetCard()}${man}${built}${past}</div>`;
}
