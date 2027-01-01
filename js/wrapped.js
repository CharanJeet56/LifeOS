// ═══════════════════════════════════════════════════════════════
// WRAPPED — your week, month or year as a story you can share
// ═══════════════════════════════════════════════════════════════
const WR_NAME={week:'Week',month:'Month',year:'Year'};
function wrRange(k,off=0){
  const t=today();
  if(k==='week'){const a=dayAt(lgMonday(),-7*off),b=dayAt(a,6);return{a,b:b>t?t:b,live:b>=t,name:off===0?'This week':off===1?'Last week':qlDay(a).replace(/^\w+, /,'')+' to '+qlDay(b).replace(/^\w+, /,''),pa:dayAt(a,-7),pb:dayAt(a,-1),prev:'the week before'};}
  if(k==='month'){const m=ymAdd(ymNow(),-off),a=m+'-01',b=dayAt(ymAdd(m,1)+'-01',-1),p=ymAdd(m,-1);return{a,b:b>t?t:b,live:b>=t,name:ymName(m,+m.slice(0,4)===new Date().getFullYear()?{month:'long'}:undefined),pa:p+'-01',pb:dayAt(a,-1),prev:ymName(p,{month:'long'})};}
  const y=new Date().getFullYear()-off;return{a:y+'-01-01',b:off?y+'-12-31':t,live:!off,name:String(y),pa:(y-1)+'-01-01',pb:(y-1)+'-12-31',prev:String(y-1)};
}
const wrHas=(k,off)=>{const r=wrRange(k,off);return DB.expenses.some(e=>e.date>=r.a&&e.date<=r.b&&!lkLoan(e))||DB.studyLog.some(s=>s.date>=r.a&&s.date<=r.b)||Object.entries(DB.corpAttendance).some(([d,v])=>d>=r.a&&d<=r.b&&attMins(v)>0);};

