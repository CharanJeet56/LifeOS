// ═══════════════════════════════════════════════════════════════
// MEMORIES — the same day in your past
// Reads office times, announcements, money, tasks and study. Hard days stay quiet.
// ═══════════════════════════════════════════════════════════════
const MEM_HARD=/\b(tough|sad|cry|cried|crying|lost|loss|hurt|alone|fight|fought|broke ?up|breakup|sorry|relationship|health|hospital\w*|medic\w*|check ?up|doctor|lab test\w*|pain|stress\w*|worst|regret)\b/i;
const memBack=(t,m)=>{const[y,mo,d]=t.split('-').map(Number),a=new Date(y,mo-1-m,1,12),n=new Date(a.getFullYear(),a.getMonth()+1,0).getDate();return d>n?'':ymdLocal(new Date(a.getFullYear(),a.getMonth(),d,12));};
// Everything worth remembering about one day, the best line first
function memLines(d){
  const o=[],add=(w,icn,h,x={})=>o.push({w,icn,h,...x}),v=DB.corpAttendance[d],ty=attType(v),m=attMins(v),name=s=>lowName(s);
  DB.posts.filter(p=>p.date===d&&!p.archived&&!p.private&&p.text&&p.tag!=='loss'&&!isPrivate(p.text)&&!MEM_HARD.test(p.text)&&!REAL.test(p.text)).slice(0,2).forEach(p=>{const s=plain(p.text).replace(/\s+/g,' ').trim();add(9,'bookmark','You wrote: “'+(s.length>110?s.slice(0,108).replace(/\s\S*$/,'')+'…':s)+'”');});
  if(v&&v.in&&v.out){const i=toMin(v.in);add(i<480||i>=720||m>=660?8.5:6,'building-2','You walked into office at '+ampm(i)+' and left at '+ampm(toMin(v.out)),{in:i,out:toMin(v.out),m});}
  else if(ty==='wfo'&&m)add(5.5,'building-2','You spent '+hm(m)+' in office');else if(ty==='wfo')add(3,'building-2','It was an office day');
  else if(ty==='wfh')add(1.5,'building-2','You worked from home');else if(ty==='leave'&&!m)add(2,'building-2','You took the day off');else if(ty==='holiday')add(2.5,'building-2','It was a holiday'+(v.note&&!isPrivate(v.note)?': '+v.note:''));
  const inc=DB.income.filter(i=>i.date===d),tc=inc.filter(i=>i.type==='teaching');
  if(tc.length)add(7.5,'graduation-cap','Teaching brought you '+fmt(total(tc)),{money:1});
  if(inc.some(i=>i.type==='salary'&&/salary|sal\b/i.test(i.note||'')))add(7,'wallet','It was salary day');
  const ex=DB.expenses.filter(e=>e.date===d&&!e.fund&&!lkLoan(e)&&e.cat!=='EMI'&&!isPrivate(e.desc)&&!isPrivate(e.cat)&&e.cat!=='Health'&&!MEM_HARD.test(e.desc)).sort((a,b)=>b.amount-a.amount);
  if(ex.length>25)add(7,'wallet','You logged '+ex.length+' expenses in one go');
  else if(ex.length){const b=ex[0];add(b.amount>=2000?7.2:4,'wallet',(ex.length>1?'You spent '+fmt(total(ex))+' on '+ex.length+' things. The biggest was ':'You spent '+fmt(b.amount)+' on ')+name(b.desc||b.cat)+(ex.length>1?', '+fmt(b.amount):''),{money:1});}
  const tk=DB.tasks.filter(x=>x.done&&x.doneDate===d&&!isPrivate(x.title)&&!MEM_HARD.test(x.title));if(tk.length)add(5,'list-checks','You finished “'+plain(tk[0].title)+'”'+(tk.length>1?' and '+(tk.length-1)+' more':''));
  const st=DB.studyLog.filter(s=>s.date===d),hrs=total(st,s=>s.hrs);if(hrs)add(hrs>=5?6.5:4.5,'graduation-cap','You studied '+plain(st[0].topic)+(st.length>1?' and more':'')+' for '+hrs+'h');
  return o.sort((a,b)=>b.w-a.w);
}
function memoryLane(t=today()){
  const o=[],yr=+t.slice(0,4),first=[...Object.keys(DB.corpAttendance),...DB.expenses.map(e=>e.date||'9'),...DB.posts.map(p=>p.date||'9')].sort()[0]||t;
  for(let y=1;yr-y>=+first.slice(0,4);y++){
    const d=memBack(t,y*12),ago=y===1?'A year ago':y+' years ago';let hit=d&&memLines(d),on=d;
    // Nothing that day, maybe a Sunday. Look a little to each side.
    if(!hit||!hit.length){on='';for(const k of[-1,1,-2,2,-3,3]){const x=dayAt(d||dayAt(t,-365*y),k),l=memLines(x);if(l.length&&l[0].w>2.5){hit=l;on=x;break;}}}
    if(on&&hit&&hit.length)o.push({d:on,ago:on===d?ago+' today':'This week, '+ago.toLowerCase(),l:hit,year:y});
  }
  [[6,'Six months ago'],[3,'Three months ago'],[1,'A month ago']].forEach(([n,ago])=>{const d=memBack(t,n),l=d&&d>=first?memLines(d):[];if(l.length)o.push({d,ago,l});});
  return o;
}
const memDate=d=>new Date(d+'T12:00').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
function memClock(x){ // the office day drawn from 6 am to 2 am
  if(x.in==null)return'';const lo=360,hi=1560,P=v=>Math.max(0,Math.min(100,(v-lo)/(hi-lo)*100)),out=x.out<x.in?x.out+1440:x.out,v=DB.corpAttendance[today()],now=v&&v.in?toMin(v.in):DB.shift&&DB.shift.date===today()?toMin(clock(DB.shift.start)):null,df=now==null?0:now-x.in;
  return`<div class="ml-c" aria-hidden="true"><div><i style="left:${P(x.in)}%;width:${Math.max(2,P(out)-P(x.in))}%"><b>${hm(x.m||out-x.in)}</b></i>${now!=null?`<u style="left:${P(now)}%"></u>`:''}</div><p><span>6 am</span><span>noon</span><span>6 pm</span><span>midnight</span></p></div>${now!=null?`<p class="text-dim text-sm">${Math.abs(df)<5?'Today you came at almost the same time.':'Today you came '+hm(Math.abs(df))+(df<0?' earlier.':' later.')}</p>`:''}`;
}
function renderMemories(){
  const el=$('#d-memory');if(!el)return;const L=memoryLane();if(!L.length){el.innerHTML='<p class="text-dim">Memories appear here as your history grows.</p>';return;}
  const a=L[0],h=a.l[0],c=a.l.find(x=>x.in!=null);
  el.innerHTML=`<div class="ml"><article><p class="ml-k">${E(a.ago)}</p><h3 class="${h.money?'money':''}">${E(mask(h.h))}</h3><p class="text-dim">${memDate(a.d)}</p>${c?memClock(c):''}${a.l.length>1?`<ul>${a.l.slice(1,4).map(x=>`<li>${ico(x.icn)}<span class="${x.money?'money':''}">${E(mask(x.h))}</span></li>`).join('')}</ul>`:''}<button class="btn btn-outline btn-sm" onclick="openDay('${a.d}')">Open that day</button></article>${L.length>1?`<div>${L.slice(1,5).map(x=>`<button class="mem" onclick="openDay('${x.d}')"><em>${E(x.ago)}</em><span class="${x.l[0].money?'money':''}">${E(mask(x.l[0].h))}</span></button>`).join('')}</div>`:''}</div>`;
}
function memStory(){const a=memoryLane().find(x=>x.year);if(!a)return null;const h=a.l[0],b=a.l[1];return{k:'On this day',h:a.ago+': '+h.h.charAt(0).toLowerCase()+h.h.slice(1),sub:b?b.h:memDate(a.d),b:'Open that day',go:`openDay('${a.d}')`,money:!!(h.money||(b&&b.money))};}
