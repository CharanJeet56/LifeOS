// ═══════════════════════════════════════════════════════════════
// PEOPLE — who everyone is, and the desk each of them runs
// A desk watches one real number from your life. Green is fine, red needs you.
// Names, stories and desks can all be edited in the app.
// ═══════════════════════════════════════════════════════════════
const monthOf=(f,ym=ymNow())=>inYm(DB.expenses,ym).filter(e=>!e.fund&&f(e)),usualOf=f=>median([1,2,3].map(n=>ymAdd(ymNow(),-n)).filter(m=>inYm(DB.expenses,m).length).map(m=>total(monthOf(f,m))));
const DESKS={
  limit:['Daily limit',()=>{const s=safeToSpend();return[fmt(Math.abs(s.safe))+(s.safe>=0?' safe to spend today':' over the limit today'),s.safe>=0,'Log an expense','openQuickLog()'];}],
  budget:['Monthly budget',()=>{const s=safeToSpend(),d=new Date(),p=s.budget?s.spent/s.budget:0,day=d.getDate()/new Date(d.getFullYear(),d.getMonth()+1,0).getDate();return s.budget?[Math.round(p*100)+'% of the budget used, '+Math.round(day*100)+'% of the month gone',p<=day+.05,'Open budget',"closeModal();lgSetTab('gov')"]:['No budget set yet',false,'Make one',"closeModal();lgSetTab('gov')"];}],
  waste:['Wasted money',()=>{const w=total(monthOf(e=>e.tag==='Waste')),t=total(monthOf(()=>true));return[fmt(w)+' marked as waste this month',w<=t*ctl('money.waste')/100,'See expenses',"navigate('finance')"];}],
  food:['Food money',()=>{const f=e=>e.cat==='Food',n=total(monthOf(f)),u=usualOf(f);return[fmt(n)+' on food this month'+(u?', usual is '+fmt(Math.round(u)):''),!u||n<=u,'See expenses',"navigate('finance')"];}],
  fun:['Fun money',()=>{const f=e=>/entertain|movie|party|outing/i.test(e.cat||''),n=total(monthOf(f)),u=usualOf(f);return[n?fmt(n)+' spent on fun this month':'No fun money used this month',!u||n<=u*1.2,'See expenses',"navigate('finance')"];}],
  big:['Biggest spend',()=>{const a=ymdLocal(daysAgo(7)),l=DB.expenses.filter(e=>e.date>a&&e.date<=today()&&e.cat!=='EMI'&&!e.fund&&!isPrivate(e.desc)).sort((x,y)=>y.amount-x.amount)[0];return l?[fmt(l.amount)+' on '+(l.desc||l.cat)+', biggest this week',l.amount<=ctl('money.big'),'See expenses',"navigate('finance')"]:['No big spend this week',true,'Log an expense','openQuickLog()'];}],
  gaps:['Missing days',()=>{const g=qlGapDays();return[g.length?g.length+' day'+(g.length>1?'s':'')+' with no expense logged':'Every day is logged',!g.length,'Fill them',g.length?`openQuickLog('','${g[0]}')`:'openQuickLog()'];}],
  save:['Savings',()=>{const i=total(inYm(DB.income,ymNow())),o=total(monthOf(()=>true)),d=Math.round(i-o);return[d>=0?fmt(d)+' saved this month':fmt(-d)+' more spent than earned this month',d>=0,'See analytics',"navigate('analytics')"];}],
  bills:['Bills ahead',()=>{const s=safeToSpend();return[s.bills?fmt(Math.round(s.bills))+' of bills still to come this month':'No bills left this month',s.remain>=0,'Open autopilot',"navigate('autopilot')"];}],
  purse:['Tax purse',()=>{const l=purseLeft(),i=idleInfo();return[l>0?fmt(l)+' in the purse':'The purse is empty',!i||i.days<14,'Open the purse',"closeModal();lgSetTab('gov')"];}],
  study:['Study hours',()=>{const h=total(DB.studyLog.filter(s=>s.date>ymdLocal(daysAgo(7))),s=>s.hrs);return[h.toFixed(1)+' of '+STUDY_GOAL+' hours in the last 7 days',h>=ctl('study.ok'),'Log study',"navigate('skills')"];}],
  skills:['Skills',()=>{const d=total(DB.skills,s=>s.comp),t=total(DB.skills,s=>s.total);return[t?d+' of '+t+' skill steps done':'No skill added yet',t>0&&d/t>=.5,'Open skills',"navigate('skills')"];}],
  late:['Late tasks',()=>{const n=DB.tasks.filter(x=>!x.done&&x.due&&x.due<today()).length;return[n?n+' task'+(n>1?'s are':' is')+' late':'Nothing is late',!n,'Open tasks',"navigate('tasks')"];}],
  due:['Today’s plan',()=>{const n=DB.tasks.filter(x=>!x.done&&x.due===today()).length,o=DB.tasks.filter(x=>!x.done).length;return[n?n+' task'+(n>1?'s':'')+' due today':o?'Nothing due today, '+o+' still open':'The list is empty',n<=4,'Plan the day',"navigate('tasks')"];}],
  wins:['Finished tasks',()=>{const n=DB.tasks.filter(x=>x.done&&x.doneDate>ymdLocal(daysAgo(7))).length;return[n+' task'+(n===1?'':'s')+' finished in 7 days',n>=ctl('task.wins'),'Open tasks',"navigate('tasks')"];}],
  habits:['Habits',()=>{const n=DB.habits.length,k=DB.habits.filter(h=>(h.log||[]).includes(today())).length;return[n?k+' of '+n+' habits done today':'No habit added yet',n>0&&k>=n/2,'Open habits',"navigate('tasks')"];}],
  hours:['Office hours',()=>{const m=monthStats(ymNow());return[m.avg?hm(m.avg)+' on a usual office day':'No office hours this month',!m.avg||m.avg<=hrCfg().lim,'Open work',"navigate('corporate')"];}],
  score:['Life score',()=>{const s=computeHealthScore().score;return[s+' out of 100',s>=ctl('score.ok'),'See dashboard',"navigate('dashboard')"];}],
  streak:['Streak',()=>{const s=royalStats().streak||0;return[s+' day'+(s===1?'':'s')+' in a row',s>=3,'See dashboard',"navigate('dashboard')"];}],
  goals:['Goals',()=>{const g=DB.goals.filter(x=>x.saved<x.target).sort((a,b)=>b.saved/b.target-a.saved/a.target)[0];return g?[Math.round(g.saved/g.target*100)+'% of '+plain(g.name||'your goal'),g.saved>0,'Open goals',"navigate('goals')"]:['No goal running',false,'Add a goal',"navigate('goals')"];}],
  laws:['Laws',()=>{const w=lgWorld(),n=openCases().length;return[n?n+' open court case'+(n>1?'s':''):w.laws.filter(l=>lawLive(l)).length+' laws in force, no open case',!n,n?'Go to court':'Open laws',`closeModal();lgSetTab('${n?'court':'laws'}')`];}],
  diary:['Announcements',()=>{const d=DB.posts.map(p=>p.date).sort().pop(),n=d?daysBetween(d,today()):null;return[n==null?'Nothing posted yet':n?'Last post '+n+' day'+(n>1?'s':'')+' ago':'Posted today',n!=null&&n<=3,'Write now',"lgWrite()"];}]
};
function deskOf(m){const d=DESKS[m.desk];if(!d)return null;try{const r=d[1]();return{name:d[0],text:r[0],ok:!!r[1],b:r[2],go:r[3]};}catch(e){return null;}}