// Who were you? The first rule that fits, each with its own number
function wrPersona(x){
  const share=x.own?Math.round((x.cats[0]||[0,0])[1]/x.own*100):0,waste=x.own?Math.round(total(x.ex.filter(e=>e.tag==='Waste'))/x.own*100):0;
  if(x.hrs/x.n>=1.5)return['The Scholar King',(x.hrs/x.n).toFixed(1)+' hours of study a day. The library knows your name.'];
  if(waste>=30)return['The Impulse Emperor',waste+'% of your spending was marked as waste. Royal treasury, please.'];
  if(x.avgIn&&x.avgMin>=570)return['The Last One Out','Your average office day ran '+hm(x.avgMin)+'. Even the lights left before you.'];
  if(share>=35&&/food|snack|eat|dining|restaurant/i.test(x.cats[0][0]))return['The Main Course',share+'% of your money went to '+catName(x.cats[0][0]).toLowerCase()+'. No regrets, only refills.'];
  if(x.quiet/x.n>=.45&&x.exDays>=2)return['The Quiet Treasurer',x.quiet+' days without a single spend on record.'];
  if(x.hit&&x.hit.n>=5)return['The Loyal Regular',capF(x.hit.what)+', '+x.hit.n+' times. That is commitment to the bit.'];
  if(share>=35)return['The Specialist',share+'% of your money went to '+catName(x.cats[0][0]).toLowerCase()+'.'];
  return['The Steady Hand','No single thing ran your '+x.kind+'. Balanced, as all things should be.'];
}
function wrSlides(k,off){
  const r=wrRange(k,off),I=(l,a=r.a,b=r.b)=>l.filter(e=>e.date&&e.date>=a&&e.date<=b),ex=I(DB.expenses).filter(e=>!lkLoan(e)),pv=I(DB.expenses,r.pa,r.pb).filter(e=>!lkLoan(e)),own=total(ex),born=DB.expenses.map(e=>e.date).filter(Boolean).sort()[0]||r.a,n=Math.max(1,daysBetween(born>r.a&&born<=r.b?born:r.a,r.b)+1),o=[],add=s=>o.push(s),R=v=>fmt(Math.round(v));
  const cats=Object.entries(lkBy(ex,e=>e.cat)).slice(0,5),reps=lkRepeats(ex.filter(e=>!e.auto)).map(x=>({what:lowName(x.what),n:x.times,sum:x.total})),days={};ex.forEach(e=>days[e.date]=(days[e.date]||0)+e.amount);const top=Object.entries(days).sort((a,b)=>b[1]-a[1])[0],big=ex.slice().sort((a,b)=>b.amount-a.amount);
  const st=I(DB.studyLog),hrs=total(st,s=>s.hrs),at=Object.entries(DB.corpAttendance).filter(([d,v])=>d>=r.a&&d<=r.b&&attMins(v)>0),wfo=at.filter(x=>attType(x[1])==='wfo'),mins=total(wfo,x=>attMins(x[1])),ins=wfo.filter(x=>x[1].in).map(x=>toMin(x[1].in)),long=wfo.slice().sort((a,b)=>attMins(b[1])-attMins(a[1]))[0];
  const tk=DB.tasks.filter(t=>t.done&&t.doneDate>=r.a&&t.doneDate<=r.b).length,hb=total(DB.habits,h=>(h.log||[]).filter(d=>d>=r.a&&d<=r.b).length),wo=new Set(I(DB.gym.workouts||[]).map(w=>w.date)).size,ps=I(DB.posts).filter(p=>!p.archived).length;
  const w=lgWorld(),P=w.purse||{in:[],out:[]},tax=total(P.in.filter(x=>x.d>=r.a&&x.d<=r.b),x=>x.amt),kind=k;
  const x={ex,own,n,cats,hrs,kind,hit:reps[0],exDays:Object.keys(days).length,quiet:n-Object.keys(days).length,avgIn:ins.length?total(ins,v=>v)/ins.length:0,avgMin:wfo.length?mins/wfo.length:0},me=wrPersona(x);
  add({art:'arches',bg:'#3a1668',a2:'#5a2a98',ac:'#f3c95a',k:r.live?'So far':'The full story',big:r.name,h:'Wrapped',sub:'Tap to move on. Hold to pause.',cover:1});
  if(own){const p=total(pv),d=p?Math.round((own-p)/p*100):0;add({art:'coins',bg:'#e8a317',a2:'#f6c64b',ac:'#3a1668',fg:'#2b1150',k:'You spent',big:R(own),sub:R(own/n)+' a day over '+n+' day'+(n>1?'s':'')+'. '+(d&&!r.live?Math.abs(d)+'% '+(d>0?'more':'less')+' than '+r.prev+'. ':'')+(ex.length<I(DB.expenses).length?'Fixed commitments are left out.':'')});}
  if(reps.length>=2)add({art:'petals',bg:'#c2185b',a2:'#e0447f',ac:'#ffd97a',k:'On repeat',big:capF(reps[0].what),h:reps[0].n+' times, '+fmt(reps[0].sum),list:reps.slice(1,5).map((q,i)=>[(i+2)+'. '+capF(q.what),q.n+' times',q.n/reps[0].n])});
  if(cats.length>=2)add({art:'lattice',bg:'#0a6b63',a2:'#13857b',ac:'#ffd97a',k:'Where it went',big:catName(cats[0][0]),h:Math.round(cats[0][1]/own*100)+'% of everything',list:cats.map(c=>[catName(c[0]),fmt(c[1]),c[1]/cats[0][1]])});
  if(big.length>=3)add({art:'rays',bg:'#d8432a',a2:'#ee6a45',ac:'#ffe7a8',k:'The big one',big:fmt(big[0].amount),h:capF(lowName(big[0].desc||big[0].cat)),sub:qlDay(big[0].date)+'.'+(top&&k!=='week'?' Your costliest day was '+qlDay(top[0])+' at '+R(top[1])+'.':'')});
  if(wfo.length)add({art:'windows',bg:'#1d2c7c',a2:'#3143a8',ac:'#ffd97a',k:'At the office',big:hm(mins),h:'over '+wfo.length+' day'+(wfo.length>1?'s':''),sub:(ins.length?'You walked in around '+ampm(x.avgIn)+'. ':'')+(long&&wfo.length>1?'The longest day was '+qlDay(long[0])+', '+hm(attMins(long[1]))+'.':'')});
  const g=[hrs&&['Hours studied',hrs.toFixed(hrs%1?1:0),0],tk&&['Tasks finished',String(tk),0],hb&&['Habits ticked',String(hb),0],wo&&['Workout days',String(wo),0],ps&&['Announcements',String(ps),0]].filter(Boolean);
  if(g.length)add({art:'waves',bg:'#5b2a9d',a2:'#7a45c4',ac:'#8ff0d2',k:'You also did this',big:g[0][1],h:g[0][0].toLowerCase(),list:g.slice(1)});
  if(tax)add({art:'arches',bg:'#7a1f3d',a2:'#a13257',ac:'#ffd97a',k:'Your own nation',big:fmt(tax),h:'taxed from yourself',sub:'Your LifeGram laws moved this into the purse.'});
  if(o.length>1){add({art:'petals',bg:'#14091f',a2:'#3a1668',ac:'#f3c95a',k:'This '+k+' you were',big:me[0],sub:me[1],long:1});
    add({art:'rays',bg:'#e8a317',a2:'#f6c64b',ac:'#3a1668',fg:'#2b1150',k:'LifeOS Wrapped',big:r.name,last:1,list:[own&&['Spent',R(own)],reps[0]&&['On repeat',capF(reps[0].what)],cats[0]&&['Top category',catName(cats[0][0])],mins&&['At the office',hm(mins)],hrs&&['Studied',hrs.toFixed(1)+' hours'],['You were',me[0].replace(/^The /,'')]].filter(Boolean)});}
  return o;
}

