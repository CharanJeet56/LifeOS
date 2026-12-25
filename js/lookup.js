// ═══════════════════════════════════════════════════════════════
// LOOKUP — reads the question, searches the whole history, does the maths here
// The AI is good at talking and bad at counting, so it gets finished answers, not a pile of rows.
// ═══════════════════════════════════════════════════════════════
const LK_MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'];
const LK_NUM={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twelve:12,a:1,an:1,couple:2,few:3};
const LK_SKIP=new Set('what which when where how much many the and for did have has was were are is in on of to my me ive i’ve i made make spend spent spending expense expenses most repetitive repeated highest biggest largest lowest smallest total last past this that month months week weeks day days year years today yesterday from till until between with about tell show give list any all ever been can you please money rupees amount cost paid pay average usual usually per each every more less than often frequent frequently common top per cent percent'.split(' ').concat(LK_MONTHS));

// The period a question is about, or null when it names none
function lkRange(q){
  const s=q.toLowerCase(),t=today(),y=+t.slice(0,4),end=ym=>dayAt(ymAdd(ym,1)+'-01',-1),R=(a,b,name)=>({from:a,to:b>t?t:b,name});let m;
  if((m=s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/)))return R(m[0],m[0],m[0]);
  if(/\byesterday\b/.test(s)){const d=dayAt(t,-1);return R(d,d,'yesterday');}
  if((m=s.match(/\b(?:last|past|previous|recent)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|couple|few)\s*(?:of\s+)?(day|week|month|year)s?/))){
    const n=+m[1]||LK_NUM[m[1]],u=m[2];return R(u==='day'?dayAt(t,-n+1):u==='week'?dayAt(t,-7*n+1):u==='month'?(d=>dayAt(ymAdd(t.slice(0,7),-n)+'-01',Math.min(+t.slice(8),+end(ymAdd(t.slice(0,7),-n)).slice(8))-1))():(y-n)+t.slice(4),t,'the last '+n+' '+u+(n>1?'s':''));}
  const hits=[];LK_MONTHS.forEach((name,i)=>{const r=new RegExp('\\b('+name+(name==='may'?'':'|'+name.slice(0,3)+(name==='september'?'|sept':''))+')\\b(?:\\s*,?\\s*(20\\d\\d))?','g');let x;while((x=r.exec(s))){if(name==='may'&&!x[2]&&!/\b(in|for|of|since|from|and|to|till|during|this|last)\s+may\b/.test(s))continue;hits.push([x.index,i,x[2]]);}});
  if(hits.length){hits.sort((a,b)=>a[0]-b[0]);const ym=h=>{const mm=String(h[1]+1).padStart(2,'0');let yy=h[2]?+h[2]:y;if(!h[2]&&yy+'-'+mm>t.slice(0,7))yy--;return yy+'-'+mm;},l=hits.map(ym).sort(),a=l[0],b=/\bsince\b|\bfrom\b(?!.*\b(to|till|until)\b)/.test(s)&&l.length===1?t.slice(0,7):l[l.length-1];
    if(l.length===1){const dm=s.match(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?'+LK_MONTHS[hits[0][1]].slice(0,3)))||s.match(new RegExp(LK_MONTHS[hits[0][1]].slice(0,3)+'\\w*\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\d)'));if(dm&&+dm[1]>=1&&+dm[1]<=31&&a===b){const d=a+'-'+dm[1].padStart(2,'0');return R(d,d,d);}}
    return R(a+'-01',end(b),a===b?monthName(a)+' '+a.slice(0,4):monthName(a)+' to '+monthName(b)+' '+b.slice(0,4));}
  if(/\blast month\b|\bprevious month\b/.test(s)){const a=ymAdd(t.slice(0,7),-1);return R(a+'-01',end(a),monthName(a)+' '+a.slice(0,4));}
  if(/\bthis month\b|\bcurrent month\b/.test(s))return R(t.slice(0,7)+'-01',t,'this month');
  if(/\blast week\b|\bthis week\b/.test(s))return /last week/.test(s)?R(dayAt(lgMonday(),-7),dayAt(lgMonday(),-1),'last week'):R(lgMonday(),t,'this week');
  if(/\blast year\b/.test(s))return R((y-1)+'-01-01',(y-1)+'-12-31','last year');if(/\bthis year\b/.test(s))return R(y+'-01-01',t,'this year');
  if((m=s.match(/\bin (20\d\d)\b/)))return R(m[1]+'-01-01',m[1]+'-12-31',m[1]);
  if(/\btoday\b/.test(s))return R(t,t,'today');
  if(/\b(ever|all time|overall|till now|so far|in total|entire|whole history)\b/.test(s)){const f=DB.expenses.map(e=>e.date).filter(Boolean).sort()[0]||t;return R(f,t,'all time');}
  return null;
}
const lkKey=d=>String(d||'').toLowerCase().replace(/\s+-\s+.*$/,'').replace(/[^\p{L}\s]/gu,' ').replace(/\s+/g,' ').trim().replace(/s$/,'');
const lkLoan=e=>e.cat==='EMI'||isPrivate(e.desc);
const lkName=e=>lkLoan(e)&&privacy().mask?'a commitment':e.desc||e.cat;
const lkRow=e=>e?{date:e.date,amount:e.amount,what:lkName(e),category:e.cat,...(e.tag?{tag:e.tag}:{})}:null;
function lkRepeats(l){const g={};l.forEach(e=>{const k=lkKey(e.desc||e.cat);if(!k)return;const x=g[k]=g[k]||{what:e.desc||e.cat,times:0,total:0};x.times++;x.total+=e.amount;});return Object.values(g).filter(x=>x.times>1).sort((a,b)=>b.times-a.times||b.total-a.total).map(x=>({...x,total:Math.round(x.total),average:Math.round(x.total/x.times)}));}
const lkBy=(l,f)=>Object.fromEntries(Object.entries(l.reduce((o,e)=>{const k=f(e)||'Other';o[k]=(o[k]||0)+e.amount;return o;},{})).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,Math.round(v)]));

