// ═══════════════════════════════════════════════════════════════
// HOURS — LifeGram watches when you leave the office
//
// Two long days in a row: the health minister warns you.
// Three: people protest, and the minister takes you to court.
// The court orders you to go home on time for two office days. Only breaking that order costs a fine.
// ═══════════════════════════════════════════════════════════════
const HR='hours',HR_RUN=3,HR_NEED=2,HR_FRESH=4;
function hrCfg(w=lgWorld()){const h=w.hours=w.hours||{};if(!h.lim)h.lim=600;if(h.on==null)h.on=true;h.done=h.done||{};return h;}
const hrMinister=()=>(lgActive().find(m=>m.desk==='hours')||lgMember(lgFrom('advises'))||lgActive()[0]).id;
const hrFreeDay=(d,v)=>{const t=attType(v);return !attMins(v)&&(t==='holiday'||(!t&&new Date(d+'T12:00').getDay()%6===0));};
// Every run of long office days. Weekends and holidays do not break a run. A short day, a home day or a leave does.
function hrRuns(lim=hrCfg().lim){
  const A=DB.corpAttendance,t=today(),ks=Object.keys(A).filter(d=>d<=t).sort(),o=[];if(!ks.length)return o;let r=[];const end=()=>{if(r.length)o.push(r);r=[];};
  for(let d=ks[0],i=0;d<=t&&i<2000;d=dayAt(d,1),i++){const v=A[d];if(attMins(v)>=lim)r.push(d);else if(d===t||hrFreeDay(d,v))continue;else end();}
  const now=r;end();o.now=now.length&&daysBetween(now[now.length-1],t)<=HR_FRESH?now:[];return o;
}
const hrCase=()=>lgWorld().cases.find(c=>c.law===HR&&c.st!=='closed');
const hrPost=(key,author,kind,text,cs=[])=>lgAdd([lgSay(author,kind,text,{id:'hrs:'+key,comments:cs.map(([a,x])=>lgComment({author:a,text:x})).filter(Boolean)})]);
const hrList=l=>l.map(d=>hm(attMins(DB.corpAttendance[d]))).join(', ').replace(/, ([^,]*)$/,' and $1');
function hrLeaveBy(){ // one hour before the limit, counted from today’s arrival or the usual one
  const A=DB.corpAttendance,v=A[today()],ins=Object.keys(A).filter(d=>d<today()&&attType(A[d])==='wfo'&&A[d].in).sort().slice(-10).map(d=>toMin(A[d].in));
  const at=DB.shift&&DB.shift.type==='wfo'&&DB.shift.date===today()?toMin(clock(DB.shift.start)):v&&v.in?toMin(v.in):ins.length?total(ins,x=>x)/ins.length:600;
  return ampm(Math.min(1435,Math.round((at+hrCfg().lim-60)/5)*5));
}
function hrOpen(run){
  const w=lgWorld(),at=hrMinister(),df=lgRole('Strategist','defends',[at]),jd=(lgActive().find(m=>m.role==='Judge'&&![at,df].includes(m.id))||{id:lgRole('Chai seller','neutral',[at,df])}).id;
  w.cases=[{id:'hr-'+run[0],law:HR,text:'Go home before '+hm(hrCfg(w).lim),days:run.slice(),list:hrList(run),at:today(),by:dayAt(today(),COURT_DAYS),st:'plea',n:w.cases.filter(c=>c.law===HR&&c.verdict==='guilty').length,attacker:at,defender:df,judge:jd},...w.cases.filter(c=>c.id!=='hr-'+run[0])].slice(0,40);
}
const HR_PLEAS=['Production issue, nobody else could fix it','I was asked to stay back','I lost track of time','I came early that day'];
function hrTrial(c){
  if(REAL.test(c.plea||''))return localTrial(c);
  return{attack:'Look at the clock. '+c.list+'. That is not a job, that is a hostage situation.',defence:c.plea?'He was carrying the work, not hiding from home. Give him a way out, not a fine.':'He did not come today. He is probably still in the office.',verdict:'warning',words:'No fine today. But this court orders you to go home on time. Work will still be there tomorrow.'};
}
function hrVerdict(c){ // called by courtTrial once the speeches are in
  if(c.verdict==='free'){c.fine=0;c.st='result';c.until=dayAt(today(),COURT_DAYS);return;}
  c.verdict='order';c.fine=0;c.st='order';c.from=today();c.ok=[];
  hrPost(c.id+':order',lgReporter(),'news','Court order: leave office before '+hm(hrCfg().lim)+' on your next '+HR_NEED+' office days. The judge is watching the clock.',[[c.attacker,'Finally. Bag packed, lights off, bye.'],[c.defender,'He can do this. Trust.']]);
}
function hrTick(w){
  const h=hrCfg(w);if(!h.on||!lgActive().length)return false;let ch=false;const t=today(),A=DB.corpAttendance,R=hrRuns(h.lim),run=R.now,n=run.length,c=w.cases.find(x=>x.law===HR&&x.st!=='closed');
  // The days were corrected later, so there is nothing left to judge
  if(c&&c.st==='plea'&&c.days.filter(d=>attMins(A[d])>=h.lim).length<HR_RUN){c.st='closed';c.end=t;c.verdict='free';c.how='dropped';ch=true;}
  if(c&&c.st==='order'){
    const last=c.days[c.days.length-1],ds=Object.keys(A).filter(d=>d>=c.from&&d>last&&d<=t&&attMins(A[d])>0).sort(),bad=ds.find(d=>attMins(A[d])>=h.lim),ok=ds.filter(d=>d<t&&attMins(A[d])<h.lim&&attType(A[d])==='wfo');
    if(bad&&ok.filter(d=>d<bad).length<HR_NEED){c.verdict='guilty';c.fine=fineFor(c);c.st='verdict';c.until=dayAt(t,COURT_DAYS);c.broke=bad;c.words='One simple order: go home. You stayed '+hm(attMins(A[bad]))+'. Now there is a fine.';hrPost(c.id+':broke',lgReporter(),'news','He broke the court order. '+hm(attMins(A[bad]))+' in office on '+qlDay(bad).toLowerCase()+'. Fine: '+fmt(c.fine)+'.',[[c.attacker,'I asked nicely. That was the last time.']]);ch=true;}
    else if(ok.length>=HR_NEED||daysBetween(c.from,t)>21){c.st='closed';c.end=t;c.how=ok.length>=HR_NEED?'home':'over';c.ok=ok;ch=true;if(c.how==='home'){const pm=lgPM();if(pm)lgPop(pm.party,5);hrPost(c.id+':home',c.judge,'milestone','He went home on time, '+HR_NEED+' office days in a row. Case closed. Respect.',[[c.attacker,'Proud of you. Now sleep.']]);toast('You followed the court order. Case closed.','good');}}
    else if((c.ok||[]).length!==ok.length){c.ok=ok;ch=true;}
  }
  if(h.live&&!n){const k=h.live;h.live=null;const pm=lgPM();if(pm)lgPop(pm.party,3);hrPost(k+':over',protestLead(protestTeam()),'news','Protest over. He finally had a normal day. We are also going home.');ch=true;}
  const key=run[0],st=h.done[key]||0;
  if(n>=2&&st<2&&n<HR_RUN){h.done[key]=2;hrPost(key+':2',hrMinister(),'news','Health ministry notice. '+hrList(run)+' in office, two days in a row. One more long day and people will come out on the street.');ch=true;}
  if(n>=HR_RUN&&st<HR_RUN&&!isQuiet()){
    h.done[key]=HR_RUN;h.live=key;protestHit(6);const mi=hrMinister();
    hrPost(key+':3',protestLead(protestTeam()),'controversial','WE ARE OUTSIDE THE OFFICE. '+n+' long days in a row: '+hrList(run)+'. Let him go home!',[[mi,'I am filing a case. Somebody has to protect him from himself.'],[lgFrom('gossips'),'The security guard knows his lunch order now.']]);
    if(!w.cases.some(x=>x.law===HR&&x.st!=='closed'))hrOpen(run);ch=true;
  }else if(n>=5&&st>=HR_RUN&&st<5){h.done[key]=5;protestHit(4);hrPost(key+':5',protestLead(protestTeam()),'controversial','Day '+n+'. His chair has started paying rent. Still outside, still shouting.');ch=true;}
  const ks=Object.keys(h.done).sort();if(ks.length>20)ks.slice(0,-20).forEach(k=>delete h.done[k]);
  return ch;
}
// ── What you see ───────────────────────────────────────────────
function hrBanner(){
  const h=hrCfg();if(!h.on||!h.live)return'';const n=hrRuns(h.lim).now.length;if(n<HR_RUN)return'';const S=['GO HOME',hm(h.lim).toUpperCase()+' IS ENOUGH',n+' LONG DAYS','DINNER IS COLD','LOG OFF'];
  return`<section class="card protest" style="--c:${protestTeam().color}"><div class="signs" aria-hidden="true">${S.map((s,i)=>`<i style="--n:${i}">${E(s)}</i>`).join('')}</div><h2>People are outside your office</h2><p>${n} office days in a row of ${hm(h.lim)} or more. One normal day ends this protest. Today, try to leave by ${hrLeaveBy()}.</p></section>`;
}
function hrOrderHTML(c){
  const k=(c.ok||[]).length;return`<div class="verdict order"><b>Go home</b><span>Leave before <strong>${hm(hrCfg().lim)}</strong> on your next ${HR_NEED} office days. ${k} of ${HR_NEED} done. On an office day, leaving by ${hrLeaveBy()} is safe.</span></div><div class="hw-dots" aria-hidden="true">${Array.from({length:HR_NEED},(_,i)=>`<i class="${i<k?'on':''}"></i>`).join('')}</div><p class="text-dim text-sm">Home days and leave are fine. If you stay late again before this is done, there is a small fine.</p>`;
}
function hrWatch(){
  const h=hrCfg(),A=DB.corpAttendance,R=hrRuns(h.lim),n=R.now.length,l=Object.keys(A).filter(d=>d<=today()&&attMins(A[d])>0).sort().slice(-10),mx=Math.max(h.lim*1.25,...l.map(d=>attMins(A[d]))),past=R.filter(r=>r.length>=HR_RUN),best=past.slice().sort((a,b)=>b.length-a.length)[0];
  const say=!h.on?'The watch is off.':n>=HR_RUN?n+' long days in a row. People are outside.':n===2?'Two long days in a row. One more and people protest.':n===1?'One long day. Go home on time next and nobody will say a word.':'No long run right now. The ministry is sleeping peacefully.';
  return`<section class="card hw"><div class="dash-head"><h2>Office hours watch</h2><button class="link" onclick="hrEdit()">Change</button></div><p>${say}</p>${h.on&&l.length?`<div class="hw-b" role="img" aria-label="Last ${l.length} office days: ${E(l.map(d=>qlDay(d)+' '+hm(attMins(A[d]))).join(', '))}"><em style="top:calc((100% - 22px)*${1-h.lim/mx})">${hm(h.lim)}</em>${l.map(d=>`<span class="${attMins(A[d])>=h.lim?'long':''}"><i style="height:${attMins(A[d])/mx*100}%"></i><small>${+d.slice(8)}</small></span>`).join('')}</div>`:''}
    ${h.on&&past.length?`<p class="text-dim text-sm mt8">By this rule, people would have protested ${past.length} time${past.length>1?'s':''} since ${ymName(Object.keys(A).sort()[0].slice(0,7))}. The longest run was ${best.length} long days, from ${qlDay(best[0]).replace(/^\w+, /,'')} to ${qlDay(best[best.length-1]).replace(/^\w+, /,'')}.</p>`:''}</section>`;
}
function hrEdit(){
  const h=hrCfg();openEditor({title:'Office hours watch',value:{on:h.on?'1':'0',lim:+(h.lim/60).toFixed(2)},fields:[{k:'on',label:'Watch my hours',type:'select',opts:[['1','Yes, drag me home'],['0','No, leave me alone']],full:1},{k:'lim',label:'A long day is this many hours',type:'number',full:1,hint:'Three long office days in a row bring the protest.'}],onSave:o=>{
    const x=parseFloat(o.lim);if(!(x>=6&&x<=16)){toast('Pick between 6 and 16 hours','bad');return false;}
    const h=hrCfg();h.on=o.on==='1';h.lim=Math.round(x*60);if(!h.on){h.live=null;lgWorld().cases.filter(c=>c.law===HR&&['plea','order'].includes(c.st)).forEach(c=>{c.st='closed';c.end=today();c.verdict='free';c.how='dropped';});}
    // Runs from before this change are history, so they do not start a new case
    else{const r=hrRuns(h.lim).now;if(r.length>=2&&!h.done[r[0]])h.done[r[0]]=Math.min(r.length,5);}
    saveDB();renderLifeGram();}});
}