// id or role: desk, story, wants, quote, secret
const DOSSIER={
  GG:['score','Ran a tiny office with one fan and made it the best team in the building.','To see you at number one, and to say it first.','Win first. Sleep later. Okay, sleep also.','Practises his big speeches to a mirror. The mirror has stopped clapping.'],
  Marco:['hours','Was a night guard who never missed one shift in nine years.','To see you leave the office on time, with the work done.','I asked nicely. That was the last time.','Cries at pet adoption videos. Blames dust.'],
  Krishna:['budget','Settles fights by asking one calm question that nobody can answer.','A plan so simple that even a bad day cannot break it.','Think two moves ahead, then smile.','He already knows the answer when he asks you the question.'],
  Anaya:['save','Has kept every bill since school, sorted by colour.','One full month where you save more than you spend.','The numbers are not angry. They are just honest.','Keeps one spreadsheet that lists all the other spreadsheets.'],
  Veer:['wins','Used to shout train names at a station. Everyone still hears that voice.','To cheer for three finished tasks every week.','LET HIM COOK!','Lost that voice once. The party had its most peaceful week ever.'],
  Tara:['goals','Was a school teacher who gave marks for trying.','To see one goal reach the finish line.','Good job. Now fix that one thing.','Writes thank you notes to the opposition. Unsigned.'],
  Ragar:['limit','Came up by reading other people’s bills out loud.','Thirty days with not one rupee over the limit.','Facts do not have feelings.','Buys coffee worth ₹300 and logs it as research.'],
  Dorian:['gaps','Wrote film reviews until every film disappointed him.','No blank days in the expense log. He hates mystery.','Wow. Shocking. Anyway.','Has watched the same comedy show eleven times.'],
  Mira:['waste','Once argued with a shop for forty minutes over two rupees. She won.','Zero rupees marked as waste, for one whole month.','Do you need it, or are you just bored?','Has nine unused notebooks. They were on sale.'],
  Kael:['big','Got banned from three group chats before lunch.','A big spend every week, so that he has something to shout about.','Screenshot taken.','Deletes half his posts because his mother comments on them.'],
  Nyra:['laws','Finished law school early, then took her own building to court over noise.','To see you keep a law so well that she has no case.','Let the record show.','Has never won an argument with her little brother.'],
  Ravi:['food','Ran a small mess where the dal was always honest.','Food money back to your usual number.','Fair is fair.','Orders biryani on the days he tells you to cook.'],
  Pinky:['fun','Knows who is not talking to whom in four different buildings.','A fun weekend that does not break the budget.','I am not saying anything, but listen.','Starts half of the rumours, then acts surprised.'],
  Bunty:['streak','Read a full encyclopedia during one power cut.','To see your streak pass a week.','Fun fact, nobody asked.','Made up one fact in 2019 and people still repeat it.'],
  Chotu:['diary','Sells the best chai near the House and hears every secret for free.','You, writing one honest line a day.','Drink first. Then decide.','Gives extra biscuits to people who are having a bad day.'],
  Leela:['purse','Reported on her own cousin’s wedding as breaking news.','To find out where every rupee of tax goes.','You heard it here first!','Her exclusive source is the chai stall.']
};
// Ready people for a party that has nobody. Picked by what the party does.
const RECRUITS={
  gossips:[['Zoya','Leader','Fun first, but never broke. Turns every small thing into a party','fun','Planned forty birthday parties and lost only one cake.','A great weekend that costs less than ₹500.','Vibes are free. The bill is not.','Goes home by ten and says the party went till two.'],
    ['Rocky','Reporter','Breathless breaking news, always exclusive, sometimes true','purse','Ran a one-man news channel from his scooter.','To find out where every rupee of tax goes.','You heard it here first!','His camera has been broken since June.'],
    ['Chintu','Fact machine','Drops odd true facts at the wrong moment','streak','Won a quiz show, then argued with the quiz master.','To see your streak pass a week.','Fun fact, nobody asked.','Googles things under the table.'],
    ['Meher','Storyteller','Soft voice, sharp memory, remembers what you said last month','diary','Collects other people’s diaries. With permission, she says.','You, writing one honest line a day.','That is going in the story.','Has never finished her own diary.']],
  neutral:[['Arjun','Leader','Calm and fair. Says the hard thing kindly, then helps fix it','score','Was a referee who never raised his voice and never changed a call.','Your life score over 75, and staying there.','Not against you. Not blind either.','Keeps a list of every time he was wrong. It has two lines.'],
    ['Savitri','Judge','Strict, fair, a little funny. Loves an honest answer','laws','Thirty years in court. Has heard every excuse, twice.','A month with an empty court.','Sit down. Speak the truth. Start.','Lets honest people off easy and pretends it was the law.'],
    ['Kabir','Coach','Pushes you, but knows when you need rest','habits','Trained a team that lost every match, then won the last one.','All habits done, five days in a row.','One more. Then rest.','Hates mornings more than you do.'],
    ['Nandini','Repair officer','Finds what broke, makes a small plan, checks on it','late','Fixes radios, chairs and bad weeks.','Zero late tasks by Sunday night.','Broken is just step one.','Has a drawer full of things she could not fix.']],
  advises:[['Ishaan','Leader','Practical and clear. Turns big problems into three small steps','due','Planned a whole city on the back of a bus ticket.','You, starting each day with only three tasks.','Less, but done.','Gets lost in his own city without a map.'],
    ['Rhea','Money engineer','Thinks in percent, finds small leaks before they get big','bills','Cut her building’s power bill in half with one switch.','No surprise bill, ever again.','Small leak, big loss.','Has fourteen accounts and one favourite.'],
    ['Dev','Time hacker','Guards your focus. Allergic to useless meetings','study','Left a big job because the meetings had meetings.','Ten real study hours every week.','Give me 25 minutes. No phone.','Lost a full weekend to a mobile game.'],
    ['Tanvi','Career strategist','Thinks two years ahead and works backwards','skills','Changed careers three times. Each one paid better.','You, ready for the next job before you apply.','Build the proof, then ask.','Still has her first rejection letter on the wall.']],
  defends:[['Aditi','Hype','Your loudest fan, with receipts','wins','Clapped first in every hall she ever sat in.','Three finished tasks every week.','That is my guy!','Practises her clap.'],['Om','Fair voice','Finds the good part of a bad day','goals','Ran a repair shop for broken plans.','One goal over the line.','Still counts.','Hides sweets in his desk.']],
  criticises:[['Bhanu','Budget hawk','Asks one question about every payment','waste','Checks the total before the waiter does.','Zero waste for a month.','Show me the bill.','Tips too much.'],['Sonal','Prosecutor','Calm, sharp, never forgets a date','laws','Won her first case at age nine, against a cousin.','No broken law this month.','Let the record show.','Loses her keys every day.']]
};
const PARTY_INFO={
  defends:['Protect you from bad noise and push you to the top','Never leaves your side on a bad day','Forgives you a bit too fast'],
  criticises:['Find the reason behind every slip and say it out loud','Nothing gets past them','Forgets to clap when you win'],
  gossips:['Keep life fun, and make sure everyone knows everything','Hears about it first','Cannot keep a secret for ten minutes'],
  neutral:['Fix mistakes without a fight and keep both sides honest','Trusted by every party','Takes too long to pick a side'],
  advises:['Turn every problem into three small steps','Plans that work in real life','Makes a chart before saying hello']
};
const PARTY_COLORS=['#4fd6a0','#ff7d8c','#86a8ff','#c39bff','#ff9f5a','#6fd6d3','#f0a0c8','#b8d27a'];