function buildLookup(q,before){
  let r=lkRange(q),assumed=false;for(let i=before.length-1;!r&&i>=0&&i>=before.length-4;i--)if(before[i].role==='user')r=lkRange(before[i].text);
  if(!r){assumed=true;r={from:dayAt(ymAdd(ymNow(),-4)+'-01',Math.min(+today().slice(8),28)-1),to:today(),name:'the last 4 months'};}
  const inR=d=>d&&d>=r.from&&d<=r.to,all=DB.expenses.filter(e=>e.date&&e.date<=today()),l=all.filter(e=>inR(e.date)),big=l.slice().sort((a,b)=>b.amount-a.amount),own=big.filter(e=>!lkLoan(e)),days={};l.forEach(e=>days[e.date]=(days[e.date]||0)+e.amount);
  const top=Object.entries(days).sort((a,b)=>b[1]-a[1])[0],inc=DB.income.filter(i=>inR(i.date)),words=[...new Set(q.toLowerCase().replace(/[^\p{L}\s]/gu,' ').split(/\s+/).filter(x=>x.length>2&&!LK_SKIP.has(x)))];
  const found=words.map(k=>{const s=k.replace(/s$/,''),m=all.filter(e=>((e.desc||'')+' '+(e.cat||'')).toLowerCase().includes(s)&&!lkLoan(e));if(!m.length)return null;const w=m.filter(e=>inR(e.date));return{word:k,inPeriod:{times:w.length,total:Math.round(total(w))},allTime:{times:m.length,total:Math.round(total(m)),first:m.map(e=>e.date).sort()[0],last:m.map(e=>e.date).sort().pop()},rows:(w.length?w:m).slice(-25).map(lkRow)};}).filter(Boolean).slice(0,4);
  const months={};all.forEach(e=>{const k=e.date.slice(0,7);(months[k]=months[k]||[]).push(e);});
  return{
    note:'EXACT ANSWERS worked out by the app from the full history. Trust these over everything else in the snapshot. Answer the question directly in the first sentence, with the name, the amount, the date or the count. When asked for the highest expense, give biggestExpense, and if that is a commitment also give biggestWithoutCommitments. When asked what repeats, use mostRepeated in its order. Never say this data is missing.',
    period:{name:r.name,from:r.from,to:r.to,...(assumed?{assumed:'no period was named, so say which one you used if it matters'}:{})},
    expenses:{count:l.length,total:Math.round(total(l)),withoutCommitments:Math.round(total(own)),biggestExpense:lkRow(big[0]),biggestWithoutCommitments:lkRow(own[0]),top10:big.slice(0,10).map(lkRow),smallest:lkRow(big[big.length-1]),mostRepeated:lkRepeats(l.filter(e=>!lkLoan(e))).slice(0,12),byCategory:lkBy(l,e=>e.cat),byTag:lkBy(l,e=>e.tag),highestDay:top?{date:top[0],total:Math.round(top[1])}:null,averagePerDay:Math.round(total(l)/Math.max(1,daysBetween(r.from,r.to)+1)),
      rows:l.length<=160?l.map(e=>[e.date,e.amount,e.cat,lkName(e)].join('|')):undefined},
    income:{total:Math.round(total(inc)),biggest:inc.slice().sort((a,b)=>b.amount-a.amount).slice(0,5).map(i=>({date:i.date,amount:i.amount,type:i.type,what:i.desc||i.source||''}))},
    study:{hours:+total(DB.studyLog.filter(s=>inR(s.date)),s=>s.hrs).toFixed(1)},tasksFinished:DB.tasks.filter(x=>x.done&&inR(x.doneDate)).length,officeDays:Object.entries(DB.corpAttendance||{}).filter(([d,v])=>inR(d)&&(v.type||v)==='wfo').length,
    wordsFound:found,
    everyMonth:Object.entries(months).sort().slice(-14).map(([m,x])=>{const s=x.slice().sort((a,b)=>b.amount-a.amount);return{month:m,total:Math.round(total(x)),count:x.length,biggest:lkRow(s[0]),biggestWithoutCommitments:lkRow(s.find(e=>!lkLoan(e)))};})
  };
}
// A plain answer from the same numbers, for when the AI is busy
function lookupAnswer(q,k){
  const x=k.expenses,s=q.toLowerCase(),d=r=>r?fmt(r.amount)+' on '+mask(r.what).replace(/^A commitment/,'a commitment')+' ('+qlDay(r.date)+')':'';if(!/spen|expens|cost|paid|pay|buy|bought|money|highest|biggest|repeat|repetit/.test(s))return'';if(!x.count)return'You logged no expenses in '+k.period.name+'.';
  const w=k.wordsFound[0];
  if(/repeat|repetit|often|frequent|common/.test(s)&&x.mostRepeated[0])return'In '+k.period.name+' you logged '+x.mostRepeated.slice(0,3).map(r=>mask(r.what)+' '+r.times+' times ('+fmt(r.total)+')').join(', ')+'.';
  if(/high|big|larg|most|max|top/.test(s))return'Your biggest expense in '+k.period.name+' was '+d(x.biggestExpense)+'.'+(x.biggestWithoutCommitments&&x.biggestWithoutCommitments.amount!==x.biggestExpense.amount?' Apart from commitments, it was '+d(x.biggestWithoutCommitments)+'.':'');
  if(w)return'In '+k.period.name+' you logged '+w.word+' '+w.inPeriod.times+' times, '+fmt(w.inPeriod.total)+' in total.';
  return'In '+k.period.name+' you spent '+fmt(x.total)+' across '+x.count+' expenses. The biggest was '+d(x.biggestExpense)+'.';
}