// ── Art: flat shapes, one family for each slide ────────────────
const WR_ART={
  rays(c,w,h,t,s){const x=w*.5,y=h*.34,n=22;c.fillStyle=s.a2;for(let i=0;i<n;i++){const a=i/n*6.2832+t*.05;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*h,y+Math.sin(a)*h);c.lineTo(x+Math.cos(a+3.1416/n)*h,y+Math.sin(a+3.1416/n)*h);c.fill();}c.fillStyle=s.ac;c.beginPath();c.arc(x,y,w*(.17+.008*Math.sin(t*1.6)),0,7);c.fill();c.fillStyle=s.bg;c.beginPath();c.arc(x,y,w*.115,0,7);c.fill();c.fillStyle=s.ac;c.beginPath();c.arc(x,y,w*.06,0,7);c.fill();},
  arches(c,w,h,t,s){const A=(q)=>{const W=w*q,x=w/2-W/2,b=h*.56,H=W*1.02;c.beginPath();c.moveTo(x,b);c.lineTo(x,b-H*.5);c.bezierCurveTo(x,b-H*.86,w/2-W*.16,b-H*.88,w/2,b-H*1.1);c.bezierCurveTo(w/2+W*.16,b-H*.88,x+W,b-H*.86,x+W,b-H*.5);c.lineTo(x+W,b);c.closePath();c.fill();};[1.06,.84,.62,.4,.2].forEach((q,i)=>{c.fillStyle=i%2?s.bg:i===4?s.ac:s.a2;if(i===4)c.fillStyle=s.ac;A(q+.012*Math.sin(t*1.2-i*.7));});},
  petals(c,w,h,t,s){const x=w*.5,y=h*.3;[[.46,16,s.a2],[.31,12,s.ac],[.19,8,s.a2]].forEach(([q,n,f],k)=>{c.fillStyle=f;for(let i=0;i<n;i++){const a=i/n*6.2832+t*.07*(k%2?-1:1),R=w*q;c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(R*.3,0);c.quadraticCurveTo(R*.62,R*.21,R,0);c.quadraticCurveTo(R*.62,-R*.21,R*.3,0);c.fill();c.restore();}});c.fillStyle=s.ac;c.beginPath();c.arc(x,y,w*.045,0,7);c.fill();},
  coins(c,w,h,t,s){for(let i=0;i<15;i++){const p=(i*.618+.1)%1,q=(i/15+t*.02)%1,r=w*(.06+i%4*.022),x=w*(.02+p*.96),y=h*(q*.72-.08);c.fillStyle=i%3?s.a2:s.ac;c.beginPath();c.ellipse(x,y,r*(.55+.45*Math.abs(Math.cos(t*.5+i*1.3))),r,0,0,7);c.fill();c.fillStyle=s.bg;c.beginPath();c.ellipse(x,y,r*.5*(.55+.45*Math.abs(Math.cos(t*.5+i*1.3))),r*.5,0,0,7);c.fill();}},
  waves(c,w,h,t,s){const r=w/7;for(let j=0;j<6;j++)for(let i=-1;i<9;i++){const x=i*r*1.0+(j%2?r/2:0)+Math.sin(t*.7+j)*r*.12,y=h*.06+j*r*.82;[1,.68,.36].forEach((q,k)=>{c.fillStyle=k===1?s.bg:k===2&&(i+j)%3===0?s.ac:s.a2;c.beginPath();c.arc(x,y,r*.5*q*1.05,3.1416,6.2832);c.fill();});}},
  lattice(c,w,h,t,s){const g=w/4;for(let j=0;j<5;j++)for(let i=0;i<5;i++){const x=i*g,y=h*.02+j*g,k=.34+.05*Math.sin(t*1.1+i*.8+j*.6);c.fillStyle=(i+j)%3===0?s.ac:s.a2;c.beginPath();for(let a=0;a<16;a++){const R=g*(a%2?k*.62:k),q=a/16*6.2832+.1963;c.lineTo(x+Math.cos(q)*R,y+Math.sin(q)*R);}c.fill();}},
  windows(c,w,h,t,s){const n=6,g=w/n;for(let j=0;j<7;j++)for(let i=0;i<n;i++){const on=Math.sin(i*12.9+j*7.7+Math.floor(t*.5+i*.37+j*.21))>.25;c.fillStyle=on?s.ac:s.a2;c.beginPath();const x=i*g+g*.18,y=h*.03+j*g*.95,W=g*.64,H=g*.66;c.moveTo(x,y+H);c.lineTo(x,y+W*.42);c.quadraticCurveTo(x+W*.08,y+W*.1,x+W/2,y);c.quadraticCurveTo(x+W*.92,y+W*.1,x+W,y+W*.42);c.lineTo(x+W,y+H);c.fill();}},
};
function wrPaint(c,w,h,t,s,shade=1){c.fillStyle=s.bg;c.fillRect(0,0,w,h);c.save();WR_ART[s.art](c,w,h,t,s);c.restore();if(!shade)return;const g=c.createLinearGradient(0,h*.3,0,h*.6);g.addColorStop(0,s.bg+'00');g.addColorStop(1,s.bg);c.fillStyle=g;c.fillRect(0,h*.3,w,h);}

