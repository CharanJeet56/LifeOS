// ═══════════════════════════════════════════════════════════════
// MEETING — the weekly cabinet meeting
//
// The app leaves a file with the real week on the server. At the meeting time the server writes the debate,
// so it is finished before you open the app. Every line that leans on a post or a number shows the real one.
// The president's promises are measured by the app, never by the AI, and come back at the next meeting.
// ═══════════════════════════════════════════════════════════════
const MT_URL=SUPA_URL+'/functions/v1/house-meeting',MT_KEEP=10;
let mtBusy='',mtShow='',mtSent=0;
const mtList=()=>lgWorld().meetings||(lgWorld().meetings=[]);
const mtLast=()=>mtList().slice().sort((a,b)=>b.at-a.at)[0];
const mtAtDay=d=>{const[h,m]=String(ctl('meet.time')).split(':');const x=new Date(d+'T12:00');x.setHours(+h||0,+m||0,0,0);return+x;};
function mtSlot(next){ // the last meeting time that has passed, or the next one
  const wd=ctl('meet.day'),back=(new Date().getDay()-wd+7)%7;let d=dayAt(today(),-back),t=mtAtDay(d);
  if(t>Date.now())t=mtAtDay(d=dayAt(d,-7));return next?{d:dayAt(d,7),t:mtAtDay(dayAt(d,7))}:{d,t};
}
const mtDue=()=>{const s=mtSlot();return ctl('meet.on')&&!mtList().some(m=>m.slot&&Math.abs(s.t-m.slot)<4*DAY_MS)&&lgWorld().mtSkip!==s.t?s:null;};

// ── Who sits where ─────────────────────────────────────────────
function mtSeats(){
  const w=lgWorld(),all=lgActive(),pm=lgPM(),lead=pm?pm.party:(w.parties.slice().sort((a,b)=>w.pop[b.id]-w.pop[a.id]).find(p=>all.some(m=>m.party===p.id))||{}).id,st=m=>(lgParty(m.party)||{}).stance,o={gov:[],opp:[],mid:[]};
  const against=protestTeam().id,put=m=>{const k=m.party===lead?'gov':m.party===against||st(m)==='criticises'?'opp':'mid';o[k].push(m.id);};
  const rank=m=>(pm&&m.id===pm.id?100:0)+(m.role==='Leader'?50:0)+(m.desk?10:0)+luck(m.id+(w.gov||{}).since);
  const pick=w.seats?all.filter(m=>w.seats.includes(m.id)||(pm&&m.id===pm.id)):null;
  if(pick)pick.sort((a,b)=>rank(b)-rank(a)).forEach(put);
  else{all.slice().sort((a,b)=>rank(b)-rank(a)).forEach(put);o.gov=o.gov.slice(0,5);o.opp=o.opp.slice(0,5);o.mid=o.mid.slice(0,3);}
  return o;
}
const mtSpeaker=()=>{const s=mtSeats();return(lgActive().find(m=>m.role==='Judge')||lgActive().find(m=>s.mid.includes(m.id))||lgActive()[0]||{}).id;};

