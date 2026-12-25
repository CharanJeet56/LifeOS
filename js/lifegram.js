// ═══════════════════════════════════════════════════════════════
// LIFEGRAM — a small world that lives off your data
// Parties, members, elections, laws, gossip, facts. Everyone here is fictional.
// ═══════════════════════════════════════════════════════════════
const LG_FN_URL=SUPA_URL+'/functions/v1/ask-lifegram';
const LG_PARTIES=[
  {id:'supporter',name:'Loyal Crown Party',short:'LCP',color:'#4fd6a0',motto:'He is trying. Respect it.',stance:'defends'},
  {id:'opposition',name:'Reality Check Front',short:'RCF',color:'#ff7d8c',motto:'Show us the receipts.',stance:'criticises'},
  {id:'third',name:'Chai Party',short:'CP',color:'#86a8ff',motto:'First chai, then opinions.',stance:'gossips'}];
const LG_MEMBERS=[
  ['GG','supporter','Leader','Aggressive, speaks in facts, commands the room'],['Marco','supporter','Enforcer','Calm but relentless, never leaves an argument'],['Krishna','supporter','Strategist','Clever, wins with sharp logic'],['Anaya','supporter','Analyst','Warm, backs praise with numbers and trends'],['Veer','supporter','Hype','Short explosive cheers'],['Tara','supporter','Fair voice','Celebrates real wins, admits real slips'],
  ['Ragar','opposition','Leader','Ruthless, speaks in facts'],['Dorian','opposition','Cynic','Deadpan sarcasm'],['Mira','opposition','Budget hawk','Attacks every wasted rupee'],['Kael','opposition','Provocateur','Loud, loves bait and drama'],['Nyra','opposition','Prosecutor','Builds a case from past slips'],['Ravi','opposition','Fair critic','Concedes wins, never lets bad slide'],
  ['Pinky','third','Leader','Queen of gossip, knows everything before it happens'],['Bunty','third','Fact machine','Drops odd true facts at the wrong moment'],['Chotu','third','Chai seller','Philosopher of small things, very funny'],['Leela','third','Reporter','Breathless breaking news, always exclusive']];
const LG_EVERY=[[0,'Off'],[1,'Every hour'],[3,'Every 3 hours'],[6,'Every 6 hours'],[12,'Twice a day'],[24,'Once a day']];
const LG_KIND={controversial:'Row',milestone:'Milestone',gossip:'Gossip',fact:'About you',funfact:'Fun fact',election:'Election',law:'Law',news:'Breaking',userpost:''};
let lgBusy=false,lgFilter='',lgTab='feed',lgTimer=null;

function lgWorld(){
  const g=DB.lifegram,w=g.world||(g.world={});
  w.name=w.name||'Republic of Charan';w.parties=w.parties||JSON.parse(JSON.stringify(LG_PARTIES));
  w.members=w.members||LG_MEMBERS.map(m=>({id:m[0],name:m[0],party:m[1],role:m[2],persona:m[3],on:true}));
  w.pop=w.pop||{};w.parties.forEach(p=>{if(w.pop[p.id]==null)w.pop[p.id]=50;});
  w.laws=w.laws||[];w.past=w.past||[];w.kept=w.kept||0;w.every=w.every==null?6:w.every;w.heat=w.heat||'spicy';w.topics=w.topics||['money','work','study','gossip','funfact'];return w;
}
const lgParty=id=>lgWorld().parties.find(p=>p.id===id);
const lgMember=x=>{const k=String(x||'').toLowerCase().replace(/^@/,'');return lgWorld().members.find(m=>m.id.toLowerCase()===k||m.name.toLowerCase()===k);};
const lgActive=()=>lgWorld().members.filter(m=>m.on!==false&&lgParty(m.party));
const lgPM=()=>{const w=lgWorld();return w.pm&&lgMember(w.pm.id);};
const lgEsc=E,lgPick=a=>a[Math.floor(Math.random()*a.length)];
const lgPop=(id,n)=>{const w=lgWorld();if(w.pop[id]!=null)w.pop[id]=Math.max(5,Math.min(95,Math.round((w.pop[id]+n)*10)/10));};
const lgVisible=()=>(DB.lifegram.posts||[]).filter(p=>p.ts<=Date.now()).sort((a,b)=>(b.pin?1:0)-(a.pin?1:0)||b.ts-a.ts);
const lgSay=(author,kind,text,o={})=>({id:uid(),author,kind,text,ts:Date.now(),date:today(),likes:Math.floor(Math.random()*9),comments:[],...o});
function lgAdd(l){DB.lifegram.posts=[...l,...(DB.lifegram.posts||[])].slice(0,150);}

