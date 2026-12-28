// ═══════════════════════════════════════════════════════════════
// THE DECK — the gold money card, then facts about you and live news.
// Slides move by themselves, stop while you touch them, and can be swiped.
// ═══════════════════════════════════════════════════════════════
let dkL=[],dkI=0,dkAt=0,dkHold=false,dkKey='',dkSeen={};const DK_MS=9000;
const NEWS_FN_URL=SUPA_URL+'/functions/v1/news',NW={hyderabad:'Hyderabad',politics:'Indian politics',cricket:'Cricket',world:'World',trending:'Trending now'};

// ── Live news ──────────────────────────────────────────────────
let nw=null,nwBusy=false,nwTry=0;
try{nw=JSON.parse(localStorage.getItem('lifeos_news'));}catch(e){}
async function newsLoad(){
  if(nwBusy||document.hidden||(nw&&Date.now()-nw.got<12e5)||Date.now()-nwTry<12e4)return;nwBusy=true;nwTry=Date.now();
  try{
    const r=await fetch(NEWS_FN_URL,{method:'POST',headers:await fnHeaders(),body:'{}'}),d=await r.json();
    if(d.topics){nw={got:Date.now(),topics:d.topics};try{localStorage.setItem('lifeos_news',JSON.stringify(nw));}catch(e){}renderDeck();}
  }catch(e){console.warn('News skipped:',e.message);}
  nwBusy=false;
}
const safeUrl=u=>/^https:\/\/[^\s"'<>\\()]+$/.test(u||'')?u:'';
function newsSlides(){
  if(!nw||Date.now()-nw.got>864e5)return[];
  return Object.entries(NW).map(([k,name])=>{
    const l=(nw.topics[k]||[]).filter(x=>x&&x.t&&safeUrl(x.u));if(!l.length)return null;const n=(dkSeen['n:'+k]||0)%l.length,o=[...l.slice(n),...l.slice(0,n)].slice(0,3);
    return{id:'n:'+k,news:o,k:name};
  }).filter(Boolean);
}

// ── Facts, all counted here from your own records ──────────────
const milestone=n=>n===10||n===25||n===50||n===75||(n>=100&&n%50===0);
const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
const lowName=s=>{s=mask(s).trim();return /[A-Z].*[A-Z]/.test(s)?s:s.toLowerCase();};
const capF=s=>s.charAt(0).toUpperCase()+s.slice(1);
function habitItems(){ // everything bought again and again, oldest first
  const g={};DB.expenses.forEach(e=>{if(!e.date||e.date>today()||e.auto||e.fund||!e.desc||lkLoan(e))return;const k=lkKey(e.desc);if(k.length<3)return;(g[k]=g[k]||{what:e.desc.replace(/\s+-\s+.*$/,''),l:[]}).l.push(e);});
  return Object.values(g).filter(x=>x.l.length>=4).map(x=>{x.l.sort((a,b)=>a.date.localeCompare(b.date));x.n=x.l.length;x.last=x.l[x.n-1];x.what=lowName(x.what);return x;}).sort((a,b)=>b.n-a.n);
}
function moneyFacts(){
  const o=[],t=today(),add=(w,f)=>o.push({w,...f}),H=habitItems(),ix=dayIndex(),logged=Object.keys(ix).filter(d=>ix[d].n&&d<=t).sort(),fin="navigate('finance')";
  H.forEach(x=>{
    const since=daysBetween(x.last.date,t),gap=daysBetween(x.l[0].date,x.last.date)/(x.n-1);
    if(milestone(x.n)&&since<=1)add(10,{id:'j:'+x.what,k:'Milestone',c:'rani',big:nth(x.n),h:`That was your ${nth(x.n)} ${x.what}`,sub:'First one logged '+qlDay(x.l[0].date)+'. '+fmt(total(x.l))+' in total so far.'});
    else if(milestone(x.n+1)&&since<=30)add(9,{id:'j:'+x.what,k:'Do not jinx it',c:'rani',big:nth(x.n+1),h:`Have ${x.what} today and it will be the ${nth(x.n+1)} time`,sub:x.n+' so far, '+fmt(total(x.l))+' in total.'});
    // "days without" only counts if he was actually logging in that time
    const lg=logged.filter(d=>d>x.last.date).length;
    if(x.n>=6&&since>=Math.max(6,gap*2.5)&&since<=90&&lg>=since*.6)add(8,{id:'s:'+x.what,k:'Jinx watch',c:'violet',big:since+' days',h:`${since} days without ${x.what}`,sub:'You used to have it every '+Math.max(1,Math.round(gap))+' day'+(gap>=1.5?'s':'')+'. Say it out loud and you break the streak.'});
    const p=x.l.slice(0,-1),avg=total(p)/p.length,d=(x.last.amount-avg)/avg;
    if(since<=14&&Math.abs(d)>=.2&&Math.abs(x.last.amount-avg)>=5)add(6+Math.min(1,Math.abs(d)),{id:'p:'+x.what,k:'Price memory',c:'teal',big:fmt(x.last.amount),h:`Your last ${x.what} cost ${d>0?'more':'less'} than usual`,sub:'You normally pay about '+fmt(Math.round(avg))+'. Cheapest ever was '+fmt(Math.min(...x.l.map(e=>e.amount)))+'.',money:1});
  });
  const top=H.find(x=>x.last.date>=dayAt(t,-120)&&!o.some(f=>f.w>=9&&f.id==='j:'+x.what));
  if(top){const nx=[10,25,50,75,100].find(m=>m>top.n)||Math.ceil((top.n+1)/50)*50;add(5,{id:'top',k:'Your signature order',c:'rani',big:top.n+' times',h:capF(top.what)+' is what you buy most',sub:fmt(total(top.l))+' in total. '+(nx-top.n)+' more to reach number '+nx+'.'});}
  const wd=Array.from({length:7},()=>[0,0]);logged.filter(d=>d>=dayAt(t,-120)&&d<t).forEach(d=>{const i=new Date(d+'T12:00').getDay();wd[i][0]+=ix[d].ex;wd[i][1]++;});
  const wa=wd.map((x,i)=>[x[1]?x[0]/x[1]:0,i,x[1]]).filter(x=>x[2]>=3).sort((a,b)=>b[0]-a[0]);
  if(wa.length>=5)add(4,{id:'wd',k:'Pattern spotted',c:'indigo',big:DAYS7[wa[0][1]],h:'is the day your money runs',sub:fmt(Math.round(wa[0][0]))+' on average. '+DAYS7[wa[wa.length-1][1]]+' is the calm one, '+fmt(Math.round(wa[wa.length-1][0]))+'.',money:1});
  const lm=ymAdd(ymNow(),-1),dd=t.slice(8),lastL=DB.expenses.filter(e=>e.date&&e.date.startsWith(lm)&&e.date.slice(8)<=dd&&!lkLoan(e)),nowL=DB.expenses.filter(e=>e.date&&e.date.startsWith(ymNow())&&e.date<=t&&!lkLoan(e));
  if(new Set(lastL.map(e=>e.date)).size>=5&&nowL.length){const a=total(lastL),b=total(nowL);add(5.5,{id:'ghost',k:'Race against last month',c:b<=a?'teal':'rani',big:fmt(Math.round(Math.abs(a-b))),h:b<=a?'You are beating last month’s Charan':'Last month’s Charan is ahead of you',sub:'By this date you had spent '+fmt(Math.round(a))+' then and '+fmt(Math.round(b))+' now.',money:1});}
  const y=[365,180,90,30].map(n=>[n,dayAt(t,-n)]).find(([n,d])=>ix[d]&&ix[d].n);
  if(y){const l=DB.expenses.filter(e=>e.date===y[1]&&!lkLoan(e)).sort((a,b)=>b.amount-a.amount);if(l.length)add(5,{id:'mem',k:'On this day',c:'violet',big:y[0]===365?'A year ago':y[0]+' days ago',h:'You spent '+fmt(total(l))+' on '+l.length+' thing'+(l.length>1?'s':''),sub:'The biggest was '+lowName(l[0].desc||l[0].cat)+', '+fmt(l[0].amount)+'.',b:'Open that day',go:`openDay('${y[1]}')`,money:1});}
  if(logged.length>=20)add(2,{id:'all',k:'Since day one',c:'indigo',big:DB.expenses.length.toLocaleString('en-IN'),h:'expenses in your book',sub:'The first one is from '+qlDay(logged[0])+(logged[0].slice(0,4)!==t.slice(0,4)?' '+logged[0].slice(0,4):'')+'.'});
  return o.map(x=>({b:'Open spending',go:fin,...x})).sort((a,b)=>b.w-a.w);
}
function officeFacts(){
  const t=today(),A=Object.entries(DB.corpAttendance).filter(([d,v])=>d<=t).map(([d,v])=>({d,t:attType(v),m:attMins(v),in:v&&v.in,out:v&&v.out})),o=[],W=A.filter(x=>x.t==='wfo').sort((a,b)=>a.d.localeCompare(b.d)),M=W.filter(x=>x.m>0),add=(w,f)=>o.push({w,k:'Office hours',c:'indigo',b:'Open office hours',go:"navigate('corporate')",...f});if(W.length<3)return o;
  const mins=total(M,x=>x.m),long=M.slice().sort((a,b)=>b.m-a.m)[0],ins=W.filter(x=>x.in).map(x=>[toMin(x.in),x.d]).sort((a,b)=>a[0]-b[0]),n=W.length;
  if(milestone(n+1))add(9,{id:'o:next',big:nth(n+1),h:'Your next office day is number '+(n+1),sub:'You have already been there '+n+' times.'});
  if(mins)add(6,{id:'o:all',big:(mins/1440).toFixed(1)+' days',h:'of your life inside the office',sub:Math.round(mins/60).toLocaleString('en-IN')+' hours over '+M.length+' office days.'});
  if(long)add(5,{id:'o:long',big:hm(long.m),h:'was your longest office day',sub:qlDay(long.d)+'. Your usual day is '+hm(mins/M.length)+'.'});
  if(ins.length>=5){const av=total(ins,x=>x[0])/ins.length;add(5.5,{id:'o:in',big:ampm(av),h:'is when you usually walk in',sub:'Earliest ever: '+ampm(ins[0][0])+' on '+qlDay(ins[0][1])+'. Latest: '+ampm(ins[ins.length-1][0])+'.'});}
  const by=[1,2,3,4,5].map(i=>[W.filter(x=>x.d>=dayAt(t,-180)&&new Date(x.d+'T12:00').getDay()===i).length,DAYS7[i]]).sort((a,b)=>b[0]-a[0]);
  if(by[0][0]>=4&&by[0][0]>by[1][0])add(4,{id:'o:wd',big:by[0][1],h:'is your favourite office day',sub:by[0][0]+' visits in six months. '+by[4][1]+' comes last with '+by[4][0]+'.'});
  return o.sort((a,b)=>b.w-a.w);
}
// Mommo writes one line a day from facts counted above. A line with a number that is not in them is thrown away.
let mfBusy=false;const mfKey=()=>'mommo_fact_'+today();
async function mommoFact(){
  if(mfBusy||document.hidden||localStorage.getItem(mfKey()))return;const L=[...moneyFacts().slice(0,6),...officeFacts().slice(0,3)].map(f=>f.big+' '+f.h+'. '+f.sub);if(L.length<3)return;mfBusy=true;
  try{
    const a=mask(await qlAsk('These facts about me are already checked:\n'+L.join('\n')+'\n\nPick the funniest or most surprising one, or join two of them. Write it as one playful sentence of at most 22 words, in easy English with a light Gen Z touch. Use only numbers that are written above. No greeting, no quotes.',{})).split('\n')[0].trim();
    const N=s=>(s.replace(/,(?=\d)/g,'').match(/\d+(\.\d+)?/g)||[]),ok=new Set(N(L.join(' ')));
    localStorage.setItem(mfKey(),a.length>12&&a.length<200&&N(a).every(x=>ok.has(x))?a:'-');renderDeck();
  }catch(e){console.warn('Mommo fact skipped:',e.message);}
}

// ── Slides ─────────────────────────────────────────────────────
function deckList(){
  const m=moneyFacts(),of=officeFacts(),N=newsSlides(),slot=Math.floor(Date.now()/72e5),o=[];let mf='';try{mf=localStorage.getItem(mfKey())||'';}catch(e){}
  // the strongest fact always shows, the others take turns every two hours
  const rest=m.slice(1),turn=rest.length?[0,1,2].map(i=>rest[(slot+i)%rest.length]).filter((x,i,a)=>a.indexOf(x)===i):[],F=[m[0],of.length&&of[slot%of.length],mf.length>1&&{id:'mf',k:'Mommo’s fact',c:'violet',h:mf,b:'Ask Mommo',go:"navigate('mommo')",long:1},...turn].filter(Boolean);
  for(let i=0;i<Math.max(N.length,F.length);i++){if(N[i])o.push(N[i]);if(F[i])o.push(F[i]);}return o;
}
function deckHTML(s){
  if(s.news){const[a,...r]=s.news,img=safeUrl(a.img),ln=(x,c)=>`<a class="${c}" href="${E(safeUrl(x.u))}" target="_blank" rel="noopener noreferrer"><b>${E(x.t)}</b><small>${E(x.s)}, ${lfTimeAgo(x.at)}</small></a>`;
    return`<article class="dk dk-n${img?'':' plain'}" aria-label="${E(s.k)}">${img?`<img src="${E(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add('plain');this.remove()"/>`:''}<div class="dk-k">${E(s.k)}</div><div class="dk-news">${ln(a,'lead')}${r.map(x=>ln(x,'more')).join('')}</div></article>`;}
  return`<article class="dk dk-f c-${s.c}${s.long?' long':''}" aria-label="${E(s.k)}"><div class="dk-k">${E(s.k)}</div><div>${s.big?`<div class="dk-big ${s.money?'money':''}${String(s.big).length>8?' s':''}">${E(s.big)}</div>`:''}<h2>${E(s.h)}</h2>${s.sub?`<p class="${/₹/.test(s.sub)?'money':''}">${E(s.sub)}</p>`:''}</div><button class="link" onclick="${E(s.go)}">${E(s.b)}</button></article>`;
}
function renderDeck(){
  const el=$('#dk-more');if(!el)return;newsLoad();let l=[];try{l=deckList();}catch(e){console.warn('deck',e);}
  const key=JSON.stringify(l)+(nw?Math.floor(Date.now()/6e5):'');if(key===dkKey)return;const cur=dkI&&dkL[dkI-1]&&dkL[dkI-1].id;dkKey=key;dkL=l;el.innerHTML=l.map(deckHTML).join('');
  const i=cur?l.findIndex(x=>x.id===cur)+1:0;deckGo(i,true);
}
function deckGo(i,now){
  const tr=$('#dk-track'),n=dkL.length+1;if(!tr)return;const old=dkI;dkI=(i+n)%n;dkAt=performance.now();
  if(old!==dkI&&dkL[old-1]&&dkL[old-1].news){const id=dkL[old-1].id;dkSeen[id]=(dkSeen[id]||0)+1;}   // next time round, another headline leads
  tr.scrollTo({left:dkI*tr.clientWidth,behavior:now||calm()||Math.abs(old-dkI)>1?'instant':'smooth'});deckMark();
}
function deckMark(){
  [...$$('#dk-track .ql-hero,#dk-track .dk')].forEach((e,i)=>e.inert=i!==dkI);
  $('#dk-dots').innerHTML=Array.from({length:dkL.length+1},(_,i)=>`<button aria-label="Card ${i+1} of ${dkL.length+1}" class="${i===dkI?'on':''}" onclick="deckGo(${i})"></button>`).join('');
}
function mountDeck(hero){
  const d=document.createElement('section');d.id='deck';d.setAttribute('aria-roledescription','carousel');d.setAttribute('aria-label','Money, facts and news');d.innerHTML='<div id="dk-track"></div><div id="dk-dots"></div>';
  const tr=d.firstChild,m=document.createElement('div');m.id='dk-more';tr.append(hero,m);let st=0;
  tr.addEventListener('scroll',()=>{clearTimeout(st);st=setTimeout(()=>{const i=Math.round(tr.scrollLeft/(tr.clientWidth||1));if(i!==dkI&&tr.clientWidth){const o=dkL[dkI-1];if(o&&o.news)dkSeen[o.id]=(dkSeen[o.id]||0)+1;dkI=i;dkAt=performance.now();deckMark();}},90);},{passive:true});
  d.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')dkHold=true;});d.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')dkHold=false;});
  d.addEventListener('touchstart',()=>dkHold=true,{passive:true});['touchend','touchcancel'].forEach(k=>d.addEventListener(k,()=>{dkHold=false;dkAt=performance.now();},{passive:true}));
  new ResizeObserver(()=>{if(tr.clientWidth)tr.scrollTo({left:dkI*tr.clientWidth,behavior:'instant'});}).observe(tr);
  setInterval(()=>{
    if(document.hidden||!$('#page-dashboard.active'))return;
    if(dkHold||d.contains(document.activeElement)&&document.activeElement.matches(':focus-visible')||$('#modal-overlay.open,#ql-overlay.open')){dkAt=performance.now();return;}
    if(dkL.length&&!calm()&&performance.now()-dkAt>DK_MS){if(dkI===dkL.length){deckGo(0);dkKey='';renderDeck();}else deckGo(dkI+1);}
  },500);
  setInterval(newsLoad,3e5);setTimeout(mommoFact,9000);
  return d;
}