// ── The file: the real week, in short facts with numbers ───────
const mtIn=(a,f,t,k='date')=>a.filter(x=>x[k]&&x[k]>=f&&x[k]<=t);
const mtSpendOf=(f,t)=>mtIn(DB.expenses,f,t).filter(e=>!e.fund);
function mtMeasure(p,f,t){ // one promise against the real days
  const ex=mtSpendOf(f,t),day=e=>e.cat!=='EMI';
  const v={spend:()=>total(ex.filter(day)),cat:()=>total(ex.filter(e=>(e.cat||'Other')===p.cat)),waste:()=>total(ex.filter(e=>e.tag==='Waste')),study:()=>total(mtIn(DB.studyLog,f,t),s=>s.hrs),done:()=>DB.tasks.filter(x=>x.done&&x.doneDate>=f&&x.doneDate<=t).length,late:()=>DB.tasks.filter(x=>!x.done&&x.due&&x.due<today()).length,long:()=>Object.entries(DB.corpAttendance).filter(([d,a])=>d>=f&&d<=t&&attMins(a)>=hrCfg().lim).length,
    gaps:()=>{let n=0;for(let d=f;d<=t&&d<today();d=dayAt(d,1))if(!ex.some(e=>e.date===d))n++;return n;}}[p.m]();
  const n=Math.round(v*10)/10,least=p.m==='study'||p.m==='done';return{n,ok:least?n>=p.n:n<=p.n,least};
}
const mtVal=(m,n)=>['spend','cat','waste'].includes(m)?fmt(n):m==='study'?n+' hour'+(n===1?'':'s'):String(n);
const MT_SAY={spend:n=>'Spending stays under '+fmt(n)+' this week, without EMI',cat:(n,c)=>plain(catName(c))+' stays under '+fmt(n)+' this week',waste:n=>n?'Waste stays under '+fmt(n)+' this week':'Not one rupee of waste this week',study:n=>'At least '+n+' study hours this week',done:n=>'At least '+n+' tasks finished this week',late:n=>n?'No more than '+n+' late task'+(n>1?'s':''):'Nothing is late by the next meeting',long:n=>n?'No more than '+n+' long office day'+(n>1?'s':''):'No long office day this week',gaps:n=>n?'No more than '+n+' day'+(n>1?'s':'')+' without a log':'Every day of spending is logged'};
function mtFile(day,live){ // live: up to this minute, for an urgent meeting
  const w=lgWorld(),to=live?today():dayAt(day,-1),from=dayAt(to,-6),pf=dayAt(from,-7),pt=dayAt(from,-1),F=[],dn=d=>new Date(d+'T12:00').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'short'}),add=(t,hard)=>{if(t)F.push({id:'F'+(F.length+1),t:plain(t),...(hard?{hard}:{})});};
  const all=mtSpendOf(from,to),ex=all.filter(e=>e.cat!=='EMI'),old=mtSpendOf(pf,pt).filter(e=>e.cat!=='EMI'),S=total(ex),O=total(old),lim=getDailyBudget()||0,by={},ob={};ex.forEach(e=>by[e.cat||'Other']=(by[e.cat||'Other']||0)+e.amount);old.forEach(e=>ob[e.cat||'Other']=(ob[e.cat||'Other']||0)+e.amount);
  const R=n=>fmt(Math.round(n*100)/100),last=mtList().filter(m=>(m.promises||[]).length&&m.day<day).sort((a,b)=>b.at-a.at)[0];
  if(last)last.promises.forEach(p=>{const r=p.got!=null?{n:p.got,ok:p.ok}:mtMeasure(p,last.day,to);add('Promise made at the last meeting on '+dn(last.day)+': “'+p.t+'”. '+(daysBetween(last.day,day)>=4?'Result: ':'So far: ')+mtVal(p.m,r.n)+', '+(r.ok?'kept':daysBetween(last.day,day)>=4||!r.least?'broken':'not reached yet'));});
  add('Spent '+R(S)+' from '+dn(from)+' to '+dn(to)+', without EMI. The week before it was '+R(O));
  const days={};ex.forEach(e=>days[e.date]=(days[e.date]||0)+e.amount);const over=Object.entries(days).filter(([,v])=>lim&&v>lim).sort((a,b)=>b[1]-a[1]);
  if(lim)add('The daily limit is '+fmt(lim)+'. It was broken on '+over.length+' of 7 days'+(over[0]?', worst on '+dn(over[0][0])+' with '+R(over[0][1]):''));
  Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,6).forEach(([c,v])=>add(plain(catName(c))+': '+R(v)+' this week, '+R(ob[c]||0)+' the week before'));
  ex.filter(e=>e.cat!=='Health').sort((a,b)=>b.amount-a.amount).slice(0,4).forEach(e=>add('On '+dn(e.date)+' he spent '+R(e.amount)+' on '+(e.desc||e.cat)+', marked as '+(e.tag||'Need')));
  const ws=total(ex.filter(e=>e.tag==='Waste'));add(ws?R(ws)+' was marked as waste this week':'Nothing was marked as waste this week');
  const inc=total(mtIn(DB.income,from,to));if(inc)add('Money that came in this week: '+R(inc));
  all.filter(e=>e.cat==='EMI').slice(0,5).forEach(e=>add('EMI paid on '+dn(e.date)+': '+R(e.amount)+' for '+(e.desc||'a loan')));
  const owe=DB.debts.filter(d=>d.total>d.paid);if(owe.length)add(owe.length+' loan'+(owe.length>1?'s are':' is')+' still open, '+R(total(owe,d=>d.total-d.paid))+' left in total');
  const b=budFor(today().slice(0,7)),st=safeToSpend();if(st.budget)add('Monthly budget '+fmt(st.budget)+', '+R(st.spent)+' used so far'+(b?', budget is '+b.st:''));
  const ti=w.purse.in.filter(x=>x.d>=from&&x.d<=to),tu=w.purse.out.filter(x=>x.d>=from&&x.d<=to),id=idleInfo();
  add('Tax purse: '+R(total(ti,x=>x.amt))+' collected this week, '+R(total(tu,x=>x.amt))+' used this week, '+R(Math.max(0,purseLeft()))+' left now'+(id?', unused for '+id.days+' days':''));
  tu.slice(0,4).forEach(x=>add('The purse paid '+R(x.amt)+' for '+x.what+' on '+dn(x.d)));
  const pr=w.projects.filter(p=>p.status!=='done').slice(0,4);add(pr.length?'Projects waiting for purse money: '+pr.map(p=>p.title+' ('+fmt(p.cost)+')').join(', '):'No project is planned for the purse');
  const at=Object.entries(DB.corpAttendance).filter(([d,a])=>d>=from&&d<=to&&attMins(a)>0).sort();add(at.length?'Office and work hours: '+at.map(([d,a])=>dn(d).split(',')[0]+' '+hm(attMins(a))).join(', ')+'. A long day is '+hm(hrCfg().lim):'No office hours this week');
  const sh=total(mtIn(DB.studyLog,from,to),s=>s.hrs);add('Studied '+(Math.round(sh*10)/10)+' of '+STUDY_GOAL+' hours this week');
  const dt=DB.tasks.filter(x=>x.done&&x.doneDate>=from&&x.doneDate<=to),lt=DB.tasks.filter(x=>!x.done&&x.due&&x.due<(live?today():day)).sort((a,b)=>a.due.localeCompare(b.due));
  add(dt.length+' task'+(dt.length===1?'':'s')+' finished this week'+(dt.length?': '+dt.slice(0,5).map(x=>x.title).join(', '):''));add(lt.length?lt.length+(lt.length>1?' tasks are late, the oldest is “':' task is late, “')+lt[0].title+'” from '+dn(lt[0].due):'No task is late');
  if(DB.habits.length){const k=total(DB.habits,h=>(h.log||[]).filter(d=>d>=from&&d<=to).length);add('Habits were ticked '+k+' times this week, across '+DB.habits.length+' habit'+(DB.habits.length>1?'s':''));}
  DB.goals.filter(g=>g.saved<g.target).slice(0,3).forEach(g=>add('Goal “'+g.name+'”: '+fmt(g.saved||0)+' of '+fmt(g.target)+(g.date?', wanted by '+dn(g.date):'')));
  if(w.gov)w.gov.manifesto.forEach(m=>add('Manifesto promise: “'+m.text+'”, '+MAN_ST[m.st].toLowerCase()));
  w.laws.filter(l=>lawLive(l)&&!l.off).slice(0,6).forEach(l=>add('Law in force: '+lawText(l)+(l.breaks?', broken '+l.breaks+' times':'')));
  w.cases.filter(c=>c.at>=from).slice(0,4).forEach(c=>add('Court case on '+dn(c.at)+': “'+c.text+'”, '+(c.verdict?'verdict '+c.verdict+(c.fine?', fine '+fmt(c.fine):''):'still open')));
  if(w.protest&&id)add('People are protesting since '+dn(w.protest.at)+' about unused tax money');
  const tp=total(w.parties,x=>w.pop[x.id])||1;add('Support today: '+w.parties.map(p=>p.name+' '+Math.round(w.pop[p.id]/tp*100)+'%').join(', '));
  const sp=DB.splits.filter(s=>!s.received);if(sp.length)add('Friends still owe him '+R(total(sp)));
  (w.raise||[]).forEach(r=>add('His own rule asked the House to discuss: '+r.t));
  // What was said in LifeGram, his own announcements first. The people in the meeting can quote these.
  const since=dayAt(from,-14),now=Date.now(),pm=lgPM(),seat=mtSeats(),ok=t=>t&&!REAL.test(t)&&!MEM_HARD.test(t);
  const ps=lgVisible().filter(p=>p.ts<=now&&(p.date||'')>=since&&(live||p.date<day)&&p.kind!=='funfact'&&!p.mt),mine=ps.filter(p=>p.author==='user'&&!/^@/.test(p.text)&&ok(p.text)),seen=new Set(mine.map(p=>p.id));
  DB.posts.filter(p=>p.date>=since&&(live||p.date<day)&&!seen.has(p.id)&&!p.private&&ok(p.text)).slice(0,6).forEach(p=>mine.push({id:p.id,author:'user',text:p.text,date:p.date,ts:p.ts||0}));
  const rule=ps.filter(p=>pm&&p.author===pm.id),rest=ps.filter(p=>p.author!=='user'&&!(pm&&p.author===pm.id)).sort((a,b)=>(b.comments||[]).length-(a.comments||[]).length);
  const P=[...new Map([...mine.slice(0,10),...rule.slice(0,8),...rest.slice(0,10)].map(p=>[p.text.slice(0,60),p])).values()].sort((a,b)=>a.ts-b.ts).map((p,i)=>({id:'P'+(i+1),by:p.author==='user'?'Charan':nameOf(p.author),side:p.author==='user'?'':seat.gov.includes(p.author)?'government':seat.opp.includes(p.author)?'opposition':'neutral',day:dn(p.date),text:plain(p.text).slice(0,280)}));
  return{from,to,week:dn(from)+' to '+dn(to),president:pm?pm.name:'none, the chair is empty and the biggest party answers',speaker:nameOf(mtSpeaker()),seats:{government:seat.gov,opposition:seat.opp,neutral:seat.mid},facts:F.map(({hard,...f})=>f),posts:P,lines:ctl('meet.len'),severe:mtSevere({S,O,lim,over:over.length,ws,lt,sh,from,to,last,id,w,R})};
}
// Is something so wrong that only he can answer?
function mtSevere(x){
  const o=[],add=(n,topic,why,a)=>o.push({n,topic,why,a}),wk=[1,2,3,4].map(i=>total(mtSpendOf(dayAt(x.from,-7*i),dayAt(x.to,-7*i)).filter(e=>e.cat!=='EMI'))).filter(Boolean),us=median(wk);
  if(x.S>1500&&us&&x.S>us*1.6)add(x.S>us*2.5?4:3,'Spending','He spent '+x.R(x.S)+' this week. His usual week is '+x.R(us),['I bought things I needed, it will not repeat','I lost control, I will cut down this week','It was a special week']);
  else if(x.lim&&x.over>=4)add(2,'Daily limit','He broke his own daily limit on '+x.over+' of 7 days',['The limit is too low for real life','I stopped checking it, I will look every morning','It was a special week']);
  if(x.ws>=500&&x.S&&x.ws>=x.S*.2)add(2,'Waste',x.R(x.ws)+' of '+x.R(x.S)+' was marked as waste',['I was bored and bought things','I will wait one day before buying','It was worth it']);
  const bad=x.last&&daysBetween(x.last.day,x.to)>=3?x.last.promises.filter(p=>!(p.got!=null?p.ok:mtMeasure(p,x.last.day,x.to).ok)).length:0;if(bad>=2)add(3,'Broken promises',bad+' of 3 promises from the last meeting were broken',['I did not take them seriously','They were too hard, make them smaller','Work took all my time']);
  if(x.lt.length>=5)add(x.lt.length>=10?3:2,'Late tasks',x.lt.length+' tasks are late, the oldest is “'+x.lt[0].title+'”',['I will finish three of them today','Some are not needed any more','Office work took all my time']);
  const run=hrCfg().on?hrRuns(hrCfg().lim).now.length:0;if(run>=HR_RUN)add(3,'Office hours',run+' long office days in a row',['Nobody else could do the work','I lost track of time','I will leave on time this week']);
  if(x.w.protest)add(2,'Tax purse','People are protesting because '+x.R(Math.max(0,purseLeft()))+' of tax money is unused',['I will choose a project today','I am saving for something bigger','I forgot about it']);
  if(!x.sh&&DB.studyLog.length)add(1,'Study','Not one study hour this week',['I was too tired after office','I will start again tomorrow','I was busy with job applications']);
  const t=o.sort((a,b)=>b.n-a.n)[0];return t&&t.n>=ctl('meet.call')?{topic:t.topic,why:plain(t.why),answers:t.a}:null;
}