// ── What happened in your life since the last session ──────────
function lgDetectEvents(){
  const seen=new Set(DB.lifegram.seenEventKeys||[]),o=[],add=(key,summary,type,sentiment)=>{if(!seen.has(key))o.push({key,summary:mask(summary),type,sentiment});},t=today(),c10=ymdLocal(daysAgo(10)),b=getDailyBudget()||300,wk=lgIsoWeek(new Date()),dw=new Date().getDay();
  DB.expenses.filter(e=>e.date>=c10&&!isPrivate(e.desc)&&e.cat!=='EMI').forEach(e=>{if(e.tag==='Waste'&&e.amount>=b*.7)add('exp:'+e.id,'Spent '+fmt(e.amount)+' on '+(e.desc||e.cat)+', marked as waste','controversial','bad');else if(e.amount>2*b)add('exp:'+e.id,'Big spend of '+fmt(e.amount)+' on '+(e.desc||e.cat),'gossip','neutral');});
  DB.debts.forEach(d=>{if(d.total)[25,50,75,100].forEach(x=>{if(d.paid/d.total*100>=x)add('debt:'+d.id+':'+x,x===100?'Fully cleared one of his commitments':'A commitment is now '+x+'% cleared','milestone','good');});});
  DB.income.filter(i=>i.date>=c10).forEach(i=>add('inc:'+i.id,'Money came in: '+fmt(i.amount)+' ('+i.type+')','milestone','good'));
  const h=total(DB.studyLog.filter(s=>s.date>=lgMonday()),s=>s.hrs);if(h>=15)add('study:'+wk+':hit','Hit the 15 hour study goal with '+h.toFixed(1)+' hours','milestone','good');else if(dw===0)add('study:'+wk+':miss','Only '+h.toFixed(1)+' of 15 study hours this week','controversial','bad');
  DB.habits.forEach(x=>{const s=calcStreak(x.log);[7,14,21].forEach(n=>{if(s>=n)add('hab:'+x.id+':'+n+':'+ymNow(),x.name+' streak reached '+n+' days','milestone','good');});});
  const od=DB.tasks.filter(x=>!x.done&&x.due&&x.due<t);if(od.length)add('late:'+t,od.length+' overdue task'+(od.length>1?'s':'')+', including "'+od[0].title+'"','controversial','bad');
  DB.tasks.filter(x=>x.done&&x.doneDate>=dayAt(t,-1)&&x.priority==='high').forEach(x=>add('task:'+x.id,'Finished a top priority task: '+x.title,'milestone','good'));
  Object.entries(DB.corpAttendance).filter(([d])=>d>=dayAt(t,-3)).forEach(([d,v])=>{const m=attMins(v);if(m>=600)add('long:'+d,'Worked '+hm(m)+' on '+qlDay(d).toLowerCase(),'gossip','neutral');});
  DB.posts.filter(p=>p.date>=ymdLocal(daysAgo(7))&&!p.private&&!p.archived).slice(0,5).forEach(p=>add('lf:'+p.id,'Wrote in his journal: '+(p.text||'').slice(0,100),p.tag==='loss'?'controversial':'gossip',p.tag==='loss'?'bad':'good'));
  lgWorld().laws.filter(l=>l.status==='passed'&&l.until<t&&!l.judged).forEach(l=>add('law:'+l.id,'The law "'+l.text+'" has ended and needs a verdict','controversial','neutral'));
  const R={controversial:0,milestone:1,gossip:2};return o.sort((a,b)=>R[a.type]-R[b.type]);
}
function lgIsoWeek(d){const x=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));x.setUTCDate(x.getUTCDate()+4-(x.getUTCDay()||7));return x.getUTCFullYear()+'-W'+Math.ceil((((x-Date.UTC(x.getUTCFullYear(),0,1))/864e5)+1)/7);}
const lgMonday=()=>dayAt(today(),-((new Date().getDay()+6)%7));
const lgHasNewEvents=()=>lgDetectEvents().length>0;

// ── Talking to the server ──────────────────────────────────────
async function lgCall(p){
  const w=lgWorld(),pm=lgPM();
  const body={...p,world:{name:w.name,heat:w.heat,topics:w.topics,leader:pm?pm.name+' of '+lgParty(pm.party).name:'none',laws:w.laws.filter(l=>l.status==='passed'&&l.until>=today()).map(l=>l.text).slice(0,5),parties:w.parties.map(x=>({id:x.id,name:x.name,motto:x.motto,stance:x.stance,popularity:w.pop[x.id]}))},roster:lgActive().map(m=>({id:m.id,name:m.name,party:m.party,role:m.role,persona:m.persona})),context:safeContext()};
  for(let i=0;;i++){
    let d;try{const r=await fetch(LG_FN_URL,{method:'POST',headers:await fnHeaders(),body:JSON.stringify(body)});d=await r.json();}catch(e){d={error:e.message};}
    if(!d.error||i>=1||!_isTransient(d.error))return d;
    lgStatus('The House is catching its breath…');await _sleep(12000);
  }
}
const lgErr=e=>_isTransient(e)?'The House has hit the free AI limit. Local gossip continues.':/parse/i.test(e)?'The House talked over itself. Try again.':e;
function lgStatus(t){const e=$('#lg-status');if(e)e.textContent=t||'';}
function lgComment(c,ts){const m=lgMember(c.author);return m&&c.text?{id:uid(),author:m.id,text:mask(lgClean(c.text)).slice(0,400),ts:ts||Date.now(),likes:Math.floor(Math.random()*6)}:null;}
const lgClean=s=>cleanMommoText(s);
function lgNorm(p,ts){const m=lgMember(p.author);if(!m||!p.text)return null;return{id:uid(),author:m.id,kind:LG_KIND[p.kind]!=null?p.kind:'gossip',text:mask(lgClean(p.text)).slice(0,600),ts,date:ymdLocal(new Date(ts)),likes:Math.floor(Math.random()*20),comments:(p.comments||[]).map((c,i)=>lgComment(c,ts+(i+1)*6e4*lgPick([1,2,3,5]))).filter(Boolean).slice(0,10)};}