const dossierPut=(m,d)=>['desk','story','wants','quote','secret'].forEach((k,i)=>{if(!m[k])m[k]=d[i];});
function recruit(pid){
  const w=lgWorld(),p=w.parties.find(x=>x.id===pid);if(!p)return 0;const used=new Set(w.members.flatMap(m=>[m.id.toLowerCase(),m.name.toLowerCase()])),l=(RECRUITS[p.stance]||RECRUITS.neutral).filter(r=>!used.has(r[0].toLowerCase()));
  l.forEach(r=>{const m={id:r[0],name:r[0],party:pid,role:r[1],persona:r[2],on:true,face:''};dossierPut(m,r.slice(3));w.members.push(m);});return l.length;
}
function peopleSetup(w){ // once: give everyone a story and a desk, fill empty parties, split parties that share a colour
  if(w.v3||!cloudLoaded)return;w.v3=1;w.members.forEach(m=>{if(DOSSIER[m.id])dossierPut(m,DOSSIER[m.id]);});
  const seen=new Set();w.parties.forEach(p=>{if(seen.has(p.color))p.color=PARTY_COLORS.find(c=>!seen.has(c)&&!w.parties.some(x=>x.color===c))||p.color;seen.add(p.color);});
  w.parties.forEach(p=>{if(!w.members.some(m=>m.party===p.id))recruit(p.id);});saveDB();
}
function recruitNow(pid){const n=recruit(pid);saveDB();renderLifeGram();toast(n?n+' people joined':'Everyone here already joined. Add your own member.',n?'good':'info');}