// ── Checking what the AI wrote ─────────────────────────────────
const mtNums=s=>(String(s).match(/\d[\d,]*(?:\.\d+)?/g)||[]).map(x=>String(parseFloat(x.replace(/,/g,''))));
const mtMoney=s=>(String(s).match(/(?:₹|\brs\.?\s?|\binr\s?)\s?\d[\d,]*(?:\.\d+)?k?/gi)||[]).map(x=>/k$/i.test(x)?'?':String(parseFloat(x.replace(/[^\d.]/g,'').replace(/^\./,''))));
function mtLines(l,file,extra=''){
  const ev=new Map([...file.facts.map(f=>[f.id,{t:f.t}]),...file.posts.map(p=>[p.id,{t:p.text,by:p.by,d:p.day}])]),known=new Set(mtNums(JSON.stringify(file.facts)+JSON.stringify(file.posts)+JSON.stringify(file.severe||'')+extra)),round=new Set([...known].map(n=>String(Math.round(+n)))),o=[];
  (l||[]).forEach(x=>{const m=lgMember(x.who);if(!m||!x.text)return;const t=plain(lgClean(x.text)).replace(/\s*\(?\b[PF]\d{1,2}\b\)?/g,'').trim().slice(0,420);if(t.length<2||mtMoney(t).some(n=>!known.has(n)&&!round.has(n)))return; // a rupee amount that is not in the file is invented, so the line goes
    const to=x.to==='user'?'user':(lgMember(x.to)||{}).id||'',e=ev.get(String(x.ref||'').trim());o.push({w:m.id,...(to&&to!==m.id?{to}:{}),p:qlClean(x.topic).slice(0,30)||'House',t,...(e?{e}:{})});});
  return o;
}
function mtPromises(l,file,day){
  const f=file.from,t=file.to,now=(m,cat)=>mtMeasure({m,cat,n:0},f,t).n,o=[],cats=[...new Set(mtSpendOf(f,t).map(e=>e.cat||'Other'))].filter(c=>c!=='EMI'),r10=n=>Math.max(50,Math.round(n/10)*10);
  const add=(m,n,cat)=>{if(o.length>=3||o.some(x=>x.m===m)||!MT_SAY[m])return;if(m==='cat'){cat=cats.find(c=>c.toLowerCase()===String(cat||'').toLowerCase());if(!cat)return;}else cat=undefined;
    const v=now(m,cat);n=Math.abs(+n||0);if(['spend','cat'].includes(m))n=r10(Math.min(Math.max(n,v*.5),Math.max(v,100)));else if(m==='waste')n=Math.round(Math.min(n,v*.8)/10)*10;else if(m==='study')n=Math.max(1,Math.min(Math.round(n),Math.max(4,Math.round(v*1.5+2)),60));else if(m==='done')n=Math.max(1,Math.min(Math.round(n),Math.max(3,v+4)));else n=Math.min(Math.round(n),m==='gaps'?6:m==='long'?4:Math.max(0,v));
    o.push({id:uid(),m,n,...(cat?{cat}:{}),t:MT_SAY[m](n,cat)});};
  (l||[]).forEach(x=>add(x.metric,x.target,x.cat));
  const top=cats.map(c=>[c,now('cat',c)]).sort((a,b)=>b[1]-a[1])[0];if(top)add('cat',top[1]*.85,top[0]);add('study',now('study')+2);add('late',Math.max(0,now('late')-2));add('gaps',0);return o;
}
const MT_KIND={task:['New task','list-checks'],limit:['New daily limit','target'],law:['Law for 7 days','shield'],project:['Buy from the purse','wallet']};
function mtDecisions(l){
  const seen=new Set();return(l||[]).map(x=>{const m=lgMember(x.by),t=plain(lgClean(x.title||'')).slice(0,90).trim(),a=Math.round(+x.amount||0);if(!m||!MT_KIND[x.kind])return null;
    if(x.kind==='limit'?!(a>=50&&a<=20000&&a!==DB.settings.dailyBudget):!t)return null;if(x.kind==='project'&&!(a>=50&&a<=20000))return null;const k=x.kind+t.toLowerCase();if(seen.has(k))return null;seen.add(k);
    return{id:uid(),by:m.id,k:x.kind,t:x.kind==='limit'?'Set the daily limit to '+fmt(a):t,...(a?{a}:{}),why:plain(lgClean(x.why||'')).slice(0,140),st:'open'};}).filter(Boolean).slice(0,3);
}

