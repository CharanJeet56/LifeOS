// ═══════════════════════════════════════════════════════════════
// THE COURT — a living palace on a lake that follows the real clock.
// Windows light up as quests are done, and lanterns rise when you win.
// ═══════════════════════════════════════════════════════════════
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches||(DB.settings.look||{}).motion==='calm';
const Scene=(()=>{
  let cv,cx,W=0,H=0,k=1,pal,run=false,raf=0,last=0,t0=performance.now(),stars=[],lan=[],fw=[],lit=0,goal=1,tilt=0,tx=0;
  const SKY=[[0,'#080414','#1b0f38','#43256e'],[4.6,'#0d0720','#2b1850','#6b3a78'],[6,'#1d1547','#7c3f79','#f3a56c'],[8,'#17315f','#3f6fa3','#e6bd8c'],[15.5,'#17315f','#46749f','#e8b97f'],[17.6,'#1c1448','#8d3a6c','#f59a4e'],[19,'#110a30','#4a2468','#b8566b'],[20.5,'#080414','#1b0f38','#43256e'],[24,'#080414','#1b0f38','#43256e']];
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mix=(a,b,p)=>{a=rgb(a);b=rgb(b);return'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*p)).join()+')';};
  const hour=()=>{if(Scene.hour!=null)return Scene.hour;const d=new Date();return d.getHours()+d.getMinutes()/60;};
  const sky=h=>{let i=0;while(h>=SKY[i+1][0]&&i<SKY.length-2)i++;const a=SKY[i],b=SKY[i+1],p=(h-a[0])/(b[0]-a[0]);return[1,2,3].map(j=>mix(a[j],b[j],p));};
  const night=h=>h<5||h>19.6?1:h<6.6?1-(h-5)/1.6:h>18?(h-18)/1.6:0;
  // Palace outline, 1200 wide, ground at y=300
  const dome=(x,y,w)=>{const h=w*.62,d=w*.5,t=y-h,l=x-w/2;return`M${l+4} ${t-7}C${l-2} ${t-7-d*.75} ${x-w*.16} ${t-7-d*.95} ${x} ${t-7-d*1.45}C${x+w*.16} ${t-7-d*.95} ${x+w/2+2} ${t-7-d*.75} ${x+w/2-4} ${t-7}zM${l-5} ${t-8}h${w+10}v8h${-w-10}zM${l+3} ${t}h6v${h}h-6zM${x-3} ${t}h6v${h}h-6zM${x+w/2-9} ${t}h6v${h}h-6zM${x-1.5} ${t-d*1.45-22}h3v22h-3zM${l-6} ${y-7}h${w+12}v9h${-w-12}z`;};
  const wall=(a,b,y)=>{let s=`M${a} 300V${y}`,x=a;while(x+16<=b){s+='v-9q4-7 8 0v9h8';x+=16;}return s+`H${b}V300z`;};
  const DOMES=[[600,142,120],[440,142,58],[760,142,58],[210,188,70],[990,188,70],[320,188,44],[880,188,44],[60,228,44],[1140,228,44]];
  const WIN=[[585,300,30,54],...[424,466,508,550,634,676,718,760].map(x=>[x,190,14,18]),...[180,224,268,312,356,816,860,904,948,992].map(x=>[x,240,12,16])];
  const arch=(c,x,y,w,h)=>{c.beginPath();c.moveTo(x,y);c.lineTo(x,y-h);c.quadraticCurveTo(x+w/2,y-h-w*.75,x+w,y-h);c.lineTo(x+w,y);c.closePath();};
  function size(){
    const r=cv.getBoundingClientRect();if(!r.width)return false;const d=Math.min(2,devicePixelRatio||1);W=r.width;H=r.height;cv.width=W*d;cv.height=H*d;cx.setTransform(d,0,0,d,0,0);
    k=Math.max(.62,Math.min(1,W/900))*(W<560?.92:1);
    pal=document.createElement('canvas');pal.width=1200*k*d;pal.height=360*k*d;const c=pal.getContext('2d');c.scale(k*d,k*d);c.translate(0,60);
    c.fillStyle='#0d0619';c.fill(new Path2D([wall(0,1200,236),wall(150,1050,196),wall(400,800,150),...DOMES.map(a=>dome(...a))].join('')));
    // a thin gold rim where the light catches the domes
    c.globalCompositeOperation='source-atop';const g=c.createLinearGradient(0,20,0,230);g.addColorStop(0,'rgba(233,196,106,.34)');g.addColorStop(1,'rgba(233,196,106,0)');c.fillStyle=g;c.fillRect(0,-60,1200,360);
    stars=Array.from({length:Math.round(W*H/2600)},()=>({x:Math.random()*W,y:Math.random()*H*.62,r:Math.random()*1.2+.3,p:Math.random()*6.3,s:.4+Math.random()*1.4}));
    if(!lan.length)for(let i=0;i<7;i++)lan.push(newLan(true));return true;
  }
  const newLan=any=>({x:W*(.06+Math.random()*.9),y:any?H*(.12+Math.random()*.55):H*.72,s:.5+Math.random()*.9,v:4+Math.random()*7,p:Math.random()*6.3});
  function lantern(l,t){
    const x=l.x+Math.sin(t*.5+l.p)*9,s=l.s*9,a=Math.min(1,Math.max(0,l.y/(H*.16)))*(.85+Math.sin(t*3+l.p)*.12);
    cx.save();cx.globalAlpha=a;const g=cx.createRadialGradient(x,l.y,0,x,l.y,s*3.6);g.addColorStop(0,'rgba(255,190,90,.5)');g.addColorStop(1,'rgba(255,160,60,0)');cx.fillStyle=g;cx.fillRect(x-s*4,l.y-s*4,s*8,s*8);
    cx.beginPath();cx.moveTo(x-s*.55,l.y+s*.7);cx.quadraticCurveTo(x-s*.95,l.y-s*.8,x,l.y-s*.95);cx.quadraticCurveTo(x+s*.95,l.y-s*.8,x+s*.55,l.y+s*.7);cx.closePath();const f=cx.createLinearGradient(0,l.y-s,0,l.y+s);f.addColorStop(0,'#e9853a');f.addColorStop(1,'#ffe9a8');cx.fillStyle=f;cx.fill();cx.restore();
  }
  function draw(now){
    const t=(now-t0)/1000,dt=Math.min(.06,(now-last)/1000||.03);last=now;const h=hour(),n=night(h),c=sky(h),wy=H*.8;tilt+=(tx-tilt)*.05;
    let g=cx.createLinearGradient(0,0,0,wy);g.addColorStop(0,c[0]);g.addColorStop(.58,c[1]);g.addColorStop(1,c[2]);cx.fillStyle=g;cx.fillRect(0,0,W,wy+1);
    if(n>0){cx.fillStyle='#fff';stars.forEach(s=>{cx.globalAlpha=n*(.35+.5*Math.abs(Math.sin(t*s.s*.6+s.p)));cx.beginPath();cx.arc(s.x+tilt*3,s.y,s.r,0,7);cx.fill();});cx.globalAlpha=1;
      const m=(t%13)/13;if(m<.06){const q=m/.06,x=W*(.9-q*.4),y=H*(.08+q*.17);const l=cx.createLinearGradient(x,y,x+70,y-30);l.addColorStop(0,'rgba(255,255,255,.9)');l.addColorStop(1,'rgba(255,255,255,0)');cx.strokeStyle=l;cx.lineWidth=1.6;cx.beginPath();cx.moveTo(x,y);cx.lineTo(x+70,y-30);cx.stroke();}}
    // sun by day, moon by night, each crossing the sky on the real clock
    const day=h>=5.7&&h<18.6,p=day?(h-5.7)/12.9:((h-18.6+24)%24)/11.1,sx=W*(W<560?.18+p*.64:.45+p*.48)+tilt*5,sy=wy-H*(.2+Math.sin(p*Math.PI)*(W<560?.13:.44)),R=day?24:30;
    g=cx.createRadialGradient(sx,sy,R*.5,sx,sy,R*5);g.addColorStop(0,day?'rgba(255,214,140,.55)':'rgba(246,222,160,.34)');g.addColorStop(1,'rgba(255,200,120,0)');cx.fillStyle=g;cx.fillRect(sx-R*5,sy-R*5,R*10,R*10);
    g=cx.createRadialGradient(sx-R*.3,sy-R*.3,1,sx,sy,R);g.addColorStop(0,day?'#fff3cf':'#fbeec4');g.addColorStop(1,day?'#ffc766':'#e3bd62');cx.fillStyle=g;cx.beginPath();cx.arc(sx,sy,R,0,7);cx.fill();
    // soft hills
    [['rgba(20,10,40,.35)',.1,.004,.6],['rgba(16,8,32,.55)',.055,.007,1.4]].forEach(([f,a,q,o],i)=>{cx.fillStyle=f;cx.beginPath();cx.moveTo(0,wy);for(let x=0;x<=W+12;x+=12)cx.lineTo(x,wy-H*a*(1.1+Math.sin(x*q+o+i)+.5*Math.sin(x*q*2.3+o*3))-tilt*i);cx.lineTo(W,wy);cx.fill();});
    if(!day)lan.filter(l=>l.s<.9).forEach(l=>lantern(l,t));
    if(n<.5)for(let i=0;i<5;i++){const x=((t*11+i*37)%(W+80))-40,y=H*(.2+i*.025)+Math.sin(t+i)*5,w=3+Math.sin(t*6+i)*2.4;cx.strokeStyle='rgba(20,10,40,.7)';cx.lineWidth=1.4;cx.beginPath();cx.moveTo(x-5,y-w);cx.quadraticCurveTo(x-2,y-1,x,y);cx.quadraticCurveTo(x+2,y-1,x+5,y-w);cx.stroke();}
    const pw=1200*k,px=W*(W<560?.5:.66)-pw/2-tilt*4,py=wy-360*k;
    cx.fillStyle='#0d0619';if(px>0)cx.fillRect(0,wy-64*k,px+1,64*k);if(px+pw<W)cx.fillRect(px+pw-1,wy-64*k,W-px-pw+1,64*k);
    cx.drawImage(pal,px,py,pw,360*k);
    lit+=(goal-lit)*.04;const on=Math.max(1,Math.round(lit*WIN.length));
    WIN.forEach((w,i)=>{const L=i<on,f=L?.78+.2*Math.sin(t*(1.3+i%4*.4)+i*1.7):.1;cx.save();cx.translate(px,wy-300*k);cx.scale(k,k);if(L){cx.shadowColor='rgba(255,190,90,.9)';cx.shadowBlur=12;}cx.fillStyle=`rgba(255,${L?205:160},${L?110:120},${f})`;arch(cx,...w);cx.fill();cx.restore();});
    // pennants on the tallest domes
    [[600,142,120],[440,142,58],[760,142,58]].forEach(([x,y,w],i)=>{const fx=px+x*k,fy=wy-(300-(y-w*.62-w*.725-22))*k,q=11*k+w*.05;cx.fillStyle='#e9c46a';cx.beginPath();cx.moveTo(fx,fy);for(let s=0;s<=6;s++)cx.lineTo(fx+s/6*q*2,fy+s/6*4+Math.sin(t*5-s*.9+i)*1.6*s/6);cx.lineTo(fx,fy+q*.75);cx.fill();});
    // the lake mirrors everything above it
    cx.save();cx.beginPath();cx.rect(0,wy,W,H-wy);cx.clip();cx.fillStyle=c[1];cx.fillRect(0,wy,W,H-wy);const d=cv.width/W,sl=3;
    for(let y=0;y<H-wy;y+=sl){const o=Math.sin(y*.33+t*1.7)*(.6+y*.055);cx.drawImage(cv,0,Math.max(0,(wy-(y+sl)*1.7)*d),cv.width,sl*1.7*d,o,wy+y,W,sl+.6);}
    g=cx.createLinearGradient(0,wy,0,H);g.addColorStop(0,'rgba(13,6,25,.2)');g.addColorStop(1,'rgba(13,6,25,.82)');cx.fillStyle=g;cx.fillRect(0,wy,W,H-wy);
    cx.fillStyle='rgba(245,220,154,.35)';for(let i=0;i<9;i++){const y=wy+6+i*(H-wy)/10,w=(18+i*7)*(.6+.4*Math.sin(t*1.4+i*2));cx.fillRect(sx-w/2+Math.sin(t+i)*4,y,w,1.2);}
    cx.restore();
    lan.filter(l=>day?l.up:l.s>=.9||l.up).forEach(l=>lantern(l,t));
    lan.forEach(l=>l.y-=l.v*dt*(l.up?3:1));lan=lan.filter(l=>l.y>-24);while(lan.length<7)lan.push(newLan());
    fw.forEach(f=>{f.a+=dt;if(f.a<0)return;const q=f.a/1.5;f.d.forEach(s=>{const r=f.r*(1-Math.pow(1-Math.min(1,q),3)),x=f.x+Math.cos(s.a)*r*s.m,y=f.y+Math.sin(s.a)*r*s.m+q*q*26;cx.globalAlpha=Math.max(0,1-q);cx.fillStyle=f.c;cx.beginPath();cx.arc(x,y,1.9,0,7);cx.fill();});cx.globalAlpha=1;});fw=fw.filter(f=>f.a<1.5);
  }
  function loop(n){if(!run)return;raf=requestAnimationFrame(loop);if(n-last<30)return;draw(n);}
  const start=()=>{if(run||!W&&!size())return;if(calm()){last=performance.now();lit=goal;draw(last+33);return;}run=true;last=performance.now();raf=requestAnimationFrame(loop);},stop=()=>{run=false;cancelAnimationFrame(raf);};
  return{
    hour:null,
    mount(el){cv=el;cx=cv.getContext('2d');let seen=false;const sync=()=>{seen&&!document.hidden?start():stop();};
      new IntersectionObserver(e=>{seen=e[0].isIntersecting;if(seen&&!W)size();sync();}).observe(cv);document.addEventListener('visibilitychange',sync);
      new ResizeObserver(()=>{const r=cv.getBoundingClientRect();if(r.width&&(Math.abs(r.width-W)>1||Math.abs(r.height-H)>1)){size();if(!run)start();}}).observe(cv);
      cv.parentElement.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')tx=(e.offsetX/W-.5)*4||0;});},
    set(p){goal=p;if(!run&&W)start();},
    lift(n=6){if(W&&!calm())for(let i=0;i<n;i++)lan.push({...newLan(),up:1,x:W*(.25+Math.random()*.6),y:H*(.7+Math.random()*.12)});},
    fire(n=7){if(!W||calm())return;for(let i=0;i<n;i++)fw.push({x:W*(.2+Math.random()*.7),y:H*(.12+Math.random()*.25),a:-i*.35,r:50+Math.random()*50,c:lgPick(['#f5dc9a','#ff9f8a','#8fb0ff','#c39bff','#7fe3bb']),d:Array.from({length:34},(_,j)=>({a:j/34*6.283,m:.6+Math.random()*.4}))});},
  };
})();

// ── Stories: your day and LifeGram, told as headlines ──────────
let stI=0,stL=[],stT=0,stHold=false,stAt=0;const ST_MS=7000;
const lastDays=(n,f)=>{const ix=dayIndex();return Array.from({length:n},(_,i)=>{const d=dayAt(today(),i-n+1);return f(ix[d]||{},d)||0;});};
const publicPost=p=>p.author!=='user'&&!isPrivate(p.text)&&!/\b(debts?|lenders?|commitments?)\b/i.test(p.text);
function firstLine(t,n=120){t=t.replace(/\s+/g,' ').trim();const s=t.match(/^.{24,}?[.!?](?=\s|$)/);const o=s&&s[0].length<=n?s[0]:t;return o.length<=n?o:o.slice(0,n).replace(/\s+\S*$/,'')+'…';}
function buildStories(){
  const s=royalStats(),m=safeToSpend(),me=[],t=today(),w=n=>s.ix[dayAt(t,-n)]||{},st=lastDays(7,x=>x.st),sh=total(st,x=>x),q=questsFor(t),dn=q.filter(x=>x.ok).length;
  const add=(k,h,sub,viz,b,go,o={})=>me.push({k,h:mask(h),sub:mask(sub),viz,b,go,...o});
  add('Money',m.safe>=0?fmt(m.safe)+' is safe to spend today':'Today is '+fmt(-m.safe)+' past the line',m.spentToday?fmt(m.spentToday)+' spent so far':'Nothing logged yet today',lastDays(7,x=>x.ex),'Log an expense','openQuickLog()',{money:1});
  const mm=memStory();if(mm)add(mm.k,mm.h,mm.sub,null,mm.b,mm.go,{money:mm.money});
  if(q.length)add('Quests',dn===q.length?'Every quest is done. The court celebrates.':dn?dn+' of '+q.length+' quests done, '+total(q.filter(x=>!x.ok),x=>x.xp)+' XP still waiting':total(q,x=>x.xp)+' XP is waiting for you today',s.next?(s.next[0]-s.xp).toLocaleString('en-IN')+' XP to '+s.next[1]:s.rank,lastDays(7,(x,d)=>questDayXP(d,x)),'See quests',"$('[data-dash=quests]').scrollIntoView({behavior:'smooth',block:'center'})");
  add('Study',sh?sh.toFixed(1)+' hours studied in seven days':'The library has been quiet for seven days',sh>=STUDY_GOAL?'Weekly goal reached':(STUDY_GOAL-sh).toFixed(1)+'h to the weekly goal',st,'Log study',"navigate('skills')");
  const wm=lastDays(7,(x,d)=>attMins(DB.corpAttendance[d])/60),ms=monthStats(ymNow());
  if(DB.shift)add('Work','Your shift is running: '+hm(shiftMins(DB.shift)),'Started at '+clock12(DB.shift.start),wm,'Open work',"navigate('corporate')");else if(ms.wfo)add('Work',ms.wfo+' office day'+(ms.wfo>1?'s':'')+' this month',ms.avg?hm(ms.avg)+' on an average day':'',wm,'Open work',"navigate('corporate')");
  const pg=lgWorld().projects.filter(x=>x.status!=='done').sort((a,b)=>a.cost-b.cost)[0],pl=purseLeft();if(pl>0)add('Tax purse',pg&&pl>=pg.cost?'The purse can pay for '+mask(pg.title):fmt(pl)+' in the tax purse',pg?pl>=pg.cost?'Your own tax money did this':fmt(pg.cost-pl)+' more for '+mask(pg.title):'Give this money a job',null,'Open government',"lgTab='gov';navigate('lifegram')",{money:1});
  const rd=redDesks();if(rd.length){const x=rd[new Date().getDate()%rd.length];add(x.m.name+' says',x.d.name+': '+mask(x.d.text),x.m.quote||'',null,x.d.b,x.d.go.replace(/^closeModal\(\);lgSetTab\('(\w+)'\)/,"lgTab='$1';navigate('lifegram')"),{money:1});}
  const n=nextMoves()[0];if(n)add('Next up',mask(n.ti),mask(n.su),null,n.b,n.go);
  const news=lgVisible().filter(p=>publicPost(p)&&Date.now()-p.ts<2592e5).slice(0,6).map(p=>({k:LG_KIND[p.kind]||'News',by:p.author,h:firstLine(p.text),sub:(lgMember(p.author)||{}).name+', '+((lgParty((lgMember(p.author)||{}).party)||{}).name||'')+', '+lfTimeAgo(p.ts),b:p.comments.length?'Read '+p.comments.length+(p.comments.length>1?' replies':' reply'):'Reply',go:`openPost('${p.id}')`}));
  const o=[];for(let i=0;i<Math.max(me.length,news.length);i++){if(news[i])o.push(news[i]);if(me[i])o.push(me[i]);}return o.slice(0,10);
}
function openPost(id){const p=DB.lifegram.posts.find(x=>x.id===id);if(p)p.open=1;lgFilter='';lgTab='feed';navigate('lifegram');const e=[...document.querySelectorAll('#lg-feed .lp')][lgVisible().findIndex(x=>x.id===id)];if(e)e.scrollIntoView({block:'center'});}
const vizHTML=v=>{if(!v||!v.some(Boolean))return'';const m=Math.max(...v),t=today();return`<div class="st-viz" aria-hidden="true">${v.map((x,i)=>`<i style="--h:${Math.max(4,x/m*100)}%;--d:${i*60}ms"><em>${new Date(dayAt(t,i-6)+'T12:00').toLocaleDateString('en-IN',{weekday:'narrow'})}</em></i>`).join('')}</div>`;};
function showStory(i,user){
  if(!stL.length)return;stI=(i+stL.length)%stL.length;const s=stL[stI],e=$('#st-story');stAt=performance.now();
  e.innerHTML=`<div class="st-in${s.h.length>70?' long':''}"><div class="st-k">${s.by?lgFace(s.by,'sm'):ico({Money:'wallet',Quests:'crown',Study:'graduation-cap',Work:'building-2','On this day':'bookmark'}[s.k]||'sparkles')}<span>${E(s.k)}</span></div><h2 class="${s.money?'money':''}">${E(s.h)}</h2><p class="${s.money?'money':''}">${E(s.sub||'')}</p>${vizHTML(s.viz)}<button class="btn btn-amber" id="st-go">${E(s.b)}</button></div>`;
  $('#st-go').onclick=()=>new Function(s.go)();
  $('#st-seg').innerHTML=stL.map((x,j)=>`<button aria-label="Story ${j+1} of ${stL.length}" class="${j<stI?'past':j===stI?'on':''}" onclick="showStory(${j},1)"><i></i></button>`).join('');
}
function stTick(){
  if(document.hidden||!$('#page-dashboard.active')||!stL.length||calm())return;
  if(stHold){stAt+=250;$('#stage').classList.add('hold');return;}$('#stage').classList.remove('hold');if(performance.now()-stAt>ST_MS)showStory(stI+1);
}
function mountStage(el){
  el.id='stage';el.innerHTML=`<canvas aria-hidden="true"></canvas><div class="st-shade"></div><div id="st-seg"></div><div id="st-story"></div><button class="st-nav a" aria-label="Previous story" onclick="showStory(stI-1,1)">${ico('chevron-left')}</button><button class="st-nav b" aria-label="Next story" onclick="showStory(stI+1,1)">${ico('chevron-right')}</button>`;
  Scene.mount(el.querySelector('canvas'));let x0=0,y0=0;
  el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')stHold=true;});el.addEventListener('pointerleave',()=>stHold=false);
  el.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;y0=e.touches[0].clientY;stHold=true;},{passive:true});
  el.addEventListener('touchend',e=>{stHold=false;const dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;if(Math.abs(dx)>44&&Math.abs(dx)>Math.abs(dy)*1.6)showStory(stI+(dx<0?1:-1),1);},{passive:true});el.addEventListener('touchcancel',()=>stHold=false);
  setInterval(stTick,250);
}
function renderStage(){if(!$('#stage'))return;const old=stL[stI]&&stL[stI].h;stL=buildStories();if(!$('#st-story').innerHTML||!stL.some(s=>s.h===old))showStory(Math.min(stI,stL.length-1));else{stI=stL.findIndex(s=>s.h===old);}}

