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
  w.laws=w.laws||[];w.past=w.past||[];w.kept=w.kept||0;w.every=w.every==null?6:w.every;w.heat=w.heat||'spicy';w.topics=w.topics||['money','work','study','gossip','funfact'];nationSetup(w);return w;
}
const lgParty=id=>lgWorld().parties.find(p=>p.id===id);
const lgMember=x=>{const k=String(x||'').toLowerCase().replace(/^@/,'');return lgWorld().members.find(m=>m.id.toLowerCase()===k||m.name.toLowerCase()===k);};
const lgActive=()=>lgWorld().members.filter(m=>m.on!==false&&lgParty(m.party));
const lgPM=()=>{const w=lgWorld();return w.pm&&lgMember(w.pm.id);};
const lgEsc=E,lgPick=a=>a[Math.floor(Math.random()*a.length)];
const lgPop=(id,n)=>{const w=lgWorld();if(w.pop[id]!=null)w.pop[id]=Math.max(5,Math.min(95,Math.round((w.pop[id]+n)*10)/10));};
const lgVisible=()=>(DB.lifegram.posts||[]).filter(p=>p.ts<=Date.now()).sort((a,b)=>(b.pin?1:0)-(a.pin?1:0)||b.ts-a.ts);
const lgSay=(author,kind,text,o={})=>({id:uid(),author,kind,text,ts:Date.now(),date:today(),likes:Math.floor(Math.random()*9),comments:[],...o});
function lgAdd(l){DB.lifegram.posts=[...l,...(DB.lifegram.posts||[])].slice(0,ctl('lg.keep'));}

// ── What happened in your life since the last session ──────────
function lgDetectEvents(){
  const seen=new Set(DB.lifegram.seenEventKeys||[]),o=[],add=(key,summary,type,sentiment)=>{if(!seen.has(key))o.push({key,summary:plain(summary),type,sentiment});},t=today(),c10=ymdLocal(daysAgo(10)),b=getDailyBudget()||300,wk=lgIsoWeek(new Date()),dw=new Date().getDay();
  DB.expenses.filter(e=>e.date>=c10&&!isPrivate(e.desc)&&e.cat!=='EMI').forEach(e=>{if(e.tag==='Waste'&&e.amount>=b*.7)add('exp:'+e.id,'Spent '+fmt(e.amount)+' on '+(e.desc||e.cat)+', marked as waste','controversial','bad');else if(e.amount>ctl('money.times')*b)add('exp:'+e.id,'Big spend of '+fmt(e.amount)+' on '+(e.desc||e.cat),'gossip','neutral');});
  DB.debts.forEach(d=>{if(d.total)[25,50,75,100].forEach(x=>{if(d.paid/d.total*100>=x)add('debt:'+d.id+':'+x,x===100?'Fully cleared '+d.label:d.label+' is now '+x+'% cleared','milestone','good');});});
  DB.income.filter(i=>i.date>=c10).forEach(i=>add('inc:'+i.id,'Money came in: '+fmt(i.amount)+' ('+i.type+')','milestone','good'));
  const h=total(DB.studyLog.filter(s=>s.date>=lgMonday()),s=>s.hrs);if(h>=STUDY_GOAL)add('study:'+wk+':hit','Hit the '+STUDY_GOAL+' hour study goal with '+h.toFixed(1)+' hours','milestone','good');else if(dw===0)add('study:'+wk+':miss','Only '+h.toFixed(1)+' of '+STUDY_GOAL+' study hours this week','controversial','bad');
  DB.habits.forEach(x=>{const s=calcStreak(x.log);[7,14,21].forEach(n=>{if(s>=n)add('hab:'+x.id+':'+n+':'+ymNow(),x.name+' streak reached '+n+' days','milestone','good');});});
  const od=DB.tasks.filter(x=>!x.done&&x.due&&x.due<t);if(od.length)add('late:'+t,od.length+' overdue task'+(od.length>1?'s':'')+', including "'+od[0].title+'"','controversial','bad');
  DB.tasks.filter(x=>x.done&&x.doneDate>=dayAt(t,-1)&&x.priority==='high').forEach(x=>add('task:'+x.id,'Finished a top priority task: '+x.title,'milestone','good'));
  Object.entries(DB.corpAttendance).filter(([d])=>d>=dayAt(t,-3)).forEach(([d,v])=>{const m=attMins(v);if(m>=600)add('long:'+d,'Worked '+hm(m)+' on '+qlDay(d).toLowerCase(),'gossip','neutral');});
  lgWorld().laws.filter(l=>lawOver(l)&&!l.judged).forEach(l=>add('law:'+l.id,'The law "'+l.text+'" has ended and needs a verdict','controversial','neutral'));
  nationEvents(add);
  const R={controversial:0,milestone:1,gossip:2};return o.sort((a,b)=>R[a.type]-R[b.type]);
}
function lgIsoWeek(d){const x=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));x.setUTCDate(x.getUTCDate()+4-(x.getUTCDay()||7));return x.getUTCFullYear()+'-W'+Math.ceil((((x-Date.UTC(x.getUTCFullYear(),0,1))/864e5)+1)/7);}
const lgMonday=()=>dayAt(today(),-((new Date(today()+'T12:00').getDay()+6)%7));
const lgHasNewEvents=()=>lgDetectEvents().length>0;