// ── Holding it ─────────────────────────────────────────────────
function mtRoster(){const s=mtSeats(),l=new Set([...s.gov,...s.opp,...s.mid,mtSpeaker()]);return lgActive().filter(m=>l.has(m.id)).map(m=>({id:m.id,name:m.name,party:m.party,role:m.role,persona:m.persona,wants:m.wants,saysOften:m.quote,rival:(relOf(m).rival||{}).name,desk:(d=>d?d.name+': '+d.text+(d.ok?' (fine)':' (needs him)'):undefined)(deskOf(m))}));}
const mtWorld=()=>{const w=lgWorld();return{name:w.name,heat:w.heat,parties:w.parties.map(x=>({id:x.id,name:x.name,motto:x.motto,stance:x.stance}))};};
const mtBody=file=>({world:mtWorld(),roster:mtRoster(),file});
async function mtCall(p){
  for(let i=0;;i++){let d;try{const r=await fetch(MT_URL,{method:'POST',headers:await fnHeaders(),body:JSON.stringify(p)});d=await r.json();}catch(e){d={error:e.message};}if(!d.error||i>=1||!_isTransient(d.error))return d;await _sleep(15000);}
}
function mtSettle(day,until){ // the last promises are judged once, when the next meeting begins
  mtList().filter(m=>daysBetween(m.day,day)>=4).forEach(m=>(m.promises||[]).forEach(p=>{if(p.got!=null)return;const r=mtMeasure(p,m.day,until);p.got=r.n;p.ok=r.ok;const g=m.party;if(g&&lgWorld().pop[g]!=null)lgPop(g,r.ok?ctl('meet.hit')/2:-ctl('meet.hit'));}));
}
function mtPut(id,slot,day,file,d,how){
  const L=mtList();if(L.some(m=>m.id===id))return null;const lines=mtLines(d.lines,file);if(lines.length<6)return null;
  const pm=lgPM(),sm=d.summon||{},c=file.severe&&{who:(lgMember(sm.who)||lgMember(mtSeats().opp[0])||lgActive()[0]).id,q:mtLines([{who:(lgMember(sm.who)||lgActive()[0]).id,text:sm.question||''}],file).map(x=>x.t)[0]||file.severe.why+'. What do you say, Charan?',topic:file.severe.topic,a:file.severe.answers,st:'wait'};
  mtSettle(day,file.to);
  const m={id,...(slot?{slot}:{}),at:Date.now(),day,week:file.week,title:plain(lgClean(d.title||'')).slice(0,60)||'The weekly meeting',headline:plain(lgClean(d.headline||'')).slice(0,240),pm:pm?pm.id:'',party:pm?pm.party:'',lines,promises:mtPromises(d.promises,file,day),decisions:mtDecisions(d.decisions),...(c?{call:c}:{}),how};
  lgWorld().meetings=[m,...L].sort((a,b)=>b.at-a.at).slice(0,MT_KEEP).map((x,i)=>i<5?x:{...x,lines:x.lines.slice(0,0),more:[],old:1});lgWorld().raise=[];
  const head=mtMoney(m.headline).length&&!mtLines([{who:lgActive()[0].id,text:m.headline}],file).length?'':m.headline;
  lgAdd([lgSay(lgReporter(),'news','Cabinet meeting: '+(head||m.title)+(c?' The House is waiting for Charan to answer.':''),{mt:id,comments:[pm&&m.promises[0]?lgComment({author:pm.id,text:'I promised three things today. First: '+m.promises[0].t+'. Check me next time.'}):null,lgComment({author:mtSeats().opp[0]||lgFrom('criticises'),text:'We wrote every word down. See you next week.'})].filter(Boolean)})]);
  return m;
}
function mtDone(m,quiet){
  saveDB();mtShow=m.id;if($('#page-lifegram.active'))renderLifeGram();if($('#page-dashboard.active'))renderDashboard();
  if(quiet)return;toast(m.call&&m.call.st==='wait'?'The cabinet met. They have a question for you.':'The cabinet met. Read what they said.','good');const b=document.createElement('button');b.textContent='Open';b.onclick=()=>mtOpen(m.id);$('#toast').appendChild(b);
}
function mtOpen(id){mtShow=id||'';navigate('lifegram');lgSetTab('meet');}
async function mtHold(urgent){
  if(mtBusy||!lgActive().length)return;const s=urgent?null:mtDue(),day=urgent?today():s&&s.d;if(!day)return;const id=urgent?'mt-x'+Date.now():'mt-'+day;mtBusy='hold';renderMeet();
  try{
    let file,d=null,how='ai';
    if(!urgent&&supa){const{data:r}=await supa.from('house_meeting').select('*').eq('id',id).maybeSingle();
      if(r&&r.result&&r.result.lines){file=r.body.file;d=r.result;how='night';}
      else if(r&&r.began_at&&!r.err&&Date.now()-new Date(r.began_at)<24e4){mtBusy='';setTimeout(mtTick,45000);renderMeet();return;}} // the server is writing it right now
    if(!d){file=mtFile(day,urgent);d=await mtCall({mode:'meeting',...mtBody(file)});if(d.error){console.warn('Meeting:',d.error);d=mtLocal(file);how='local';}}
    let m=mtPut(id,s&&s.t,day,file,d,how);if(!m&&!mtList().some(x=>x.id===id)){file=mtFile(day,urgent);m=mtPut(id,s&&s.t,day,file,mtLocal(file),'local');}
    if(!urgent&&supa&&how!=='night')supa.from('house_meeting').upsert({id,due:new Date(s.t).toISOString(),body:{},result:{local:true}}).then(()=>{},()=>{});
    mtBusy='';if(m)mtDone(m);else renderMeet();
  }catch(e){console.warn('Meeting:',e);mtBusy='';renderMeet();}
}
async function mtAgain(id){ // the simple version is replaced by a full debate
  const m=mtList().find(x=>x.id===id);if(!m||mtBusy)return;mtBusy='hold';renderMeet();const file=mtFile(m.day,!m.slot),d=await mtCall({mode:'meeting',...mtBody(file)});mtBusy='';
  const lines=d.error?[]:mtLines(d.lines,file);if(lines.length<6){toast('The House is too busy now. Try again later.','bad');renderMeet();return;}
  m.lines=lines;m.how='ai';m.title=plain(lgClean(d.title||m.title)).slice(0,60);if(!m.decisions.some(x=>x.st!=='open'))m.decisions=mtDecisions(d.decisions);if(m.call&&m.call.st==='wait'&&d.summon&&d.summon.question)m.call.q=(mtLines([{who:m.call.who,text:d.summon.question}],file)[0]||{t:m.call.q}).t;saveDB();renderMeet();
}
// Leaves the file for the server, so the meeting is written even when the app is closed
async function mtSend(force){
  if(!supa||!ctl('meet.on')||!lgActive().length)return;const n=mtSlot(true),near=n.t-Date.now()<36e5*14;if(!force&&Date.now()-mtSent<(near?12e5:72e5))return;mtSent=Date.now();
  try{const id='mt-'+n.d;await supa.from('house_meeting').delete().neq('id',id).is('result',null).gt('due',new Date().toISOString());await supa.from('house_meeting').delete().lt('due',new Date(Date.now()-21*DAY_MS).toISOString());
    const{error}=await supa.from('house_meeting').upsert({id,due:new Date(n.t).toISOString(),body:mtBody(mtFile(n.d)),made_at:new Date().toISOString(),result:null,tries:0,err:null,began_at:null});if(error)throw error;}catch(e){console.warn('Meeting file:',e.message||e);}
}
let mtMoveT=0;function mtMoved(){clearTimeout(mtMoveT);mtMoveT=setTimeout(()=>{mtSend(true);renderMeet();},1500);}
function mtTick(){
  if(!booted||!cloudLoaded||document.hidden||mtBusy||!ctl('meet.on')||!lgWorld().v3)return;
  const old=mtList().find(m=>m.call&&m.call.st==='wait'&&daysBetween(m.day,today())>=6);if(old){old.call.st='silent';old.more=mtSilent(old);saveDB();}
  if(mtDue())mtHold();else mtSend();
}