// ── Pulse: four numbers with a live line under each ────────────
function spark(v,id){
  const m=Math.max(...v,.001),n=v.length,P=v.map((y,i)=>[i/(n-1)*200,54-y/m*46]);let d=`M${P[0]}`;for(let i=1;i<n;i++){const[a,b]=P[i-1],[c,e]=P[i],x=(a+c)/2;d+=`C${x},${b} ${x},${e} ${c},${e}`;}
  return`<svg viewBox="0 0 200 58" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--c)" stop-opacity=".42"/><stop offset="1" stop-color="var(--c)" stop-opacity="0"/></linearGradient></defs><path class="ar" d="${d}L200,58L0,58z" fill="url(#${id})"/><path class="ln" pathLength="1" d="${d}"/></svg><i class="pt" style="top:${P[n-1][1]/58*100}%"></i>`;
}
function renderPulse(){
  const el=$('#pulse');if(!el)return;const two=f=>{const a=lastDays(14,f);return[a,total(a.slice(7),x=>x),total(a.slice(0,7),x=>x)];};
  const L=[['Spent this week','wallet','--amber',two(x=>x.ex),v=>fmt(Math.round(v)),-1,"navigate('finance')",'money'],['Studied this week','graduation-cap','--blue',two(x=>x.st),v=>v.toFixed(1)+'h',1,"navigate('skills')"],['Worked this week','building-2','--green',two((x,d)=>attMins(DB.corpAttendance[d])),v=>hm(v),1,"navigate('corporate')"],['XP this week','crown','--purple',two((x,d)=>questDayXP(d,x)),v=>Math.round(v)+' XP',1,"navigate('tasks')"]];
  el.innerHTML=L.map(([n,ic,c,[a,now,was],f,good,go,cl],i)=>{const p=was?Math.round((now-was)/was*100):0;return`<button class="pulse" style="--c:var(${c})" onclick="${go}"><span>${ico(ic)}${n}</span><b class="${cl||''}">${f(now)}</b><small class="${p?(p>0)===(good>0)?'up':'dn':''}">${p?(p>0?'+':'−')+Math.abs(p)+'% on last week':was?'Same as last week':now?'Nothing last week':'Nothing yet'}</small>${spark(a,'sp'+i)}</button>`;}).join('');
}

