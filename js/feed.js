// ═══════════════════════════════════════════════════════════════
// LIFEFEED — journal with moods, tags you own, prompts and memories
// ═══════════════════════════════════════════════════════════════
const MOODS=[['5','😄','Great'],['4','🙂','Good'],['3','😐','Okay'],['2','😕','Low'],['1','😞','Rough']];
const PROMPTS=['What made you smile today?','What did you learn that you want to remember?','What drained you today, and what will you change?','Who helped you today?','What are you avoiding?','What would make tomorrow a good day?','One thing you are proud of this week.','What did you spend on that was worth every rupee?'];
let lfTag='',lfFilter='';
function lfCalcStreak(){
  if(!DB.posts.length) return 0;
  const days = new Set(DB.posts.map(p=>p.date));
  let streak = 0;
  let d = new Date();
  for(let i=0; i<365; i++){
    const ds = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    if(days.has(ds)) streak++;
    else if(i>0) break;
    d.setDate(d.getDate()-1);
  }
  return streak;
}
function lfTimeAgo(ts){
  const diff = Date.now() - ts;
  const s = Math.floor(diff/1000);
  const m = Math.floor(s/60);
  const h = Math.floor(m/60);
  const d = Math.floor(h/24);
  if(s < 60)  return 'just now';
  if(m < 60)  return m + 'm ago';
  if(h < 24)  return h + 'h ago';
  if(d < 30)  return d + 'd ago';
  return new Date(ts).toLocaleDateString('en-IN',{day:'2-digit',month:'short'});
}
let ffMood='',ffSort='new',ffFrom='',ffView='all';
function ffTags(){const s=DB.settings.feed||(DB.settings.feed={});if(!s.tags)s.tags=[['win','Win','#e9c46a'],['loss','Loss','#ff7d8c'],['learning','Learning','#86a8ff'],['money','Money','#4fd6a0'],['mood','Mood','#c39bff'],['idea','Idea','#6fd6d3'],['gratitude','Grateful','#ffab7a']].map(([id,name,color])=>({id,name,color}));return s.tags;}
function lfComposer(){
  const t=$('#lf-tags-row');if(!t)return;
  t.innerHTML=ffTags().map(x=>`<button class="tag ${lfTag===x.id?'on':''}" style="--c:${x.color}" onclick="lfTag=lfTag==='${x.id}'?'':'${x.id}';lfComposer()">${E(x.name)}</button>`).join('')+`<button class="link" onclick="ffEditTags()">Edit tags</button>`;
  $('#lf-moods').innerHTML=MOODS.map(m=>`<button class="${ffMood===m[0]?'on':''}" title="${m[2]}" aria-label="${m[2]}" onclick="ffMood=ffMood==='${m[0]}'?'':'${m[0]}';lfComposer()">${m[1]}</button>`).join('');
}
function lfCharCount(){const n=$('#lf-textarea').value.length;$('#lf-char-count').textContent=n+' of 2000';$('#lf-post-btn').disabled=!n||n>2000;}
function lfPrompt(){const t=$('#lf-textarea');t.placeholder=lgPick(PROMPTS);t.focus();}
function lfPost(){
  const t=$('#lf-textarea'),x=t.value.trim();if(!x||x.length>2000)return;
  DB.posts.unshift({id:uid(),text:x,tag:lfTag,mood:ffMood,private:$('#lf-private').checked,ts:Date.now(),date:today(),liked:false,likes:0,bookmarked:false,pinned:false,replies:[]});
  t.value='';lfTag='';ffMood='';$('#lf-private').checked=false;lfCharCount();saveDB();renderLifeFeed();toast('Posted','good');
}
function ffEditTags(){openModal('Your tags',ffTags().map(t=>`<div class="bill-row"><i class="dot" style="background:${t.color}"></i><b style="flex:1">${E(t.name)}</b><button class="btn btn-outline btn-xs" onclick="ffEditTag('${t.id}')">Edit</button></div>`).join('')+'<button class="btn btn-amber mt16" onclick="ffEditTag()">Add a tag</button>');}
function ffEditTag(id){const l=ffTags(),t=l.find(x=>x.id===id)||{color:'#e9c46a'};openEditor({title:id?'Edit tag':'New tag',value:t,fields:[{k:'name',label:'Name',req:1},{k:'color',label:'Colour',type:'color'}],del:id?()=>{DB.settings.feed.tags=l.filter(x=>x.id!==id);saveDB();renderLifeFeed();}:null,onSave:o=>{if(id)Object.assign(t,o);else l.push({id:uid(),...o});saveDB();renderLifeFeed();}});}
function ffEdit(id){const p=DB.posts.find(x=>x.id===id);openEditor({title:'Edit post',value:p,fields:[{k:'text',label:'Post',type:'area',rows:7,req:1},{k:'tag',label:'Tag',type:'select',opts:[['','None'],...ffTags().map(t=>[t.id,t.name])]},{k:'mood',label:'Mood',type:'select',opts:[['','Not set'],...MOODS.map(m=>[m[0],m[1]+' '+m[2]])]},{k:'date',label:'Date',type:'date',req:1},{k:'private',label:'Keep it from LifeGram',type:'check'}],del:()=>lfDelete(id),onSave:o=>{if(o.date!==p.date)p.ts=+new Date(o.date+'T12:00');Object.assign(p,o,{edited:Date.now()});saveDB();renderLifeFeed();}});}
function lfDelete(id){const p=DB.posts.find(x=>x.id===id);if(!p)return;binAdd('posts',p);DB.posts=DB.posts.filter(x=>x.id!==id);saveDB();renderLifeFeed();toast('Post deleted','info');const u=document.createElement('button');u.textContent='Undo';u.onclick=()=>binRestore(0);$('#toast').appendChild(u);}
function ffFlip(id,k){const p=DB.posts.find(x=>x.id===id);p[k]=!p[k];if(k==='liked')p.likes=Math.max(0,(p.likes||0)+(p[k]?1:-1));if(k==='pinned')p.pinned=p[k];saveDB();renderLifeFeed();}
function ffShare(id){const p=DB.posts.find(x=>x.id===id);lgAdd([lgSay('user','userpost',p.text.slice(0,600),{likes:0})]);saveDB();navigate('lifegram');lgSetTab('feed');lgReact(DB.lifegram.posts[0],p.text.slice(0,600),null);}
function lfReply(id){const i=$('#reply-input-'+id),t=i.value.trim(),p=DB.posts.find(x=>x.id===id);if(!t||!p)return;(p.replies=p.replies||[]).push({id:uid(),text:t,ts:Date.now()});p._open=1;saveDB();renderLifeFeed();}
function lfPostHTML(p){
  const t=ffTags().find(x=>x.id===p.tag),m=MOODS.find(x=>x[0]===p.mood);
  return`<article class="lp ${p.pinned?'pin':''}" id="post-${p.id}"><span class="face" style="--c:${t?t.color:'var(--amber)'}">${m?m[1]:'C'}</span><div class="lp-b"><header><b>Charan</b><span>${lfTimeAgo(p.ts)}${p.edited?', edited':''}${p.private?', private':''}</span>${t?`<em style="color:${t.color}">${E(t.name)}</em>`:''}</header><p>${E(p.text).replace(/\n/g,'<br>')}</p>
    <footer><button class="${p.liked?'on':''}" aria-label="Like" onclick="ffFlip('${p.id}','liked')">${ico('heart')}${p.likes||0}</button><button aria-label="Notes" onclick="DB.posts.find(x=>x.id==='${p.id}')._open^=1;renderLifeFeed()">${ico('message-circle')}${(p.replies||[]).length}</button><button class="${p.bookmarked?'on':''}" aria-label="Save" onclick="ffFlip('${p.id}','bookmarked')">${ico('bookmark')}</button><button class="${p.pinned?'on':''}" aria-label="Pin" onclick="ffFlip('${p.id}','pinned')">${ico('pin')}</button>${p.private?'':`<button aria-label="Send to LifeGram" title="Send to LifeGram" onclick="ffShare('${p.id}')">${ico('messages-square')}</button>`}<button aria-label="${p.archived?'Unarchive':'Archive'}" title="${p.archived?'Unarchive':'Archive'}" onclick="ffFlip('${p.id}','archived')">${ico('archive')}</button><button aria-label="Edit" onclick="ffEdit('${p.id}')">${ico('pencil-line')}</button></footer>
    ${p._open?`<div class="lp-c">${(p.replies||[]).map(r=>`<div><div><p>${E(r.text)}</p><small class="text-dim">${lfTimeAgo(r.ts)}</small></div></div>`).join('')}</div><div class="lp-r"><input id="reply-input-${p.id}" aria-label="Add a note" placeholder="Add a note to this" onkeydown="if(event.key==='Enter')lfReply('${p.id}')"/><button class="btn btn-amber btn-sm" onclick="lfReply('${p.id}')">Add</button></div>`:''}</div></article>`;
}
function renderLifeFeed(){
  const f=$('#lf-feed');if(!f)return;lfComposer();const q=($('#lf-search').value||'').toLowerCase().trim();
  let l=DB.posts.filter(p=>ffView==='archived'?p.archived:!p.archived);
  if(ffView==='saved')l=l.filter(p=>p.bookmarked);if(lfFilter)l=l.filter(p=>p.tag===lfFilter);if(ffFrom)l=l.filter(p=>(p.date||'').startsWith(ffFrom));if(q)l=l.filter(p=>(p.text+' '+(p.replies||[]).map(r=>r.text).join(' ')).toLowerCase().includes(q));
  l.sort((a,b)=>(b.pinned?1:0)-(a.pinned?1:0)||(ffSort==='old'?a.ts-b.ts:ffSort==='liked'?(b.likes||0)-(a.likes||0)||b.ts-a.ts:b.ts-a.ts));
  f.innerHTML=l.length?l.slice(0,120).map(lfPostHTML).join(''):`<div class="empty"><h3>${q||lfFilter||ffFrom||ffView!=='all'?'Nothing matches':'Your journal is empty'}</h3><p>${q||lfFilter||ffFrom||ffView!=='all'?'Clear a filter to see more.':'Write one line about today.'}</p></div>`;
  $('#lf-filters').innerHTML=[['','All tags'],...ffTags().map(t=>[t.id,t.name])].map(t=>`<button class="ql-chip ${lfFilter===t[0]?'on':''}" onclick="lfFilter='${t[0]}';renderLifeFeed()">${E(t[1])}</button>`).join('');
  $$('#lf-views button').forEach(b=>b.classList.toggle('on',b.dataset.v===ffView));
  const A=DB.posts.filter(p=>!p.archived),days=new Set(A.map(p=>p.date)),w30=Array.from({length:30},(_,i)=>dayAt(today(),i-29)),md=w30.map(d=>{const x=A.filter(p=>p.date===d&&p.mood);return x.length?total(x,p=>+p.mood)/x.length:0;}),ms=md.filter(Boolean);
  $('#lf-streak-num').textContent=lfCalcStreak();
  $('#lf-stats').innerHTML=[['Posts',A.length],['Days written',days.size],['Words',total(A,p=>(p.text||'').split(/\s+/).length).toLocaleString('en-IN')],['Average mood',ms.length?MOODS.find(m=>+m[0]===Math.round(total(ms,x=>x)/ms.length))[1]:'Not set']].map(x=>`<div class="tile"><span>${x[0]}</span><b>${x[1]}</b></div>`).join('');
  $('#lf-moodline').innerHTML=ms.length?`<div class="moodbars">${md.map((m,i)=>`<i title="${qlDay(w30[i])}" style="height:${m?m*20:4}%;${m?'background:'+(m>=4?'var(--green)':m>=3?'var(--amber)':'var(--red)'):''}" onclick="openDay('${w30[i]}')"></i>`).join('')}</div><p class="text-dim text-sm">Mood over 30 days</p>`:'<p class="text-dim">Pick a face when you post to see your mood over time.</p>';
}
async function ffReflect(b){
  b.disabled=true;b.textContent='Reading your week…';const l=DB.posts.filter(p=>p.date>ymdLocal(daysAgo(14))&&!p.archived&&!p.private).map(p=>p.date+(p.mood?' mood '+p.mood+'/5':'')+': '+String(p.text||'').slice(0,300));
  if(!l.length)toast('Write a few posts first','bad');else try{const a=await qlAsk('Here are my recent journal entries. In 4 to 6 warm, honest sentences tell me the themes you notice, one thing to be proud of, and one gentle question to think about. Do not diagnose or label me.\n'+l.join('\n'),{});openModal('Your last two weeks',`<div class="ai-out" style="margin:0">${E(a)}</div><button class="btn btn-outline mt16" onclick="closeModal()">Close</button>`);}catch(e){toast(_isTransient(e.message)?'Mommo is at the free limit. Try in a minute.':e.message,'bad');}
  b.disabled=false;b.textContent='Reflect on my last two weeks';
}
function ffExport(){saveFile('lifefeed.txt',[...DB.posts].sort((a,b)=>a.ts-b.ts).map(p=>p.date+(p.tag?' ['+((ffTags().find(t=>t.id===p.tag)||{}).name||p.tag)+']':'')+'\n'+p.text).join('\n\n'),'text/plain');}