// ── A plain version for days when the AI is out of free calls ──
function mtLocal(file){
  const s=mtSeats(),g=s.gov.length?s.gov:[lgActive()[0].id],o=s.opp.length?s.opp:[lgActive()[lgActive().length-1].id],n=s.mid.length?s.mid:o,sp=mtSpeaker(),L=[],say=(who,topic,text,ref='',to='')=>L.push({who,topic,text,ref,to}),f=r=>file.facts.find(x=>r.test(x.t)),has=(r,topic,attack,answer,push)=>{const x=f(r);if(!x)return;say(o[L.length%o.length],topic,attack,x.id,g[0]);say(g[L.length%g.length],topic,answer,'',o[0]);if(push)say(o[(L.length+1)%o.length],topic,push);};
  say(sp,'Opening','Order, order. Phones down. The week was '+file.week+'. Let us see the truth.');
  file.facts.filter(x=>/^Promise made/.test(x.t)).forEach(x=>{const k=/kept$/.test(x.t);say(k?g[0]:o[0],'Last promises',k?'We said it and we did it. Write that down.':'You promised this in front of everyone. It did not happen.',x.id);if(!k)say(g[0],'Last promises','It failed. I own it. We try again with a better plan.');});
  const mine=file.posts.filter(p=>p.side!=='opposition').slice(-2);mine.forEach(p=>{say(o[0],'What you posted','On '+p.day+' this was posted for everyone to see. What happened after that?',p.id,g[0]);say(g[0],'What you posted','Yes, it was posted, and we stand by it. Judge us by the numbers we show today.','',o[0]);});
  has(/^Spent /,'Spending','Look at the whole week. Who was watching the wallet?','The number is real and we do not hide it. We will bring it down.','Bring it down how? Words are free, biryani is not.');
  has(/^The daily limit/,'Spending','The daily limit is your own rule. Look how often it was broken.','A limit only works if he looks at it in the morning. That is our job now.');
  has(/^Tax purse/,'Tax purse','People pay this tax. Show us where it goes.','Every rupee is written down. Nothing is missing.','Nothing missing is not the same as something done.');
  has(/^Office and work/,'Office hours','Read these hours out loud. Does he live in the office?','We are watching the clock with him. He should leave on time.');
  has(/^Studied/,'Study','And the study goal? He wants a better job, remember.','Fair point. Study gets the first free hour of the day, not the last one.');
  has(/tasks? (is|are) late|No task is late/,'Tasks','Now the task list. This one speaks for itself.','We will clear the oldest ones first.');
  say(n[0],'Gossip','I only came for the samosas, but this was better than television.');
  if(!file.severe)say(sp,'Closing','Three promises are on the table. We check them at the next meeting. House closed.');
  const top=Object.entries(mtSpendOf(file.from,file.to).filter(e=>e.cat!=='EMI').reduce((a,e)=>(a[e.cat||'Other']=(a[e.cat||'Other']||0)+e.amount,a),{})).sort((a,b)=>b[1]-a[1])[0],lim=budgetFair();
  return{title:'The weekly meeting',headline:'The House looked at the whole week, line by line.',lines:L,promises:[],decisions:[{by:o[0],kind:'task',title:'Look at last week’s spending for ten minutes',why:'You cannot fix a number you never saw.'},...(lim?[{by:g[0],kind:'limit',amount:lim,title:'limit',why:'It fits what is left of this month’s budget.'}]:[]),{by:n[0],kind:'law',title:top?'No extra spending on '+plain(catName(top[0])).toLowerCase():'Log every expense the same day',why:'One easy rule for seven days.'}],summon:{who:o[0],question:file.severe?file.severe.why+'. What happened, and what will you change?':''}};
}
const budgetFair=()=>{const s=safeToSpend(),n=s.left>0?Math.floor(s.remain/s.left/10)*10:0;return n>=50&&n<(DB.settings.dailyBudget||1e9)?n:0;};
function mtSilent(m){const s=mtSeats(),o=m.call.who,g=m.pm||s.gov[0]||o,x=(w,t)=>({w,p:m.call.topic,t});return[x(o,'He did not answer. The whole House heard the silence.'),x(g,'Give him time. But yes, he should have spoken.'),x(mtSpeaker(),'It is written down as no answer. We ask again next week. House closed.')];}
function mtLocalHear(m,t){const s=mtSeats(),o=m.call.who,g=m.pm||s.gov[0]||o,x=(w,t,to)=>({w,p:m.call.topic,t,...(to?{to}:{})});
  if(REAL.test(t))return{mood:'satisfied',lines:[x(o,'I take my question back. Please rest first.','user'),x(g,'The House stands with you today. Nothing here is more important than you.','user'),x(mtSpeaker(),'The meeting ends here. Take care of yourself, and talk to someone close to you.')]};
  const plan=/\bwill\b|cut|stop|start|plan|tomorrow|today|limit/i.test(t),own=/mistake|sorry|my fault|lost control|forgot|did not|didn.t/i.test(t);
  return{mood:plan||own?'satisfied':'watching',lines:[x(o,own?'At least you said it honestly. I can work with that.':plan?'Good. That is a plan, not an excuse. We will check it.':'That is an answer, but where is the plan?','user'),x(s.opp[1]||o,'I am writing this down with the date. No take backs.'),x(g,plan?'The government will help him keep this.':'We will turn this into something he can really do.','user'),x(mtSpeaker(),'The answer is accepted for now. We look at the numbers next week. House closed.')]};}