// ── Talking to the server ──────────────────────────────────────
async function lgCall(p){
  const w=lgWorld(),pm=lgPM();
  const body={...p,world:{name:w.name,heat:w.heat,topics:w.topics,leader:pm?pm.name+' of '+lgParty(pm.party).name:'none',laws:w.laws.filter(l=>lawLive(l)&&!l.off).map(lawText).slice(0,8),nation:nationBrief(),parties:w.parties.map(x=>({id:x.id,name:x.name,motto:x.motto,stance:x.stance,popularity:w.pop[x.id]}))},roster:lgActive().map(m=>({id:m.id,name:m.name,party:m.party,role:m.role,persona:m.persona,wants:m.wants,saysOften:m.quote,rival:(relOf(m).rival||{}).name,desk:(d=>d?d.name+': '+d.text+(d.ok?' (fine)':' (needs him)'):undefined)(deskOf(m))})),context:buildMommoContext()};
  for(let i=0;;i++){
    let d;try{const r=await fetch(LG_FN_URL,{method:'POST',headers:await fnHeaders(),body:JSON.stringify(body)});d=await r.json();}catch(e){d={error:e.message};}
    if(!d.error||i>=1||!_isTransient(d.error))return d;
    lgStatus('The House is catching its breath…');await _sleep(12000);
  }
}
const lgErr=e=>_isTransient(e)?'The House has hit the free AI limit. Local gossip continues.':/parse/i.test(e)?'The House talked over itself. Try again.':e;
function lgStatus(t){const e=$('#lg-status');if(e)e.textContent=t||'';}
function lgComment(c,ts){const m=lgMember(c.author);return m&&c.text?{id:uid(),author:m.id,text:plain(lgClean(c.text)).slice(0,400),ts:ts||Date.now(),likes:Math.floor(Math.random()*6)}:null;}
const lgClean=s=>cleanMommoText(s);
function lgNorm(p,ts){const m=lgMember(p.author);if(!m||!p.text)return null;return{id:uid(),author:m.id,kind:LG_KIND[p.kind]!=null?p.kind:'gossip',text:plain(lgClean(p.text)).slice(0,600),ts,date:ymdLocal(new Date(ts)),likes:Math.floor(Math.random()*20),comments:(p.comments||[]).map((c,i)=>lgComment(c,ts+(i+1)*6e4*lgPick([1,2,3,5]))).filter(Boolean).slice(0,10)};}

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
  if(x.n)o.push([by(x.ex>s.lim?'criticises':'defends'),'fact','Yesterday he spent '+fmt(x.ex)+(s.lim?x.ex>s.lim?', '+fmt(x.ex-s.lim)+' over his own daily limit. Not very demure.':', under his '+fmt(s.lim)+' limit. That is a W, no cap.':'.')]);
  if(s.streak>2)o.push([by('defends'),'milestone',s.streak+' days in a row of showing up. Main character energy.']);
  o.push([by('gossips'),'gossip',(tg.safe>=0?'Tea from the wallet: '+fmt(tg.safe)+' is safe to spend today. But he is already looking at food apps.':'The budget is '+fmt(-tg.safe)+' over today. The wallet left us on read.')]);
  o.push([c.id,'fact','Fact: '+fmt(ms)+' has left his account this month across '+inYm(DB.expenses,ymNow()).length+' payments. That is one every '+Math.max(1,Math.round(new Date().getDate()*24/Math.max(1,inYm(DB.expenses,ymNow()).length)))+' hours.']);
  const st=total(DB.studyLog,q=>q.hrs);if(st)o.push([c.id,'fact','He has studied '+st.toFixed(0)+' hours in total. That is '+(st/24).toFixed(1)+' full days with no sleep.']);
  lgAdd(o.sort(()=>Math.random()-.5).slice(0,n).map(([a,k,tx],i)=>lgSay(a,k,tx,{ts:Date.now()-i*6e4})));
}
// Runs while the app is open, and once when it opens
function lgHeartbeat(){
  if(!booted||!cloudLoaded||document.hidden)return;const w=lgWorld();peopleSetup(w);lgElectionTick();houseTick();
  if(w.every&&!lgBusy&&Date.now()-(DB.lifegram.lastGen||0)>w.every*36e5)lgGenerate(false);
  else if($('#page-lifegram.active')&&lgTab==='feed'&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)&&lgVisible().length!==lgShown)lgFeed();
  if($('#page-dashboard.active'))renderStage();
}
let lgShown=0;