// One AI call makes a batch. Posts appear one by one over the next hours, so the feed stays alive cheaply.
async function lgGenerate(manual){
  if(lgBusy)return;const w=lgWorld();if(!lgActive().length){if(manual)toast('Add a member first','bad');return;}
  lgBusy=true;lgBtn(true);lgStatus('The House is gathering…');const ev=lgDetectEvents();
  try{
    const d=await lgCall({mode:'generate',events:ev.slice(0,8),count:manual?4:6});
    if(d.error)throw new Error(d.error);
    const gap=manual?0:Math.max(20,(w.every||6)*60/7),l=(d.posts||[]).map((p,i)=>lgNorm(p,Date.now()+(manual?-i*4e4:i*gap*6e4))).filter(Boolean);
    if(!l.length)throw new Error('parse');
    lgAdd(l);DB.lifegram.seenEventKeys=[...new Set([...(DB.lifegram.seenEventKeys||[]),...ev.map(e=>e.key)])].slice(-600);DB.lifegram.lastGen=Date.now();saveDB();lgStatus('');
  }catch(e){lgStatus(lgErr(e.message));DB.lifegram.lastGen=Date.now()-Math.max(0,(w.every||6)-1)*36e5;lgLocal(manual?2:1);saveDB();}
  lgBusy=false;lgBtn(false);renderLifeGram();
}
function lgBtn(b){const e=$('#lg-gen-btn');if(e){e.disabled=b;e.textContent=b?'Gathering…':'New posts now';}}
// Gossip that needs no AI, always from real numbers
function lgLocal(n=1){
  const by=st=>{const p=lgWorld().parties.filter(x=>x.stance===st).map(x=>x.id),l=lgActive().filter(m=>p.includes(m.party));return lgPick(l.length?l:lgActive()).id;},s=royalStats(),t=today(),x=s.ix[dayAt(t,-1)]||{},ms=total(inYm(DB.expenses,ymNow())),tg=safeToSpend(),o=[];
  const c=lgActive().find(m=>m.role==='Fact machine')||lgPick(lgActive());
  if(x.n)o.push([by(x.ex>s.lim?'criticises':'defends'),'fact','Yesterday he spent '+fmt(x.ex)+(s.lim?x.ex>s.lim?', which is '+fmt(x.ex-s.lim)+' past his own daily line. I rest my case.':', safely under his '+fmt(s.lim)+' line. Put some respect on it.':'.')]);
  if(s.streak>2)o.push([by('defends'),'milestone',s.streak+' days in a row of showing up. '+s.rank+' behaviour.']);
  o.push([by('gossips'),'gossip','Sources close to the wallet say '+(tg.safe>=0?fmt(tg.safe)+' is safe to spend today. Sources also say he is looking at food apps.':'the budget is '+fmt(-tg.safe)+' in the red today. The wallet has asked for privacy.')]);
  o.push([c.id,'fact','Fact: '+fmt(ms)+' has left his account this month across '+inYm(DB.expenses,ymNow()).length+' payments. That is one every '+Math.max(1,Math.round(new Date().getDate()*24/Math.max(1,inYm(DB.expenses,ymNow()).length)))+' hours.']);
  const st=total(DB.studyLog,q=>q.hrs);if(st)o.push([c.id,'fact','He has studied '+st.toFixed(0)+' hours in total. That is '+(st/24).toFixed(1)+' full days with no sleep.']);
  lgAdd(o.sort(()=>Math.random()-.5).slice(0,n).map(([a,k,tx],i)=>lgSay(a,k,tx,{ts:Date.now()-i*6e4})));
}
// Runs while the app is open, and once when it opens
function lgHeartbeat(){
  if(!booted||!cloudLoaded||document.hidden)return;const w=lgWorld();lgElectionTick();
  if(w.every&&!lgBusy&&Date.now()-(DB.lifegram.lastGen||0)>w.every*36e5)lgGenerate(false);
  else if($('#page-lifegram.active')&&lgTab==='feed'&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)&&lgVisible().length!==lgShown)lgFeed();
  if($('#page-dashboard.active'))renderStage();
}
let lgShown=0;