function mtPick(id,i){const m=mtList().find(x=>x.id===id),t=$('#mt-say');if(!m||!t)return;t.value=m.call.a[i];t.focus({preventScroll:true});}
async function mtAnswer(id){
  const t=($('#mt-say')||{value:''}).value.trim();let m=mtList().find(x=>x.id===id);if(!m||!m.call||m.call.st!=='wait'||mtBusy)return;if(!t){toast('Say something to the House first','bad');$('#mt-say').focus();return;}
  m.call.me=t.slice(0,600);m.call.st='busy';mtBusy='hear';saveDB();renderMeet();let r=null,file=mtFile(m.day,true);
  if(!REAL.test(t)){const d=await mtCall({mode:'hearing',...mtBody(file),question:m.call.q,answer:t,last:m.lines.slice(-12).map(l=>({who:nameOf(l.w),text:l.t}))});if(!d.error){const l=mtLines(d.lines,file,t+m.call.q);if(l.length>=3)r={mood:['satisfied','watching','angry'].includes(d.mood)?d.mood:'watching',lines:l,head:d.headline};}}
  mtBusy='';m=mtList().find(x=>x.id===id);if(!m)return;r=r||mtLocalHear(m,t);m.more=r.lines;m.call.st='done';m.call.mood=r.mood;if(m.party)lgPop(m.party,{satisfied:3,watching:0,angry:-3}[r.mood]);
  saveDB();renderMeet();const e=$('#mt-me');if(e)e.scrollIntoView({behavior:'smooth',block:'start'});
}
function mtQuiet(id){const m=mtList().find(x=>x.id===id);if(!m||m.call.st!=='wait')return;m.call.st='silent';m.more=mtSilent(m);if(m.party)lgPop(m.party,-2);saveDB();renderMeet();undoBar('You stayed silent',()=>{m.call.st='wait';delete m.more;if(m.party)lgPop(m.party,2);saveDB();renderMeet();});}
function mtDecide(id,did,yes){
  const m=mtList().find(x=>x.id===id),d=m&&m.decisions.find(x=>x.id===did),w=lgWorld();if(!d||d.st!=='open')return;let undo=null,msg='Rejected. The House heard you.';
  if(yes){
    if(d.k==='task'){const t={id:uid(),title:d.t,cat:'personal',priority:'medium',due:dayAt(today(),2),date:today(),done:false,notes:'From the cabinet meeting'};DB.tasks.push(t);undo=()=>{DB.tasks=DB.tasks.filter(x=>x.id!==t.id);};msg='Added to your tasks, due '+qlDay(t.due);}
    if(d.k==='limit'){const old=DB.settings.dailyBudget||0;DB.settings.dailyBudget=d.a;undo=()=>{DB.settings.dailyBudget=old;};msg='Your daily limit is now '+fmt(d.a);}
    if(d.k==='law'){const now=Date.now(),l={id:uid(),text:d.t,by:d.by,status:'passed',at:today(),start:now,end:now+7*DAY_MS,until:dayAt(today(),7),kind:'law',yes:lgActive().length,no:0};w.laws.unshift(l);undo=()=>{const W=lgWorld();W.laws=W.laws.filter(x=>x.id!==l.id);};msg='It is a law for 7 days';}
    if(d.k==='project'){const p={id:uid(),title:d.t,cost:d.a,why:d.why,by:d.by,status:'open',at:today()};w.projects.push(p);undo=()=>{const W=lgWorld();W.projects=W.projects.filter(x=>x.id!==p.id);};msg='Added to what the purse pays for';}
  }
  d.st=yes?'yes':'no';saveDB();renderMeet();undoBar(msg,()=>{if(undo)undo();const x=(mtList().find(x=>x.id===id)||{decisions:[]}).decisions.find(x=>x.id===did);if(x)x.st='open';saveDB();renderMeet();});
}
function mtDrop(id){const w=lgWorld(),m=mtList().find(x=>x.id===id);w.meetings=mtList().filter(x=>x.id!==id);if(m.slot)w.mtSkip=m.slot;mtShow='';saveDB();renderMeet();undoBar('Meeting removed',()=>{lgWorld().meetings.push(m);mtShow=id;saveDB();renderMeet();});}