// ── Player ─────────────────────────────────────────────────────
let wr=null,wrRaf=0;const WR_MS=7000,wrHide=v=>String(v).replace(/₹\s?[\d,.]*\d/g,'₹•••');
function openWrapped(k,off=0){
  const l=wrSlides(k,off);if(l.length<2){toast('Not enough logged in that '+k+' yet','info');return;}
  let el=$('#wr');if(!el){el=document.createElement('div');el.id='wr';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Wrapped');document.body.appendChild(el);wrBind(el);}
  el.innerHTML=`<div class="wr-box"><canvas aria-hidden="true"></canvas><div class="wr-seg">${l.map(()=>'<i><u></u></i>').join('')}</div><button class="wr-x" aria-label="Close Wrapped" onclick="closeWrapped()">${ico('x')}</button><div class="wr-body" aria-live="polite"></div><div class="wr-foot"><button class="wr-save" onclick="wrShare(this)">Save this slide</button><label><input type="checkbox" id="wr-hide" checked/> Hide amounts</label></div></div><button class="wr-nav a" aria-label="Previous slide" onclick="wrGo(-1)">${ico('chevron-left')}</button><button class="wr-nav b" aria-label="Next slide" onclick="wrGo(1)">${ico('chevron-right')}</button>`;
  wr={l,i:0,t:0,last:performance.now(),hold:false,k,name:wrRange(k,off).name,from:document.activeElement};el.classList.add('open');document.body.classList.add('wr-on');wrShow();cancelAnimationFrame(wrRaf);wrRaf=requestAnimationFrame(wrLoop);el.querySelector('.wr-x').focus({preventScroll:true});
}
function closeWrapped(){const el=$('#wr');if(!wr)return;cancelAnimationFrame(wrRaf);el.classList.remove('open');el.innerHTML='';document.body.classList.remove('wr-on');const f=wr.from;wr=null;if(f&&f.isConnected)f.focus({preventScroll:true});}
function wrGo(d){if(!wr)return;const n=wr.i+d;if(n<0){wr.t=0;return;}if(n>=wr.l.length){if(d>0)closeWrapped();return;}wr.i=n;wrShow();}
function wrShow(){
  const s=wr.l[wr.i],b=$('#wr .wr-body');wr.t=0;$('#wr').style.setProperty('--fg',s.fg||'#fff8ea');$('#wr').style.setProperty('--ac',s.fg||s.ac);$('#wr').style.setProperty('--bg',s.bg);
  b.innerHTML=`<div class="wr-in ${s.cover?'cover':''} ${s.last?'last':''}"><p class="wr-k">${E(s.k)}</p><div class="wr-big ${String(s.big).length>11?'s':''} ${String(s.big).length>20?'xs':''}">${E(s.big)}</div>${s.h?`<p class="wr-h">${E(s.h)}</p>`:''}${s.list&&s.list.length?`<ul>${s.list.map(x=>`<li${x[2]?` style="--p:${Math.max(6,x[2]*100).toFixed(0)}%"`:' class="flat"'}><span>${E(x[0])}</span><b>${E(x[1])}</b></li>`).join('')}</ul>`:''}${s.sub?`<p class="wr-s">${E(s.sub)}</p>`:''}</div>`;
  [...$$('#wr .wr-seg i')].forEach((e,i)=>{e.className=i<wr.i?'past':i===wr.i?'on':'';e.firstChild.style.transform='scaleX('+(i<wr.i?1:0)+')';});$('#wr .wr-foot').hidden=!!s.cover;
}
function wrLoop(now){
  if(!wr)return;wrRaf=requestAnimationFrame(wrLoop);const dt=Math.min(100,now-wr.last);if(dt<30)return;wr.last=now;const still=calm();if(!wr.hold&&!still)wr.t+=dt;
  const cv=$('#wr canvas'),d=Math.min(2,devicePixelRatio||1),w=cv.clientWidth,h=cv.clientHeight;if(!w)return;if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d);}
  const c=cv.getContext('2d');c.setTransform(d,0,0,d,0,0);wrPaint(c,w,h,still?1:now/1000,wr.l[wr.i]);
  const u=$('#wr .wr-seg .on u');if(u)u.style.transform='scaleX('+(still?1:Math.min(1,wr.t/WR_MS))+')';
  if(wr.t>=WR_MS){if(wr.i<wr.l.length-1)wrGo(1);else wr.t=WR_MS;}
}
function wrBind(el){
  let at=0,x0=0;const ctl=e=>e.target.closest('button,label,input');
  el.addEventListener('pointerdown',e=>{if(ctl(e)||!wr)return;at=performance.now();x0=e.clientX;wr.hold=true;});
  el.addEventListener('pointerup',e=>{if(!wr)return;const was=wr.hold;wr.hold=false;if(ctl(e)||!was)return;const box=el.querySelector('.wr-box').getBoundingClientRect(),dx=e.clientX-x0;if(e.clientX<box.left||e.clientX>box.right){closeWrapped();return;}if(Math.abs(dx)>50){wrGo(dx<0?1:-1);return;}if(performance.now()-at<350)wrGo(e.clientX<box.left+box.width*.32?-1:1);});
  el.addEventListener('pointercancel',()=>{if(wr)wr.hold=false;});
  document.addEventListener('visibilitychange',()=>{if(wr)wr.last=performance.now();});
  document.addEventListener('keydown',e=>{
    if(!wr)return;if(e.key==='Escape'){e.stopPropagation();closeWrapped();}else if(e.key==='ArrowRight')wrGo(1);else if(e.key==='ArrowLeft')wrGo(-1);
    else if(e.key==='Tab'){const f=[...el.querySelectorAll('button,input')].filter(x=>x.offsetParent),i=f.indexOf(document.activeElement);e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus();}
    else if(!ctl(e))e.stopPropagation();
  },true);
}
// The same slide as a 1080 x 1920 picture
async function wrImage(s,hide){
  const W=1080,H=1920,cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d'),v=x=>hide?wrHide(x):String(x),fg=s.fg||'#fff8ea',ac=s.fg||s.ac;
  await Promise.all(['400 100px "Rozha One"','400 40px "Anek Latin"','650 40px "Anek Latin"'].map(f=>document.fonts.load(f,'A₹').catch(()=>{})));
  wrPaint(c,W,H,2.4,s);c.textBaseline='alphabetic';
  const wrap=(t,f,mw)=>{c.font=f;const o=[];let l='';t.split(' ').forEach(q=>{const n=l?l+' '+q:q;if(l&&c.measureText(n).width>mw){o.push(l);l=q;}else l=n;});if(l)o.push(l);return o;};
  const L=(s.list||[]),big=v(s.big);let fs=s.last?120:190,bl;for(;;fs-=8){bl=wrap(big,`400 ${fs}px "Rozha One"`,920);c.font=`400 ${fs}px "Rozha One"`;if(fs<=72||(bl.length<=2&&bl.every(q=>c.measureText(q).width<=920)))break;}
  const h=s.h?wrap(v(s.h),'650 54px "Anek Latin"',920):[],sub=s.sub&&!s.cover?wrap(v(s.sub),'400 42px "Anek Latin"',920):[],hh=70+bl.length*fs*1.02+h.length*66+(h.length?14:0)+L.length*92+(L.length?34:0)+(sub.length?26+sub.length*56:0);
  let y=H-190-hh;c.fillStyle=ac;c.font='650 44px "Anek Latin"';c.fillText(s.k,80,y+44);y+=70;c.fillStyle=fg;c.font=`400 ${fs}px "Rozha One"`;bl.forEach(q=>{y+=fs*1.02;c.fillText(q,76,y-fs*.12);});if(h.length)y+=14;c.font='650 54px "Anek Latin"';h.forEach(q=>{y+=66;c.fillText(q,80,y-10);});
  if(L.length)y+=34;L.forEach(q=>{c.globalAlpha=.16;c.fillStyle=fg;c.beginPath();c.roundRect(80,y,920,78,14);c.fill();if(q[2]){c.globalAlpha=.3;c.beginPath();c.roundRect(80,y,920*Math.max(.06,q[2]),78,14);c.fill();}c.globalAlpha=1;c.fillStyle=fg;c.font='400 40px "Anek Latin"';let nm=v(q[0]);const val=v(q[1]);c.font='650 40px "Anek Latin"';const vw=c.measureText(val).width;c.fillText(val,972-vw,y+53);c.font='400 40px "Anek Latin"';while(nm.length>3&&c.measureText(nm).width>850-vw)nm=nm.replace(/…$/,'').slice(0,-1).trimEnd()+'…';c.fillText(nm,108,y+53);y+=92;});
  if(sub.length)y+=26;c.font='400 42px "Anek Latin"';sub.forEach(q=>{y+=56;c.fillText(q,80,y-10);});
  c.globalAlpha=.75;c.font='650 36px "Anek Latin"';if(!s.last)c.fillText('LifeOS Wrapped'+(s.cover?'':', '+wr.name),80,H-90);c.globalAlpha=1;
  return new Promise(r=>cv.toBlob(r,'image/png'));
}
async function wrShare(b){
  const s=wr.l[wr.i];wr.hold=true;b.disabled=true;
  try{
    const f=new File([await wrImage(s,$('#wr-hide').checked)],'lifeos-wrapped-'+wr.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+(wr.i+1)+'.png',{type:'image/png'});
    if(matchMedia('(pointer:coarse)').matches&&navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f]});
    else{const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),4000);toast('Picture saved','good');}
  }catch(e){if(e.name!=='AbortError')toast('Could not save the picture. Try once more.','bad');}
  if(wr){wr.hold=false;wr.last=performance.now();}b.disabled=false;
}