// ── You speak ──────────────────────────────────────────────────
const lgMentions=t=>(t.match(/@(\w+)/g)||[]).map(lgMember).filter(Boolean).map(m=>m.id);
async function lgUserPost(){
  const i=$('#lg-input'),t=i.value.trim();if(!t||lgBusy)return;i.value='';
  const p=lgSay('user','userpost',t.slice(0,600),{likes:0});lgAdd([p]);saveDB();lgFeed();await lgReact(p,t,null);
}
async function lgReplyToPost(id){
  const i=$('#lg-reply-'+id),t=i.value.trim(),p=DB.lifegram.posts.find(x=>x.id===id);if(!t||!p||lgBusy)return;i.value='';
  p.comments.push({id:uid(),author:'user',text:t.slice(0,400),ts:Date.now(),likes:0});p.open=1;saveDB();lgFeed();await lgReact(p,t,p);
}
async function lgReact(p,text,to){
  lgBusy=true;lgStatus('The House is typing…');
  try{
    const d=await lgCall({mode:'reply',userPost:{text,mentions:lgMentions(text)},postBeingRepliedTo:to?{author:to.author,text:to.text,thread:to.comments.slice(-8).map(c=>({author:c.author,text:c.text}))}:null});
    if(d.error)throw new Error(d.error);const x=DB.lifegram.posts.find(q=>q.id===p.id);if(x){x.comments=x.comments.concat((d.comments||[]).map(c=>lgComment(c)).filter(Boolean)).slice(-40);x.open=1;}
    saveDB();lgStatus('');
  }catch(e){lgStatus(lgErr(e.message));}
  lgBusy=false;lgFeed();
}
function lgLike(id){const p=DB.lifegram.posts.find(x=>x.id===id);p.me=!p.me;p.likes=(p.likes||0)+(p.me?1:-1);const m=lgMember(p.author);if(m){lgPop(m.party,p.me?1:-1);m.fame=(m.fame||0)+(p.me?1:-1);}saveDB();lgFeed();}
function lgLikeComment(pid,cid){const c=DB.lifegram.posts.find(x=>x.id===pid).comments.find(x=>x.id===cid);c.me=!c.me;c.likes=(c.likes||0)+(c.me?1:-1);const m=lgMember(c.author);if(m)lgPop(m.party,c.me?.5:-.5);saveDB();lgFeed();}
function lgPin(id){const p=DB.lifegram.posts.find(x=>x.id===id);p.pin=!p.pin;saveDB();lgFeed();}
function lgDel(id){DB.lifegram.posts=DB.lifegram.posts.filter(p=>p.id!==id);saveDB();lgFeed();}
function lgOpen(id){const p=DB.lifegram.posts.find(x=>x.id===id);p.open=p.open?0:1;lgFeed();}
function lgClear(){if(!confirm('Delete every post in the House? Parties, members and laws stay.'))return;DB.lifegram.posts=[];saveDB();renderLifeGram();}