// ── You speak ──────────────────────────────────────────────────
const lgMentions=t=>(t.match(/@(\w+)/g)||[]).map(lgMember).filter(Boolean).map(m=>m.id);
function lgPut(t){ // questions to a member (@name) are talk, not announcements, so they are not kept
  const p=lgSay('user','userpost',t.slice(0,600),{likes:0});lgAdd([p]);
  if(!/^@/.test(t))DB.posts.unshift({id:p.id,text:t.slice(0,600),tag:'',ts:Date.now(),date:today(),likes:0,replies:[]});return p;
}
function lgWrite(){navigate('lifegram');lgSetTab('feed');$('#lg-input').focus({preventScroll:true});}
async function lgUserPost(){
  const i=$('#lg-input'),t=i.value.trim();if(!t||lgBusy)return;i.value='';
  const p=lgPut(t);saveDB();lgFeed();await lgReact(p,t,null);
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
function lgOpen(id){const p=DB.lifegram.posts.find(x=>x.id===id);p.open=p.open?0:1;lgFeed();}
// Deleting: one post, one reply, a selection or the whole feed. Every delete can be undone from the message.
function undoBar(msg,fn){toast(msg,'info');const b=document.createElement('button');b.textContent='Undo';b.onclick=()=>{fn();toast('Brought back','good');};$('#toast').appendChild(b);clearTimeout(toastT);toastT=setTimeout(()=>$('#toast').classList.remove('show'),8000);}
function lgRemove(drop,msg,forget){ // forget: he picked these posts himself, so memories let go of them too
  const old=DB.lifegram.posts||[],keep=old.filter(p=>!drop(p)),gone=old.filter(drop);if(!gone.length){toast('Nothing to delete','info');return;}
  const ids=new Set(forget?gone.map(p=>p.id):[]),mem=DB.posts.filter(p=>ids.has(p.id));DB.posts=DB.posts.filter(p=>!ids.has(p.id));
  DB.lifegram.posts=keep;saveDB();renderLifeGram();undoBar(msg||gone.length+' post'+(gone.length>1?'s':'')+' deleted',()=>{lgAdd(gone);DB.posts=[...mem,...DB.posts];saveDB();renderLifeGram();});
}
const lgDel=id=>lgRemove(p=>p.id===id,'Post deleted',1);
function lgDelReply(pid,cid){
  const p=DB.lifegram.posts.find(x=>x.id===pid),i=p.comments.findIndex(c=>c.id===cid),c=p.comments[i];p.comments.splice(i,1);saveDB();lgFeed();
  undoBar('Reply deleted',()=>{const q=DB.lifegram.posts.find(x=>x.id===pid);if(q)q.comments.splice(i,0,c);saveDB();lgFeed();});
}
let lgSel=null;
function lgSelect(on){lgSel=on?new Set():null;lgFeed();}
function lgTick(id){lgSel.has(id)?lgSel.delete(id):lgSel.add(id);lgFeed();}
function lgSelAll(){const l=lgFiltered().slice(0,50);if(lgSel.size>=l.length)lgSel.clear();else l.forEach(p=>lgSel.add(p.id));lgFeed();}
function lgSelDel(){const s=lgSel;lgSel=null;lgRemove(p=>s.has(p.id),'',1);}
function lgClear(){
  const l=DB.lifegram.posts||[],wk=Date.now()-7*864e5,n=f=>l.filter(f).length,O={all:p=>true,house:p=>p.author!=='user',old:p=>p.ts<wk,next:p=>p.ts>Date.now()};
  openEditor({title:'Clear the feed',ok:'Delete',fields:[{k:'w',label:'What should go?',type:'select',full:1,opts:[['all','Everything ('+l.length+')'],['house','Only what the House wrote ('+n(O.house)+')'],['old','Posts older than a week ('+n(O.old)+')'],['next','Posts still waiting to appear ('+n(O.next)+')']]},{type:'html',html:'<p class="text-dim text-sm">Laws, taxes, elections and members stay. You get a few seconds to undo.</p>'}],onSave:o=>{lgSel=null;lgRemove(O[o.w]);}});
}

// ── Parties and members ────────────────────────────────────────
function lgEditParty(id){
  const w=lgWorld(),p=w.parties.find(x=>x.id===id)||{color:'#c39bff',stance:'gossips'};
  openEditor({title:id?'Edit party':'New party',value:p,fields:[{k:'name',label:'Name',req:1,full:1},{k:'short',label:'Short name'},{k:'color',label:'Colour',type:'color'},{k:'motto',label:'Motto',full:1},{k:'stance',label:'What they do',type:'select',opts:[['defends','Defend you'],['criticises','Criticise you'],['gossips','Gossip about everyone'],['neutral','Stay neutral'],['advises','Give practical advice']]},{k:'aim',label:'Main job',full:1},{k:'strong',label:'Good at',full:1},{k:'weak',label:'Weak at',full:1},{k:'fight',label:'Fight inside the party',full:1}],
    del:id&&w.parties.length>1?()=>{const n=w.members.filter(m=>m.party===id).length;if(n&&!confirm(n+' member'+(n>1?'s':'')+' will move to another party. Delete this one?'))return;w.parties=w.parties.filter(x=>x.id!==id);w.members.forEach(m=>{if(m.party===id)m.party=w.parties[0].id;});delete w.pop[id];saveDB();renderLifeGram();}:null,
    onSave:o=>{o.short=(o.short||o.name.split(/\s+/).map(x=>x[0]).join('')).slice(0,5).toUpperCase();if(id)Object.assign(p,o);else{const n={id:uid(),...o};w.parties.push(n);w.pop[n.id]=40;}saveDB();renderLifeGram();}});
}
function lgEditMember(id){
  const w=lgWorld(),m=w.members.find(x=>x.id===id)||{party:w.parties[0].id,on:true};
  openEditor({title:id?'Edit '+m.name:'New member',value:m,fields:[{k:'name',label:'Name (one word, made up)',req:1},{k:'party',label:'Party',type:'select',opts:w.parties.map(p=>[p.id,p.name])},{k:'role',label:'Role',ph:'Whip, poet, spy'},{k:'face',label:'Emoji face (optional)'},{k:'persona',label:'Personality',type:'area',req:1,ph:'Speaks in cricket metaphors, secretly loyal'},{k:'desk',label:'Watches this number',type:'select',opts:[['','Nothing'],...Object.entries(DESKS).map(([k,v])=>[k,v[0]])],full:1},{k:'story',label:'Story',type:'area',rows:2,hint:'Leave these empty and the AI writes them'},{k:'wants',label:'What they want',full:1},{k:'quote',label:'What they always say',full:1},{k:'secret',label:'Secret',full:1},{k:'on',label:'Takes part in the House',type:'check'}],
    del:id&&w.members.length>2?()=>{w.members=w.members.filter(x=>x.id!==id);if(w.pm&&w.pm.id===id)w.pm=w.gov=null;if(w.election)w.election.cand=w.election.cand.filter(c=>c.id!==id);saveDB();renderLifeGram();}:null,
    onSave:o=>{o.name=o.name.replace(/[^\p{L}\p{N}_]/gu,'').slice(0,18);o.face=[...(o.face||'')].slice(0,2).join('');o.persona=o.persona.slice(0,240);const q=lgMember(o.name);if(!o.name||(q&&q.id!==id)){toast('Pick a different name','bad');return false;}
      if(id){if(o.party!==m.party)lgAdd([lgSay(id,'news','I have left the '+(lgParty(m.party)||{name:'old party'}).name+' for the '+lgParty(o.party).name+'. No further questions.')]);Object.assign(m,o);}else{w.members.push({id:o.name,...o});lgAdd([lgSay(o.name,'news','New face in the House. '+o.name+' of the '+lgParty(o.party).name+', reporting.')]);}
      saveDB();renderLifeGram();if(!o.story)memberWrite(id||o.name,true);}});
}
function lgSettings(){
  const w=lgWorld();openEditor({title:'World settings',value:{name:w.name,every:w.every,heat:w.heat,...Object.fromEntries(w.topics.map(t=>['t_'+t,true]))},fields:[{k:'name',label:'Name of your world',req:1,full:1},{k:'every',label:'New posts',type:'select',opts:LG_EVERY},{k:'heat',label:'Mood',type:'select',opts:[['gentle','Gentle'],['spicy','Spicy'],['savage','Savage']]},{type:'html',html:'<label>They talk about</label>'},...[['money','Money'],['work','Work'],['study','Study'],['gossip','Gossip about each other'],['funfact','Fun facts from the wide world'],['motivation','Motivation']].map(x=>({k:'t_'+x[0],label:x[1],type:'check'}))],
    onSave:o=>{Object.assign(w,{name:o.name,every:+o.every,heat:o.heat,topics:Object.keys(o).filter(k=>k.startsWith('t_')&&o[k]).map(k=>k.slice(2))});saveDB();renderLifeGram();}});
}

// ── Drawing it ─────────────────────────────────────────────────
function lgFace(id,s=''){if(id==='user')return`<span class="face ${s}" style="--c:var(--amber)">C</span>`;const m=lgMember(id),p=m&&lgParty(m.party);return`<span class="face ${s}" style="--c:${p?p.color:'var(--text3)'}">${m&&m.face?E(m.face):E((m?m.name:id||'?')[0])}${m&&lgWorld().pm&&lgWorld().pm.id===m.id?ico('crown','pm'):''}</span>`;}
const lgWho=id=>{if(id==='user')return'<b>You</b>';const m=lgMember(id),p=m&&lgParty(m.party);return`<b>${E(m?m.name:id)}</b>${p?` <i class="pt" style="--c:${p.color}">${E(p.short)}</i>`:''}`;};
const lgText=t=>E(plain(t)).replace(/@(\w+)/g,'<b>@$1</b>').replace(/\n/g,'<br>');
function lgPostHTML(p){
  const m=lgMember(p.author),k=LG_KIND[p.kind||p.type]||'',cs=(p.comments||[]).filter(c=>c.ts<=Date.now()||c.author==='user'),show=p.open?cs:cs.slice(0,2);
  if(lgSel)return`<label class="lp pick${lgSel.has(p.id)?' on':''}"><input type="checkbox" ${lgSel.has(p.id)?'checked':''} onchange="lgTick('${p.id}')"/><div class="lp-b"><header>${lgWho(p.author)}<span>${lfTimeAgo(p.ts)}</span></header><p>${lgText(p.text)}</p></div></label>`;
  return`<article class="lp k-${p.kind||p.type}${p.pin?' pin':''}">${lgFace(p.author)}<div class="lp-b"><header>${lgWho(p.author)}<span>${m?E(m.role)+', ':''}${lfTimeAgo(p.ts)}</span>${k?`<em>${k}</em>`:''}</header><p>${lgText(p.text)}</p>${p.mt?`<button class="btn btn-outline btn-sm mt8" onclick="mtOpen('${p.mt}')">Read the full meeting</button>`:''}
    <footer><button class="${p.me||p.userLiked?'on':''}" onclick="lgLike('${p.id}')">${ico('heart')}${p.likes||0}</button><button onclick="lgOpen('${p.id}')">${ico('message-circle')}${cs.length}</button><button class="${p.pin?'on':''}" aria-label="Pin" onclick="lgPin('${p.id}')">${ico('pin')}</button><button class="del" aria-label="Delete post" onclick="lgDel('${p.id}')">${ico('trash')}Delete</button></footer>
    ${show.length?`<div class="lp-c">${show.map(c=>`<div>${lgFace(c.author,'sm')}<div>${lgWho(c.author)}<p>${lgText(c.text)}</p><button class="${c.me?'on':''}" onclick="lgLikeComment('${p.id}','${c.id}')">${ico('heart')}${c.likes||0}</button><button class="del" aria-label="Delete reply" onclick="lgDelReply('${p.id}','${c.id}')">${ico('trash')}</button></div></div>`).join('')}${!p.open&&cs.length>2?`<button class="link" onclick="lgOpen('${p.id}')">See all ${cs.length} replies</button>`:''}</div>`:''}
    ${p.open?`<div class="lp-r"><input id="lg-reply-${p.id}" aria-label="Reply" placeholder="Reply, or @name someone" onkeydown="if(event.key==='Enter')lgReplyToPost('${p.id}')"/><button class="btn btn-amber btn-sm" onclick="lgReplyToPost('${p.id}')">Reply</button></div>`:''}</div></article>`;
}
function lgSetFilter(f){lgFilter=f;lgFeed();}
function lgFiltered(all=lgVisible()){return all.filter(p=>!lgFilter||(lgFilter==='gossip'?['gossip','news'].includes(p.kind):lgFilter==='facts'?['fact','funfact'].includes(p.kind):lgFilter==='mine'?p.author==='user':(lgMember(p.author)||{}).party===lgFilter.slice(2)));}
function lgFeed(){
  const el=$('#lg-feed');if(!el)return;const w=lgWorld(),all=lgVisible();lgShown=all.length;
  const F=[['','Everything'],['gossip','Gossip'],['facts','Facts'],['mine','My posts'],...w.parties.map(p=>['p:'+p.id,p.short])];
  $('#lg-filters').innerHTML=F.map(f=>`<button class="ql-chip ${lgFilter===f[0]?'on':''}" onclick="lgSetFilter('${f[0]}')">${E(f[1])}</button>`).join('');
  const l=lgFiltered(all);
  $('#lg-tools').innerHTML=!all.length&&!(DB.lifegram.posts||[]).length?'':lgSel?`<b>${lgSel.size} selected</b><span></span><button class="btn btn-outline btn-sm" onclick="lgSelAll()">All</button><button class="btn btn-red btn-sm" ${lgSel.size?'':'disabled'} onclick="lgSelDel()">${ico('trash')} Delete</button><button class="btn btn-outline btn-sm" onclick="lgSelect(false)">Cancel</button>`:`<span></span><button class="btn btn-outline btn-sm" onclick="lgSelect(true)">Select posts</button><button class="btn btn-outline btn-sm" onclick="lgClear()">${ico('trash')} Clear feed</button>`;$('#lg-tools').classList.toggle('picking',!!lgSel);
  el.innerHTML=l.length?l.slice(0,50).map(lgPostHTML).join(''):`<div class="empty"><h3>${lgFilter?'Nothing under this filter':'The House is waiting'}</h3><p>${lgFilter?'Try another one.':'Say something, or bring in new posts.'}</p></div>`;
  const nx=(DB.lifegram.posts||[]).filter(p=>p.ts>Date.now()).sort((a,b)=>a.ts-b.ts)[0];$('#lg-next').textContent=nx?'Next post around '+clock12(nx.ts):w.every?'':'Automatic posts are off';
}
function lgSetTab(t){lgTab=t;renderLifeGram();const b=$('#lg-tabs .on'),s=$('#lg-tabs');if(b)s.scrollLeft=b.offsetLeft-s.clientWidth/2+b.offsetWidth/2;}
function renderLifeGram(){
  if(!$('#lg-body'))return;peopleSetup(lgWorld());const w=lgWorld(),pm=lgPM(),pp=pm&&lgParty(pm.party),tp=total(w.parties,p=>w.pop[p.id])||1;
  $('#lg-head').innerHTML=`<div><h2>${E(w.name)}</h2><p>${pm?`President <b>${E(pm.name)}</b>, ${E(pp?pp.name:'')}`:w.election?'No president until the result. Voting '+(elPhase(w.election)==='campaign'?'opens in '+leftText(w.election.start-Date.now()):'closes in '+leftText(w.election.end-Date.now()))+'.':'No president yet. Schedule an election.'}</p></div><button class="btn btn-outline btn-sm" onclick="lgSettings()">World settings</button><div class="seats">${w.parties.map(p=>`<i style="flex:${w.pop[p.id]};background:${p.color}" title="${E(p.name)} ${Math.round(w.pop[p.id]/tp*100)}%"></i>`).join('')}</div><div class="seat-key">${w.parties.map(p=>`<span><i style="background:${p.color}"></i>${E(p.name)} ${Math.round(w.pop[p.id]/tp*100)}%</span>`).join('')}</div>`;
  const tk=lgVisible().slice(0,6).map(p=>(p.author==='user'?'You':(lgMember(p.author)||{name:p.author}).name)+': '+plain(p.text).slice(0,90));$('#lg-tick').innerHTML=tk.length?`<b>Live</b><div><span>${tk.map(E).join('<u></u>')}<u></u></span></div>`:'';$('#lg-tick').hidden=!tk.length;
  $$('#lg-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===lgTab));$$('#lg-body>[data-p]').forEach(x=>x.hidden=x.dataset.p!==lgTab);
  if(lgTab==='feed')lgFeed();
  if(lgTab==='meet')renderMeet();
  if(lgTab==='gov')renderGov();
  if(lgTab==='election')renderElection();
  if(lgTab==='laws')renderLaws();
  if(lgTab==='court')renderCourt();
  if(lgTab==='people')renderPeople();
}
const renderHouseCard=()=>renderDebate();
function renderHouseList(el){
  const l=lgVisible().filter(p=>p.author!=='user'&&!isPrivate(p.text)&&!/\b(debts?|lenders?|commitments?)\b/i.test(p.text)).slice(0,3);
  el.innerHTML=l.length?l.map(p=>`<button class="house-row" onclick="navigate('lifegram')">${lgFace(p.author,'sm')}<span>${lgWho(p.author)}<p>${E(p.text.length>110?p.text.slice(0,108)+'…':p.text)}</p></span></button>`).join(''):'<p class="text-dim">The House is quiet. Open it to stir things up.</p>';
}
function lgMigrate(){ // older posts used side and type
  (DB.lifegram.posts||[]).forEach(p=>{if(!p.kind)p.kind=p.type==='normal'?'gossip':(p.type||'gossip');if(p.userLiked!=null){p.me=p.userLiked;delete p.userLiked;}p.comments=p.comments||[];});
}
function initLifeGram(){lgWorld();lgMigrate();if(!DB.lifegram.posts.length&&!DB.lifegram.lastGen)lgLocal(3);clearInterval(lgTimer);lgTimer=setInterval(lgHeartbeat,60000);setTimeout(lgHeartbeat,4000);}