// ── Who fights whom ────────────────────────────────────────────
function relOf(m){
  const l=lgActive().filter(x=>x.id!==m.id),pick=(a,s)=>a.length?a[Math.floor(luck(m.id+s)*a.length)]:null,st=(lgParty(m.party)||{}).stance;
  const foes=l.filter(x=>x.party!==m.party&&(st==='defends'?(lgParty(x.party)||{}).stance==='criticises':st==='criticises'?(lgParty(x.party)||{}).stance==='defends':true));
  return{rival:lgMember(m.rival)||pick(foes.length?foes:l.filter(x=>x.party!==m.party),'r'),friend:lgMember(m.friend)||pick(l.filter(x=>x.party===m.party),'f')};
}

// ── Profiles ───────────────────────────────────────────────────
function memberOpen(id){
  const m=lgMember(id);if(!m)return;const p=lgParty(m.party)||{},d=deskOf(m),r=relOf(m),f=m.fame||0,who=x=>x?`<button class="rel" onclick="memberOpen('${E(x.id)}')">${lgFace(x.id,'sm')}<span>${E(x.name)}</span></button>`:'<span class="text-dim">Nobody yet</span>',said=lgVisible().filter(x=>x.author===m.id).length,row=(k,v)=>v?`<div><dt>${k}</dt><dd>${E(v)}</dd></div>`:'';
  openModal('',`<div class="bio" style="--c:${p.color}"><header>${lgFace(m.id,'lg')}<div><h2>${E(m.name)}</h2><p><b>${E(m.role||'Member')}</b>, ${E(p.name||'')}</p></div></header>
    ${m.quote?`<blockquote>“${E(m.quote)}”</blockquote>`:''}
    ${d?`<div class="desk ${d.ok?'ok':'bad'}"><div><small>${E(m.name)} watches: ${E(d.name)}</small><b class="money">${E(d.text)}</b></div><button class="btn ${d.ok?'btn-outline':'btn-amber'} btn-sm" onclick="closeModal();${d.go.replace(/^closeModal\(\);/,'').replace(/"/g,'&quot;')}">${d.b}</button></div>`:''}
    <dl>${row('How they are',m.persona)}${row('Story',m.story)}${row('Wants',m.wants)}<div><dt>Rival</dt><dd>${who(r.rival)}</dd></div><div><dt>Close to</dt><dd>${who(r.friend)}</dd></div>
    ${m.secret?`<div><dt>Secret</dt><dd>${f>=SECRET_LIKES?E(m.secret):`<span class="locked">${ico('lock')} Like ${SECRET_LIKES-Math.max(0,f)} more of their posts to hear it</span>`}</dd></div>`:''}</dl>
    <p class="text-dim text-sm">${said} post${said===1?'':'s'} in the feed, ${Math.max(0,f)} like${f===1?'':'s'} from you</p>
    <div class="flex gap8 flex-wrap mt16"><button class="btn btn-amber" onclick="memberAsk('${E(m.id)}')">Ask them</button><button class="btn btn-outline" onclick="lgEditMember('${E(m.id)}')">Edit</button>${m.story?'':`<button class="btn btn-outline" onclick="memberWrite('${E(m.id)}')">${ico('sparkles')} Write their story</button>`}</div></div>`);
}
function memberAsk(id){const m=lgMember(id),d=deskOf(m);closeModal();lgSetTab('feed');const i=$('#lg-input');i.value='@'+m.name+' '+(d?(d.ok?'your desk is green. What should I do next?':'your desk is red: '+plain(d.text)+'. What should I do today?'):'what should I do today?');i.focus({preventScroll:true});i.setSelectionRange(i.value.length,i.value.length);}
let bioBusy=false;
async function memberWrite(id,quiet){
  const m=lgMember(id);if(!m||bioBusy)return;bioBusy=true;if(!quiet)toast('Writing about '+m.name+'…','info');
  try{const d=await lgCall({mode:'dossier',person:{name:m.name,role:m.role,persona:m.persona,party:(lgParty(m.party)||{}).name},desks:Object.entries(DESKS).map(([k,v])=>({key:k,watches:v[0]}))});if(d.error||!d.story)throw new Error(d.error||'empty');
    const x=lgMember(id);if(x){const c=(t,n)=>plain(lgClean(t||'')).slice(0,n);dossierPut(x,[DESKS[d.desk]?d.desk:'',c(d.story,180),c(d.wants,140),c(d.quote,90),c(d.secret,140)]);saveDB();}
  }catch(e){if(!quiet)toast('Could not write it now. Try again later.','bad');bioBusy=false;return;}
  bioBusy=false;renderLifeGram();if(!quiet)memberOpen(id);
}
function partyOpen(id){
  const w=lgWorld(),p=lgParty(id),l=w.members.filter(m=>m.party===id&&m.on!==false),i=PARTY_INFO[p.stance]||PARTY_INFO.neutral,ds=l.map(m=>[m,deskOf(m)]).filter(x=>x[1]),ok=ds.filter(x=>x[1].ok).length,a=l.find(m=>m.role==='Leader')||l[0],b=l.find(m=>m!==a),terms=w.terms.filter(t=>t.party===p.name).length+(lgPM()&&lgPM().party===id?1:0);
  const row=(k,v)=>v?`<div><dt>${k}</dt><dd>${E(v)}</dd></div>`:'';
  openModal('',`<div class="bio" style="--c:${p.color}"><header><span class="p-badge">${E(p.short)}</span><div><h2>${E(p.name)}</h2><p>“${E(p.motto||'')}”</p></div></header>
    <div class="gov-nums"><div><b>${ds.length?ok+' of '+ds.length:'0'}</b><span>desks green</span></div><div><b>${Math.round(w.pop[id]/(total(w.parties,x=>w.pop[x.id])||1)*100)}%</b><span>support</span></div><div><b>${terms}</b><span>time${terms===1?'':'s'} in power</span></div></div>
    <dl>${row('Main job',p.aim||i[0])}${row('Good at',p.strong||i[1])}${row('Weak at',p.weak||i[2])}${a&&b?row('Fight inside',p.fight||a.name+' wants it fast, '+b.name+' wants it done right. They have not had lunch together this week.'):''}</dl>
    ${ds.map(([m,d])=>`<button class="desk-row" onclick="memberOpen('${E(m.id)}')"><i class="${d.ok?'ok':'bad'}"></i><span><b>${E(m.name)}</b>, ${E(d.name)}<small class="money">${E(d.text)}</small></span>${ico('chevron-right')}</button>`).join('')}
    <div class="flex gap8 flex-wrap mt16"><button class="btn btn-outline" onclick="lgEditParty('${id}')">Edit party</button></div></div>`);
}

// ── People page ────────────────────────────────────────────────
const redDesks=()=>lgActive().map(m=>({m,d:deskOf(m)})).filter(x=>x.d&&!x.d.ok);
function renderPeople(){
  const w=lgWorld(),all=lgActive().map(deskOf).filter(Boolean),seen=new Set(),red=redDesks().filter(x=>!seen.has(x.d.name)&&seen.add(x.d.name)).slice(0,5);
  const top=all.length?`<section class="card mb14"><div class="flex justify-between items-center flex-wrap gap8"><div class="sec-head" style="margin:0">Desks</div><b class="desk-n">${all.filter(d=>d.ok).length} of ${all.length} green</b></div><p class="text-dim">Every member watches one real number of yours. ${red.length?'These need you now.':'All good today. Main character energy.'}</p>${red.map(({m,d})=>`<div class="alert"><button class="who" onclick="memberOpen('${E(m.id)}')">${lgFace(m.id)}<span><b>${E(m.name)}</b>, ${E(d.name)}<small class="money">${E(d.text)}</small></span></button><button class="btn btn-outline btn-sm" onclick="${d.go.replace(/^closeModal\(\);/,'').replace(/"/g,'&quot;')}">${d.b}</button></div>`).join('')}</section>`:'';
  $('#lg-people').innerHTML=top+`<div class="flex gap8 mb14 flex-wrap"><button class="btn btn-amber btn-sm" onclick="lgEditMember()">Add a member</button><button class="btn btn-outline btn-sm" onclick="lgEditParty()">Start a party</button></div>`+w.parties.map(p=>{const l=w.members.filter(m=>m.party===p.id);return`<div class="card mb14 party" style="--c:${p.color}"><header><div><h3>${E(p.name)}</h3><p>“${E(p.motto||'')}”</p></div><button class="btn btn-outline btn-sm" onclick="partyOpen('${p.id}')">Look inside</button></header>${l.length?`<div class="ppl">${l.map(m=>{const d=m.on===false?null:deskOf(m);return`<button class="${m.on===false?'off':''}" onclick="memberOpen('${E(m.id)}')">${lgFace(m.id)}<span><b>${E(m.name)}</b><small>${E(m.role||'')}${d?', '+E(d.name.toLowerCase()):''}</small></span>${d?`<i class="dot-s ${d.ok?'ok':'bad'}" title="${d.ok?'Fine':'Needs you'}"></i>`:''}</button>`;}).join('')}</div>`:`<div class="mt8"><p class="text-dim mb14">Nobody here yet.</p><button class="btn btn-amber btn-sm" onclick="recruitNow('${p.id}')">Bring in people</button></div>`}</div>`;}).join('');
}