// ── Elections ──────────────────────────────────────────────────
function lgCallElection(){
  const w=lgWorld();if(w.election){toast('An election is already running','bad');return;}
  if(w.parties.filter(p=>lgActive().some(m=>m.party===p.id)).length<2){toast('You need two parties with members','bad');return;}
  const f=w.parties.map(p=>{const l=lgActive().filter(m=>m.party===p.id);return l.length?{k:'c_'+p.id,label:p.name+' candidate',type:'select',opts:[['','Sit this one out'],...l.map(m=>[m.id,m.name+', '+m.role])],def:(l.find(m=>m.role==='Leader')||l[0]).id}:null;}).filter(Boolean);
  openEditor({title:'Call an election',ok:'Open the polls',fields:[{k:'len',label:'Voting closes',type:'select',opts:[['0.05','In 3 minutes'],['1','In an hour'],['24','Tomorrow'],['72','In 3 days']],def:'1',full:1},...f],onSave:async o=>{
    const cand=w.parties.map(p=>o['c_'+p.id]).filter(Boolean);if(cand.length<2){toast('Pick at least two candidates','bad');return false;}
    w.election={id:uid(),start:Date.now(),end:Date.now()+parseFloat(o.len)*36e5,cand:cand.map(id=>({id,promise:''})),my:''};
    lgAdd([lgSay((lgActive().find(m=>m.role==='Reporter')||lgPick(lgActive())).id,'news','Elections announced in the '+w.name+'! Candidates: '+cand.map(id=>lgMember(id).name).join(', ')+'. Polls are open.')]);saveDB();lgSetTab('election');
    const d=await lgCall({mode:'campaign',candidates:cand.map(id=>({id,name:lgMember(id).name,party:lgParty(lgMember(id).party).name}))}),e=w.election;if(!e)return;
    const fb=['Under me, no payment over the daily line without a debate.','I promise ten study hours a week, or I resign.','Chai for all, and one honest budget review every Sunday.','I will bring order to the task list within seven days.'];
    e.cand.forEach((c,i)=>{const s=(d.speeches||[]).find(x=>lgMember(x.author)&&lgMember(x.author).id===c.id);c.promise=s?mask(lgClean(s.promise)).slice(0,200):fb[i%fb.length];lgAdd([lgSay(c.id,'election',s?mask(lgClean(s.speech)).slice(0,500):'My promise to this House: '+c.promise)]);});
    saveDB();renderLifeGram();
  }});
}
function lgVote(id){const e=lgWorld().election;if(!e)return;e.my=id;saveDB();renderLifeGram();toast('You voted for '+lgMember(id).name,'good');}
function lgTally(e){ // members vote with their party, swayed by popularity, your real score and a little luck fixed per election
  const w=lgWorld(),score=computeHealthScore().score,rnd=s=>{let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return(h%1000)/1000;},v={};e.cand.forEach(c=>v[c.id]=0);
  lgActive().forEach(m=>{let best='',bs=-1e9;e.cand.forEach(c=>{const p=lgParty((lgMember(c.id)||{}).party);if(!p)return;const s=(p.id===m.party?55:0)+w.pop[p.id]*.6+(p.stance==='defends'?score*.35:p.stance==='criticises'?(100-score)*.35:18)+rnd(e.id+m.id+c.id)*45;if(s>bs){bs=s;best=c.id;}});if(best)v[best]++;});
  if(e.my&&v[e.my]!=null)v[e.my]+=3;return v;
}
function lgElectionTick(force){
  const w=lgWorld(),e=w.election;if(!e||(!force&&Date.now()<e.end))return;
  const ok=e.cand.filter(c=>lgMember(c.id));if(!ok.length){w.election=null;saveDB();return;}
  const v=lgTally(e),win=ok.sort((a,b)=>v[b.id]-v[a.id]||w.pop[lgMember(b.id).party]-w.pop[lgMember(a.id).party])[0],m=lgMember(win.id),p=lgParty(m.party),rep=lgActive().find(x=>x.role==='Reporter')||lgPick(lgActive());
  w.past=[{at:Date.now(),win:m.name,party:p.name,color:p.color,votes:ok.map(c=>[lgMember(c.id).name,v[c.id]])},...w.past].slice(0,12);w.pm={id:m.id,since:today()};w.election=null;lgPop(p.id,8);w.parties.filter(x=>x.id!==p.id).forEach(x=>lgPop(x.id,-3));
  if(win.promise)w.laws.unshift({id:uid(),text:win.promise,by:m.id,status:'passed',yes:v[win.id],no:0,at:today(),until:dayAt(today(),7),kind:'promise'});
  lgAdd([lgSay(rep.id,'news',m.name+' of the '+p.name+' wins with '+v[win.id]+' votes and becomes Prime Minister of the '+w.name+'!',{pin:false}),lgSay(m.id,'election','Thank you. '+(win.promise?'My first law starts today: '+win.promise:'The work starts now.'))]);
  saveDB();renderLifeGram();toast(m.name+' won the election','good');
}
// ── Laws: promises you keep for a week ─────────────────────────
function lgPropose(){
  openEditor({title:'Propose a law',ok:'Send to the House',fields:[{k:'text',label:'The law',req:1,full:1,ph:'No food delivery on weekdays'},{k:'days',label:'Lasts',type:'select',opts:[['3','3 days'],['7','A week'],['14','Two weeks'],['30','A month']],def:'7'}],onSave:async o=>{
    const w=lgWorld(),l={id:uid(),text:qlClean(o.text),by:'user',status:'voting',at:today(),until:dayAt(today(),+o.days),kind:'law'};w.laws.unshift(l);saveDB();lgSetTab('laws');
    const d=await lgCall({mode:'law',law:l.text}),yes=[],no=[];
    lgActive().forEach(m=>{const x=(d.votes||[]).find(q=>lgMember(q.author)===m),st=(lgParty(m.party)||{}).stance;(x?x.vote==='yes':Math.random()<(st==='defends'?.8:st==='criticises'?.55:.6))?yes.push(m.id):no.push(m.id);});
    l.yes=yes.length+3;l.no=no.length;l.status=l.yes>l.no?'passed':'rejected';
    lgAdd([lgSay('user','law','I move a law: '+l.text+'. Result: '+l.yes+' for, '+l.no+' against. '+(l.status==='passed'?'Passed.':'Rejected.'),{open:1,comments:(d.votes||[]).filter(x=>x.reason).slice(0,8).map(x=>lgComment({author:x.author,text:(x.vote==='yes'?'Yes. ':'No. ')+x.reason})).filter(Boolean)})]);
    saveDB();renderLifeGram();toast(l.status==='passed'?'The law passed. Keep it until '+qlDay(l.until):'The House rejected it',l.status==='passed'?'good':'bad');
  }});
}
function lgJudge(id,kept){const w=lgWorld(),l=w.laws.find(x=>x.id===id);l.judged=true;l.kept=kept;if(kept)w.kept++;const st=kept?'defends':'criticises',p=w.parties.find(x=>x.stance===st);if(p)lgPop(p.id,4);const m=lgActive().find(x=>p&&x.party===p.id)||lgPick(lgActive());lgAdd([lgSay(m.id,kept?'milestone':'controversial',kept?'He kept the law: '+l.text+'. Write it in the books.':'The law "'+l.text+'" was broken. By the man who asked for it.')]);saveDB();renderLifeGram();toast(kept?'Kept. 40 XP to you.':'Noted. Propose an easier one.',kept?'good':'info');}