// What the rest of LifeGram and Mommo know about it
function mtBrief(){const m=mtLast();return m?{lastCabinetMeeting:{day:m.day,title:m.title,promises:(m.promises||[]).map(p=>{const r=p.got!=null?{n:p.got,ok:p.ok}:mtMeasure(p,m.day,today());return{promise:p.t,soFar:mtVal(p.m,r.n),state:p.got!=null?(r.ok?'kept':'broken'):r.ok?'on track':r.least?'not reached yet':'already broken'};}),...(m.call&&m.call.me?{askedCharan:m.call.q,heAnswered:m.call.me}:{})}}:{};}

// ── Drawing it ─────────────────────────────────────────────────
const mtWhen=m=>qlDay(m.day)+(m.slot?', '+clock12(m.slot):', urgent meeting');
function mtHall(m){ // two benches facing each other, the speaker in the middle
  const s=mtSeats(),said=new Set(m?m.lines.map(l=>l.w):[]),f=(id,i)=>`<button class="hall-f" style="--i:${i}" title="${E(nameOf(id))}" aria-label="${E(nameOf(id))}" onclick="memberOpen('${E(id)}')">${lgFace(id)}</button>`,sp=mtSpeaker(),b=(l,c,t)=>`<div class="hall-b ${c}"><div>${l.filter(x=>x!==sp).map(f).join('')}</div><small>${t}</small></div>`;
  return`<div class="hall">${b(s.gov,'g','Government')}<div class="hall-m">${sp?f(sp,0):''}<svg viewBox="0 0 120 46" aria-hidden="true"><path d="M14 14h92l8 8H6z"/><path d="M20 22h80v20H20z"/><circle cx="60" cy="32" r="6"/></svg><small>Speaker</small></div>${b(s.opp,'o','Opposition')}</div>${s.mid.filter(x=>x!==sp).length?`<div class="hall-mid">${s.mid.filter(x=>x!==sp).map(f).join('')}<small>Watching both sides</small></div>`:''}`;
}
function mtLineHTML(l,i,all,side){
  const top=!i||all[i-1].p!==l.p?`<h3 class="mt-t" id="mt-t${i}">${E(l.p)}</h3>`:'',same=i&&all[i-1].w===l.w&&!top,to=l.to==='user'?'You':l.to?nameOf(l.to):'',p=lgParty((lgMember(l.w)||{}).party)||{};
  return`${top}<div class="mt-l ${side(l.w)} ${same?'same':''}" style="--c:${p.color||'var(--amber)'}">${same?'<span class="face" style="visibility:hidden"></span>':lgFace(l.w)}<div>${same?'':`<b>${E(nameOf(l.w))}</b>${to?`<small>to ${E(to)}</small>`:''}`}<p>${E(l.t)}</p>${l.e?`<blockquote class="${l.e.by?'post':'fact'}">${l.e.by?`<small>${E(l.e.by)} posted on ${E(l.e.d)}</small>`:'<small>From the records</small>'}${E(l.e.t)}</blockquote>`:''}</div></div>`;
}
function renderMeet(){
  const el=$('#lg-meet');if(!el||!$('#page-lifegram.active')||lgTab!=='meet')return;const typed=($('#mt-say')||{}).value||'',L=mtList().slice().sort((a,b)=>b.at-a.at),m=L.find(x=>x.id===mtShow)||L[0],n=mtSlot(true),pm=lgPM(),s=mtSeats(),side=id=>id===mtSpeaker()?'m':s.gov.includes(id)?'g':s.opp.includes(id)?'o':'m';
  if(m&&!m.seen){m.seen=1;saveDB();}
  const next=ctl('meet.on')?'Next meeting: '+qlDay(n.d)+', '+clock12(n.t):'Weekly meetings are off',bar=`<div class="mt-bar"><span class="text-dim">${next}</span><span class="dl-h"><button class="link" onclick="sysTab='rules';ctlFind='';navigate('sysctl')">Change the day</button><button class="link" onclick="seatsOpen()">Who sits here</button></span></div>`;
  const busy=mtBusy==='hold'?'<div class="card mt-wait"><p class="in-session">The House is sitting now…</p><p class="text-dim">They are reading your week. This takes about a minute. You can leave this page.</p></div>':'';
  if(!m){el.innerHTML=`<section class="card mt-head">${mtHall()}<h2>The first meeting has not happened yet</h2><p class="text-dim">Every week the opposition asks the president about what was posted and promised, with your real numbers as proof.</p>${mtBusy?'':'<button class="btn btn-amber mt16" onclick="mtHold(true)">Hold one now</button>'}${bar}</section>${busy}`;return;}
  const c=m.call,wait=c&&['wait','busy'].includes(c.st),all=m.lines,tops=[...new Set(all.map(l=>l.p))];
  const head=`<section class="card mt-head">${mtHall(m)}<h2>${E(m.title)}</h2><p class="text-dim">${mtWhen(m)}. They talked about ${E(m.week)}.</p>
    ${L.length>1?`<div class="ql-chips scroll mt8">${L.map(x=>`<button class="ql-chip ${x===m?'on':''}" onclick="mtShow='${x.id}';renderMeet()">${qlDay(x.day)}${x.call&&x.call.st==='wait'?' ?':''}</button>`).join('')}</div>`:''}${bar}</section>`;
  const talk=m.old?'<p class="text-dim">The full debate of this old meeting was cleared to save space. Promises and decisions are kept.</p>':`${tops.length>2?`<div class="ql-chips scroll mt-jump">${tops.map(t=>`<button class="ql-chip" onclick="$('#mt-t${all.findIndex(l=>l.p===t)}').scrollIntoView({behavior:'smooth',block:'start'})">${E(t)}</button>`).join('')}</div>`:''}${all.map((l,i)=>mtLineHTML(l,i,all,side)).join('')}`;
  const ask=c?`<div class="mt-call ${c.st}" id="mt-me"><small>The House calls Charan</small><div class="mt-q">${lgFace(c.who,'lg')}<div><b>${E(nameOf(c.who))}</b><p>${E(c.q)}</p></div></div>
    ${c.st==='wait'?`<label for="mt-say">Your answer</label><textarea id="mt-say" rows="3" maxlength="600" placeholder="Tell them what happened and what you will do"></textarea><div class="ql-chips mt8">${c.a.map((a,i)=>`<button class="ql-chip" onclick="mtPick('${m.id}',${i})">${E(a)}</button>`).join('')}</div><div class="flex gap8 flex-wrap mt16"><button class="btn btn-amber" onclick="mtAnswer('${m.id}')">Answer the House</button><button class="btn btn-outline" onclick="mtQuiet('${m.id}')">Stay silent</button></div>`:c.me?`<div class="mt-l you"><div><b>You</b><p>${E(c.me)}</p></div>${lgFace('user')}</div>`:'<p class="text-dim">You did not answer.</p>'}
    ${c.st==='busy'?'<p class="in-session">They are talking about your answer…</p>':''}</div>${(m.more||[]).map((l,i)=>mtLineHTML({...l,p:c.topic},i+1,[{p:c.topic},...(m.more||[]).map(x=>({...x,p:c.topic}))],side)).join('')}${c.mood?`<p class="mt-mood ${c.mood}">${{satisfied:'The House accepted your answer',watching:'The House will watch this one',angry:'The House is angry'}[c.mood]}</p>`:''}`:'';
  const nx=L.filter(x=>x.at>m.at&&x.day>m.day).sort((a,b)=>a.at-b.at)[0],pr=!wait&&m.promises.length?`<section class="card"><div class="sec-head">${m.pm?'What '+E(nameOf(m.pm))+' promised':'What the House promised'}</div>${m.promises.map(p=>{const r=p.got!=null?{n:p.got,ok:p.ok,least:['study','done'].includes(p.m)}:mtMeasure(p,m.day,nx?dayAt(nx.day,-1):today()),end=p.got!=null,st=end?(r.ok?['Kept','ok']:['Broken','bad']):r.ok?[r.least?'Done':'On track','ok']:r.least?['Not yet','']:['Broken','bad'],pc=p.n?Math.min(100,r.n/p.n*100):r.n?100:0;return`<div class="mt-p ${st[1]}"><div class="flex justify-between gap8"><b>${E(p.t)}</b><em>${st[0]}</em></div><div class="prog-wrap"><div class="prog-fill" style="width:${pc}%"></div></div><small class="text-dim">${mtVal(p.m,r.n)} ${end?'in the end':'so far'}${p.m==='late'?'':' of '+mtVal(p.m,p.n)}</small></div>`;}).join('')}<p class="text-dim text-sm">The app measures these. ${m.promises[0].got!=null?'They were judged at the next meeting.':'They are judged at the next meeting.'}</p></section>`:'';
  const dc=!wait&&m.decisions.length?`<section class="card"><div class="sec-head">They need your yes or no</div>${m.decisions.map(d=>`<div class="mt-d ${d.st}">${lgFace(d.by)}<div><small>${ico(MT_KIND[d.k][1])} ${MT_KIND[d.k][0]}${d.k==='project'?', '+fmt(d.a):''}</small><b>${E(d.t)}</b><p>${E(d.why)}</p>${d.st==='open'?`<div class="flex gap8 mt8"><button class="btn btn-amber btn-sm" onclick="mtDecide('${m.id}','${d.id}',true)">Approve</button><button class="btn btn-outline btn-sm" onclick="mtDecide('${m.id}','${d.id}',false)">Reject</button></div>`:`<em>${d.st==='yes'?'You approved it':'You rejected it'}</em>`}</div></div>`).join('')}</section>`:'';
  el.innerHTML=head+busy+(m.how==='local'&&!mtBusy?`<div class="insight mb14">The AI had no free calls left, so this is the simple version. <button class="link" onclick="mtAgain('${m.id}')">Hold the full debate</button></div>`:'')+`<section class="mt-talk">${talk}${ask}</section>${pr||dc?`<div class="mt-end">${pr}${dc}</div>`:''}<div class="mt-foot"><button class="btn btn-outline btn-sm" ${mtBusy?'disabled':''} onclick="mtHold(true)">Call an urgent meeting</button><button class="btn btn-outline btn-sm" onclick="mtDrop('${m.id}')">${ico('trash')} Remove this meeting</button></div>`;
  const t=$('#mt-say');if(t&&typed)t.value=typed;
}
setInterval(mtTick,60000);setTimeout(mtTick,9000);