// ── The debate: a LifeGram thread that plays out ───────────────
let dbI=0,dbS=0,dbT=null;
function debatePosts(){return lgVisible().filter(p=>publicPost(p)&&(p.comments||[]).some(c=>c.author!=='user'&&!isPrivate(c.text))).slice(0,6);}
function renderDebate(){
  const el=$('#d-house');if(!el)return;const l=debatePosts();clearTimeout(dbT);if(!l.length){renderHouseList(el);return;}
  const p=l[dbI%l.length],c=p.comments.filter(x=>x.author!=='user'&&!isPrivate(x.text)&&x.ts<=Date.now()).slice(0,3);
  el.innerHTML=`<button class="db" onclick="openPost('${p.id}')"><span class="db-p">${lgFace(p.author)}<span>${lgWho(p.author)}<p>${E(firstLine(p.text,150))}</p></span></span>${c.map((x,i)=>`<span class="db-c ${i%2?'r':''}" style="--i:${i}">${lgFace(x.author,'sm')}<span>${E(x.text.length>110?x.text.slice(0,108)+'…':x.text)}</span></span>`).join('')}</button>`;
  if(!calm())dbT=setTimeout(()=>{if(!$('#page-dashboard.active'))return;if(!document.hidden)dbI++;renderDebate();},4200+c.length*2600);
}