// ── Parties and members ────────────────────────────────────────
function lgEditParty(id){
  const w=lgWorld(),p=w.parties.find(x=>x.id===id)||{color:'#c39bff',stance:'gossips'};
  openEditor({title:id?'Edit party':'New party',value:p,fields:[{k:'name',label:'Name',req:1,full:1},{k:'short',label:'Short name'},{k:'color',label:'Colour',type:'color'},{k:'motto',label:'Motto',full:1},{k:'stance',label:'What they do',type:'select',opts:[['defends','Defend you'],['criticises','Criticise you'],['gossips','Gossip about everyone'],['neutral','Stay neutral'],['advises','Give practical advice']]}],
    del:id&&w.parties.length>1?()=>{const n=w.members.filter(m=>m.party===id).length;if(n&&!confirm(n+' member'+(n>1?'s':'')+' will move to another party. Delete this one?'))return;w.parties=w.parties.filter(x=>x.id!==id);w.members.forEach(m=>{if(m.party===id)m.party=w.parties[0].id;});delete w.pop[id];saveDB();renderLifeGram();}:null,
    onSave:o=>{o.short=(o.short||o.name.split(/\s+/).map(x=>x[0]).join('')).slice(0,5).toUpperCase();if(id)Object.assign(p,o);else{const n={id:uid(),...o};w.parties.push(n);w.pop[n.id]=40;}saveDB();renderLifeGram();}});
}
function lgEditMember(id){
  const w=lgWorld(),m=w.members.find(x=>x.id===id)||{party:w.parties[0].id,on:true};
  openEditor({title:id?'Edit '+m.name:'New member',value:m,fields:[{k:'name',label:'Name (one word, made up)',req:1},{k:'party',label:'Party',type:'select',opts:w.parties.map(p=>[p.id,p.name])},{k:'role',label:'Role',ph:'Whip, poet, spy'},{k:'face',label:'Emoji face (optional)'},{k:'persona',label:'Personality',type:'area',req:1,ph:'Speaks in cricket metaphors, secretly loyal'},{k:'on',label:'Takes part in the House',type:'check'}],
    del:id&&w.members.length>2?()=>{w.members=w.members.filter(x=>x.id!==id);if(w.pm&&w.pm.id===id)w.pm=null;if(w.election)w.election.cand=w.election.cand.filter(c=>c.id!==id);saveDB();renderLifeGram();}:null,
    onSave:o=>{o.name=o.name.replace(/[^\p{L}\p{N}_]/gu,'').slice(0,18);o.face=[...(o.face||'')].slice(0,2).join('');o.persona=o.persona.slice(0,240);const q=lgMember(o.name);if(!o.name||(q&&q.id!==id)){toast('Pick a different name','bad');return false;}
      if(id){if(o.party!==m.party)lgAdd([lgSay(id,'news','I have left the '+(lgParty(m.party)||{name:'old party'}).name+' for the '+lgParty(o.party).name+'. No further questions.')]);Object.assign(m,o);}else{w.members.push({id:o.name,...o});lgAdd([lgSay(o.name,'news','New face in the House. '+o.name+' of the '+lgParty(o.party).name+', reporting.')]);}
      saveDB();renderLifeGram();}});
}
function lgSettings(){
  const w=lgWorld();openEditor({title:'World settings',value:{name:w.name,every:w.every,heat:w.heat,...Object.fromEntries(w.topics.map(t=>['t_'+t,true]))},fields:[{k:'name',label:'Name of your world',req:1,full:1},{k:'every',label:'New posts',type:'select',opts:LG_EVERY},{k:'heat',label:'Mood',type:'select',opts:[['gentle','Gentle'],['spicy','Spicy'],['savage','Savage']]},{type:'html',html:'<label>They talk about</label>'},...[['money','Money'],['work','Work'],['study','Study'],['gossip','Gossip about each other'],['funfact','Fun facts from the wide world'],['motivation','Motivation']].map(x=>({k:'t_'+x[0],label:x[1],type:'check'}))],
    onSave:o=>{Object.assign(w,{name:o.name,every:+o.every,heat:o.heat,topics:Object.keys(o).filter(k=>k.startsWith('t_')&&o[k]).map(k=>k.slice(2))});saveDB();renderLifeGram();}});
}