// ── Posters that open it ───────────────────────────────────────
const WR_POSTER={week:{art:'rays',bg:'#c2185b',a2:'#e0447f',ac:'#ffd97a'},month:{art:'arches',bg:'#0a6b63',a2:'#13857b',ac:'#ffd97a'},year:{art:'petals',bg:'#3a1668',a2:'#5a2a98',ac:'#f3c95a'}};
const wrPoster=(k,off,sm)=>{const r=wrRange(k,off);return`<button class="wr-p ${sm?'sm':''}" onclick="openWrapped('${k}',${off})"><canvas data-k="${k}" aria-hidden="true"></canvas><span><b>${E(r.name)}</b><small>${sm?'Play':r.live?'So far':'Play'}</small></span></button>`;};
function wrDraw(root){root.querySelectorAll('.wr-p canvas').forEach(cv=>{const w=cv.clientWidth,h=cv.clientHeight;if(!w)return;cv.width=w*2;cv.height=h*2;const c=cv.getContext('2d');c.scale(2,2);const s=WR_POSTER[cv.dataset.k],vh=Math.min(h*1.75,w*1.9);c.fillStyle=s.bg;c.fillRect(0,0,w,h);const vw=Math.min(w,vh*.62);c.translate((w-vw)/2,0);WR_ART[s.art](c,vw,vh,2.2,s);});}
function renderWrCard(){const el=$('#d-wrapped');if(!el)return;if(!el.innerHTML){el.innerHTML=`<div class="dash-head"><h2>Wrapped</h2><button class="link" onclick="navigate('wrapped')">Older ones</button></div><div class="wr-row"></div>`;new ResizeObserver(()=>wrDraw(el)).observe(el);}const h=['week','month','year'].map(k=>wrPoster(k,0)).join('');const row=el.lastChild;if(row.dataset.h!==h){row.innerHTML=h;row.dataset.h=h;wrDraw(el);}}
function renderWrapped(){
  const el=$('#wr-page'),old=(k,n)=>Array.from({length:n},(_,i)=>i+1).filter(i=>wrHas(k,i)),W=old('week',8),M=old('month',18),Y=old('year',4),sec=(t,k,l)=>l.length?`<h2 class="sec-head mt16">${t}</h2><div class="wr-row old">${l.map(i=>wrPoster(k,i,1)).join('')}</div>`:'';
  el.innerHTML=`<p class="text-dim mb14">Your numbers as a story. Tap one to play it. You can save any slide as a picture, with amounts hidden.</p><div class="wr-row">${['week','month','year'].map(k=>wrPoster(k,0)).join('')}</div>${sec('Older months','month',M)}${sec('Older weeks','week',W)}${sec('Older years','year',Y)}`;wrDraw(el);
}
addEventListener('resize',()=>{if($('#page-wrapped.active'))wrDraw($('#wr-page'));});