// ── Numbers that roll up when a page opens ─────────────────────
function rollNumbers(root){
  if(calm()||!root)return;const L=[];
  root.querySelectorAll('.tile b,.pulse b,.ql-safe,.card-val,.rank h2+p,.g3 b,.tl-read b').forEach(e=>{const n=e.firstChild;if(!n||n.nodeType!==3||e.childNodes.length>1)return;const m=n.nodeValue.match(/^(\D*)([\d,]+(?:\.\d+)?)(.*)$/s);if(!m||/[a-z]{3}/i.test(m[3])&&!/ XP/.test(m[3])||m[2].length>11)return;const v=parseFloat(m[2].replace(/,/g,''));if(!(v>0))return;L.push([n,n.nodeValue,m[1],v,m[3],(m[2].split('.')[1]||'').length]);});
  const t=performance.now(),step=x=>{const p=Math.max(0,Math.min(1,(x-t)/850)),q=1-Math.pow(1-p,4);L.forEach(([n,full,a,v,z,d])=>{n.nodeValue=p>=1?full:a+(v*q).toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d})+z;});if(p<1)requestAnimationFrame(step);};if(L.length)requestAnimationFrame(step);
}
function pageEnter(page){const p=$('#page-'+page);if(!p)return;p.classList.remove('fresh');void p.offsetWidth;p.classList.add('fresh');clearTimeout(pageEnter.t);pageEnter.t=setTimeout(()=>p.classList.remove('fresh'),2600);rollNumbers(p);}
function xpFly(n,text){if(calm())return;const e=document.createElement('div');e.className='xpfly';e.textContent=(n>0?'+':'')+n+' XP'+(text?' '+text:'');document.body.appendChild(e);setTimeout(()=>e.remove(),1700);}
function crown(rank,i){
  const o=document.createElement('div');o.className='crowning';o.innerHTML=`<div role="dialog" aria-label="New rank"><div class="crest big">${ico('crown')}<i>${i+1}</i></div><p>You have been raised to</p><h2>${E(rank)}</h2><button class="btn btn-amber">Take the seat</button></div>`;
  o.onclick=()=>o.remove();document.body.appendChild(o);o.querySelector('button').focus();Scene.fire(12);
}