// ── Drawing it ─────────────────────────────────────────────────
function lgFace(id,s=''){if(id==='user')return`<span class="face ${s}" style="--c:var(--amber)">C</span>`;const m=lgMember(id),p=m&&lgParty(m.party);return`<span class="face ${s}" style="--c:${p?p.color:'var(--text3)'}">${m&&m.face?E(m.face):E((m?m.name:id||'?')[0])}${m&&lgWorld().pm&&lgWorld().pm.id===m.id?ico('crown','pm'):''}</span>`;}
const lgWho=id=>{if(id==='user')return'<b>You</b>';const m=lgMember(id),p=m&&lgParty(m.party);return`<b>${E(m?m.name:id)}</b>${p?` <i class="pt" style="--c:${p.color}">${E(p.short)}</i>`:''}`;};
const lgText=t=>E(mask(t)).replace(/@(\w+)/g,'<b>@$1</b>').replace(/\n/g,'<br>');
function lgPostHTML(p){
  const m=lgMember(p.author),k=LG_KIND[p.kind||p.type]||'',cs=(p.comments||[]).filter(c=>c.ts<=Date.now()||c.author==='user'),show=p.open?cs:cs.slice(0,2);
  return`<article class="lp k-${p.kind||p.type}${p.pin?' pin':''}">${lgFace(p.author)}<div class="lp-b"><header>${lgWho(p.author)}<span>${m?E(m.role)+', ':''}${lfTimeAgo(p.ts)}</span>${k?`<em>${k}</em>`:''}</header><p>${lgText(p.text)}</p>
    <footer><button class="${p.me||p.userLiked?'on':''}" onclick="lgLike('${p.id}')">${ico('heart')}${p.likes||0}</button><button onclick="lgOpen('${p.id}')">${ico('message-circle')}${cs.length}</button><button class="${p.pin?'on':''}" aria-label="Pin" onclick="lgPin('${p.id}')">${ico('pin')}</button><button aria-label="Delete" onclick="lgDel('${p.id}')">${ico('x')}</button></footer>
    ${show.length?`<div class="lp-c">${show.map(c=>`<div>${lgFace(c.author,'sm')}<div>${lgWho(c.author)}<p>${lgText(c.text)}</p><button class="${c.me?'on':''}" onclick="lgLikeComment('${p.id}','${c.id}')">${ico('heart')}${c.likes||0}</button></div></div>`).join('')}${!p.open&&cs.length>2?`<button class="link" onclick="lgOpen('${p.id}')">See all ${cs.length} replies</button>`:''}</div>`:''}
    ${p.open?`<div class="lp-r"><input id="lg-reply-${p.id}" aria-label="Reply" placeholder="Reply, or @name someone" onkeydown="if(event.key==='Enter')lgReplyToPost('${p.id}')"/><button class="btn btn-amber btn-sm" onclick="lgReplyToPost('${p.id}')">Reply</button></div>`:''}</div></article>`;
}
function lgSetFilter(f){lgFilter=f;lgFeed();}
function lgFeed(){
  const el=$('#lg-feed');if(!el)return;const w=lgWorld(),all=lgVisible();lgShown=all.length;
  const F=[['','Everything'],['gossip','Gossip'],['facts','Facts'],['mine','My posts'],...w.parties.map(p=>['p:'+p.id,p.short])];
  $('#lg-filters').innerHTML=F.map(f=>`<button class="ql-chip ${lgFilter===f[0]?'on':''}" onclick="lgSetFilter('${f[0]}')">${E(f[1])}</button>`).join('');
  const l=all.filter(p=>!lgFilter||(lgFilter==='gossip'?['gossip','news'].includes(p.kind):lgFilter==='facts'?['fact','funfact'].includes(p.kind):lgFilter==='mine'?p.author==='user':(lgMember(p.author)||{}).party===lgFilter.slice(2)));
  el.innerHTML=l.length?l.slice(0,50).map(lgPostHTML).join(''):`<div class="empty"><h3>${lgFilter?'Nothing under this filter':'The House is waiting'}</h3><p>${lgFilter?'Try another one.':'Say something, or bring in new posts.'}</p></div>`;
  const nx=(DB.lifegram.posts||[]).filter(p=>p.ts>Date.now()).sort((a,b)=>a.ts-b.ts)[0];$('#lg-next').textContent=nx?'Next post around '+clock(nx.ts):w.every?'':'Automatic posts are off';
}
function lgSetTab(t){lgTab=t;renderLifeGram();}
function renderLifeGram(){
  if(!$('#lg-body'))return;const w=lgWorld(),pm=lgPM(),pp=pm&&lgParty(pm.party),tp=total(w.parties,p=>w.pop[p.id])||1;
  $('#lg-head').innerHTML=`<div><h2>${E(w.name)}</h2><p>${pm?`Prime Minister <b>${E(pm.name)}</b>, ${E(pp?pp.name:'')}`:'No government yet. Call an election.'}</p></div><button class="btn btn-outline btn-sm" onclick="lgSettings()">World settings</button><div class="seats">${w.parties.map(p=>`<i style="flex:${w.pop[p.id]};background:${p.color}" title="${E(p.name)} ${Math.round(w.pop[p.id]/tp*100)}%"></i>`).join('')}</div><div class="seat-key">${w.parties.map(p=>`<span><i style="background:${p.color}"></i>${E(p.name)} ${Math.round(w.pop[p.id]/tp*100)}%</span>`).join('')}</div>`;
  const tk=lgVisible().slice(0,6).map(p=>(p.author==='user'?'You':(lgMember(p.author)||{name:p.author}).name)+': '+mask(p.text).slice(0,90));$('#lg-tick').innerHTML=tk.length?`<b>Live</b><div><span>${tk.map(E).join('<u></u>')}<u></u></span></div>`:'';$('#lg-tick').hidden=!tk.length;
  $$('#lg-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===lgTab));$$('#lg-body>[data-p]').forEach(x=>x.hidden=x.dataset.p!==lgTab);
  if(lgTab==='feed')lgFeed();
  if(lgTab==='election'){
    const e=w.election;$('#lg-election').innerHTML=(e?(()=>{const v=lgTally(e),mx=Math.max(1,...Object.values(v)),left=e.end-Date.now();return`<div class="card mb14"><div class="flex justify-between items-center flex-wrap gap8"><div><div class="sec-head" style="margin:0">Polls are open</div><p class="text-dim">Closes ${left>36e5*20?qlDay(ymdLocal(new Date(e.end)))+' at ':'at '}${clock(e.end)}. Your vote counts three times.</p></div><button class="btn btn-outline btn-sm" onclick="lgElectionTick(true)">Count now</button></div><div class="cands">${e.cand.filter(c=>lgMember(c.id)).map(c=>{const m=lgMember(c.id),p=lgParty(m.party);return`<div class="cand ${e.my===c.id?'on':''}" style="--c:${p.color}">${lgFace(m.id,'lg')}<h3>${E(m.name)}</h3><span>${E(p.name)}</span><p>${c.promise?'“'+E(c.promise)+'”':'Writing a promise…'}</p><div class="prog-wrap"><div class="prog-fill" style="width:${v[c.id]/mx*100}%;background:${p.color}"></div></div><small>Exit poll: ${v[c.id]}</small><button class="btn ${e.my===c.id?'btn-amber':'btn-outline'} btn-sm" onclick="lgVote('${c.id}')">${e.my===c.id?'Your vote':'Vote'}</button></div>`;}).join('')}</div></div>`;})()
      :`<div class="card mb14 center"><div class="sec-head" style="justify-content:center">No election running</div><p class="text-dim">Pick candidates and let the House decide. The winner’s promise becomes your law for a week.</p><button class="btn btn-amber mt16" onclick="lgCallElection()">Call an election</button></div>`)
      +`<div class="card"><div class="sec-head">Past elections</div>${w.past.length?w.past.map(p=>`<div class="bill-row"><i class="dot" style="background:${p.color}"></i><div style="flex:1"><b>${E(p.win)}</b>, ${E(p.party)}<div class="text-dim text-sm">${p.votes.map(v=>E(v[0])+' '+v[1]).join(', ')}</div></div><span class="text-dim text-sm">${qlDay(ymdLocal(new Date(p.at)))}</span></div>`).join(''):'<p class="text-dim">History starts with your first election.</p>'}</div>`;
  }
  if(lgTab==='laws')$('#lg-laws').innerHTML=`<div class="flex justify-between items-center mb14 flex-wrap gap8"><p class="text-dim">A law is a promise you keep. ${w.kept} kept so far.</p><button class="btn btn-amber" onclick="lgPropose()">Propose a law</button></div>`+(w.laws.length?w.laws.slice(0,30).map(l=>{const on=l.status==='passed'&&l.until>=today(),j=l.status==='passed'&&!l.judged;return`<div class="card law ${on?'on':''}"><div><h3>${E(l.text)}</h3><p class="text-dim">${l.status==='voting'?'The House is voting…':l.status==='rejected'?'Rejected, '+l.no+' against '+l.yes:l.judged?(l.kept?'Kept':'Broken'):(on?daysBetween(today(),l.until)+' days left':'Time is up')}${l.by!=='user'&&lgMember(l.by)?', promised by '+E(lgMember(l.by).name):''}</p></div>${j?`<div class="flex gap8"><button class="btn btn-amber btn-sm" onclick="lgJudge('${l.id}',true)">I kept it</button><button class="btn btn-outline btn-sm" onclick="lgJudge('${l.id}',false)">I broke it</button></div>`:''}</div>`;}).join(''):'<div class="empty"><h3>No laws yet</h3><p>Try “No food delivery on weekdays”.</p></div>');
  if(lgTab==='people')$('#lg-people').innerHTML=`<div class="flex gap8 mb14 flex-wrap"><button class="btn btn-amber btn-sm" onclick="lgEditMember()">Add a member</button><button class="btn btn-outline btn-sm" onclick="lgEditParty()">Start a party</button></div>`+w.parties.map(p=>`<div class="card mb14 party" style="--c:${p.color}"><header><div><h3>${E(p.name)}</h3><p>“${E(p.motto||'')}”</p></div><button class="btn btn-outline btn-sm" onclick="lgEditParty('${p.id}')">Edit party</button></header><div class="ppl">${w.members.filter(m=>m.party===p.id).map(m=>`<button class="${m.on===false?'off':''}" onclick="lgEditMember('${E(m.id)}')">${lgFace(m.id)}<span><b>${E(m.name)}</b><small>${E(m.role||'')}</small></span></button>`).join('')||'<p class="text-dim">Nobody here yet.</p>'}</div></div>`).join('');
}
const renderHouseCard=()=>renderDebate();
function renderHouseList(el){
  const l=lgVisible().filter(p=>p.author!=='user'&&!isPrivate(p.text)&&!/\b(debts?|lenders?|commitments?)\b/i.test(p.text)).slice(0,3);
  el.innerHTML=l.length?l.map(p=>`<button class="house-row" onclick="navigate('lifegram')">${lgFace(p.author,'sm')}<span>${lgWho(p.author)}<p>${E(p.text.length>110?p.text.slice(0,108)+'…':p.text)}</p></span></button>`).join(''):'<p class="text-dim">The House is quiet. Open it to stir things up.</p>';
}
function lgMigrate(){ // older posts used side and type
  (DB.lifegram.posts||[]).forEach(p=>{if(!p.kind)p.kind=p.type==='normal'?'gossip':(p.type||'gossip');if(p.userLiked!=null){p.me=p.userLiked;delete p.userLiked;}p.comments=p.comments||[];});
}
function initLifeGram(){lgWorld();lgMigrate();if(!DB.lifegram.posts.length)lgLocal(3);clearInterval(lgTimer);lgTimer=setInterval(lgHeartbeat,60000);setTimeout(lgHeartbeat,4000);}
