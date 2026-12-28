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
  if(hits.length){
    hits.sort((p,q)=>p[0]-q[0]);
    // Each month may carry a day: "5 aug", "aug 5th", "5 to 16 august", "aug 5 - 16"
    const D='(\\d{1,2})(?:st|nd|rd|th)?',ok=n=>n&&+n>=1&&+n<=31?+n:0,pts=hits.map((h,k)=>{
      const pre=s.slice(k?hits[k-1][0]+3:0,h[0]),post=s.slice(h[0]).replace(/^[a-z]+/,'').slice(0,k<hits.length-1?hits[k+1][0]-h[0]-3:40),W='\\s*(?:to|and|till|until|-|–)\\s*';
      let x=[0,0],y4=h[2],r2;
      if((r2=pre.match(new RegExp('\\b'+D+W+D+'\\s*(?:of\\s+)?$'))))x=k?[ok(r2[2]),0]:[ok(r2[1]),ok(r2[2])];
      else if((r2=pre.match(new RegExp('(\\b(?:top|last|first|past|biggest|highest)\\s+)?\\b'+D+'\\s*(?:of\\s+)?$')))&&!r2[1])x=[ok(r2[2]),0];
      else if((r2=post.match(new RegExp('^\\s*'+D+'(?!\\d)'+W+D+'(?!\\d)(?!\\s*(?:st|nd|rd|th)?\\s*$)?'))) &&hits.length===1)x=[ok(r2[1]),ok(r2[2])];
      else if((r2=post.match(new RegExp('^\\s*'+D+'(?!\\d)'))))x=[ok(r2[1]),0];
      if(!y4&&(r2=post.match(/^\s*(?:\d{1,2}(?:st|nd|rd|th)?)?\s*,?\s*(20\d\d)\b/)))y4=r2[1];
      const mm=String(h[1]+1).padStart(2,'0');let yy=y4?+y4:y;if(!y4&&yy+'-'+mm>t.slice(0,7))yy--;return{ym:yy+'-'+mm,d:x[0],d2:x[1]};
    }).sort((p,q)=>(p.ym+String(p.d).padStart(2,'0')).localeCompare(q.ym+String(q.d).padStart(2,'0')));
    const on=(ym,d)=>{const e=end(ym),v=ym+'-'+String(d).padStart(2,'0');return v>e?e:v;},f=pts[0],l=pts[pts.length-1],open=/\bsince\b|\bafter\b|\bfrom\b(?!.*\b(to|till|until)\b)/.test(s);
    if(pts.length===1){
      if(f.d&&f.d2)return R(on(f.ym,f.d),on(f.ym,f.d2),qlDay(on(f.ym,f.d))+' to '+qlDay(on(f.ym,f.d2)));
      if(open)return R(on(f.ym,f.d||1),t,'since '+(f.d?qlDay(on(f.ym,f.d)):monthName(f.ym)));
      if(f.d)return R(on(f.ym,f.d),on(f.ym,f.d),qlDay(on(f.ym,f.d))+' '+f.ym.slice(0,4));
      return R(f.ym+'-01',end(f.ym),monthName(f.ym)+' '+f.ym.slice(0,4));
    }
    const A=on(f.ym,f.d||1),B=l.d?on(l.ym,l.d):end(l.ym);return R(A,B,(f.d?+A.slice(8)+' ':'')+monthName(f.ym)+' to '+(l.d?+B.slice(8)+' ':'')+monthName(l.ym)+' '+l.ym.slice(0,4));
  }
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

// Spending split by what kind of day it was. Per day counts only days with something logged, so gaps do not make a day look cheap.
const LK_DAY=/\b(office|wfo|wfh|home|leave|holiday|weekend|weekday|working|work(?:ing)?[- ]from[- ]home)s?\s*(?:days?)?\b/i;
function lkDayTypes(a,b,l){
  const N={wfo:'office days',wfh:'work from home days',leave:'leave days',holiday:'holidays',weekend:'weekends',none:'weekdays with no attendance marked'},o={},own=l.filter(e=>!lkLoan(e)),by={};own.forEach(e=>(by[e.date]=by[e.date]||[]).push(e));
  for(let d=a,i=0;d<=b&&i<800;d=dayAt(d,1),i++){const t=attType((DB.corpAttendance||{})[d]),wd=new Date(d+'T12:00').getDay(),k=N[t]?t:wd%6===0?'weekend':'none',x=o[k]=o[k]||{days:0,logged:0,rows:[]};x.days++;if(by[d]){x.logged++;x.rows.push(...by[d]);}}
  return Object.fromEntries(Object.entries(o).filter(([,x])=>x.rows.length).map(([k,x])=>{const s=x.rows.slice().sort((p,q)=>q.amount-p.amount),m=s.length?s[Math.floor(s.length/2)].amount:0,cat=lkBy(x.rows,e=>e.cat),sum=total(x.rows);
    return[N[k],{days:x.days,daysWithSpendingLogged:x.logged,total:Math.round(sum),averagePerLoggedDay:Math.round(sum/x.logged),averageWithoutTheBiggestExpense:Math.round((sum-s[0].amount)/x.logged),expensesPerLoggedDay:+(x.rows.length/x.logged).toFixed(1),typicalExpense:Math.round(m),biggest:lkRow(s[0]),topCategories:Object.fromEntries(Object.entries(cat).slice(0,6)),mostRepeated:lkRepeats(x.rows).slice(0,5)}];}));
}
// Where the month stands, worked out here so the AI never guesses a limit
function lkBudget(){
  const t=today(),S=safeToSpend(),mo=DB.expenses.filter(e=>e.date&&e.date.startsWith(t.slice(0,7))&&e.date<=t&&!e.fund),loan=total(mo.filter(lkLoan)),wk=mo.filter(e=>!lkLoan(e)&&e.date>=lgMonday()),every=total(mo)-loan,own=DB.settings.dailyBudget||0,room=Math.floor(S.remain/S.left);
  return{monthlyBudget:S.budget,spentThisMonth:Math.round(S.spent),commitmentsInThat:Math.round(loan),everydaySpending:Math.round(every),everydayAgainstBudget:every>S.budget?'over by '+Math.round(every-S.budget):'under by '+Math.round(S.budget-every),billsStillToCome:Math.round(S.bills),daysLeftWithToday:S.left,
    spentToday:Math.round(total(wk.filter(e=>e.date===t))),spentThisWeek:Math.round(total(wk)),weekStarted:lgMonday(),biggestThisWeek:lkRow(wk.slice().sort((a,b)=>b.amount-a.amount)[0]),accountBalance:Math.round(DB.settings.balance||0),
    suggestedDailyLimit:room>0?room:own||null,reason:room>0?'what is left of the budget, shared over the days left':'the budget is already used up, so nothing is left to share. '+(own?'This is the daily limit he set himself, to stop the gap growing':'He should buy only what he needs')};
}
function buildLookup(q,before){
  let r=lkRange(q),assumed=false;for(let i=before.length-1;!r&&i>=0&&i>=before.length-4;i--)if(before[i].role==='user')r=lkRange(before[i].text);
  if(!r){assumed=true;r={from:dayAt(ymAdd(ymNow(),-4)+'-01',Math.min(+today().slice(8),28)-1),to:today(),name:'the last 4 months'};}
  const inR=d=>d&&d>=r.from&&d<=r.to,all=DB.expenses.filter(e=>e.date&&e.date<=today()),l=all.filter(e=>inR(e.date)),big=l.slice().sort((a,b)=>b.amount-a.amount),own=big.filter(e=>!lkLoan(e)),days={};l.forEach(e=>days[e.date]=(days[e.date]||0)+e.amount);
  const dayQ=LK_DAY.test(q)&&/\bdays?\b|\bwfo\b|\bwfh\b|weekend|weekday|holiday|leave/i.test(q)&&/spen|expens|cost|money|paid|buy|bought|₹|\brs\b|compare/i.test(q),top=Object.entries(days).sort((a,b)=>b[1]-a[1])[0],inc=DB.income.filter(i=>inR(i.date)),words=[...new Set(q.toLowerCase().replace(/[^\p{L}\s]/gu,' ').split(/\s+/).filter(x=>x.length>2&&!LK_SKIP.has(x)&&!(dayQ&&/^(office|home|work|working|leave|holiday|weekend|weekday|compare)s?$/.test(x))))];
  const found=words.map(k=>{const s=k.replace(/s$/,''),txt=e=>((e.desc||'')+' '+(e.cat||'')).toLowerCase(),whole=new RegExp('(^|[^\\p{L}])'+s+'(s|es)?([^\\p{L}]|$)','u'),pool=all.filter(e=>!lkLoan(e)),wm=pool.filter(e=>whole.test(txt(e))),m=wm.length?wm:s.length>3?pool.filter(e=>txt(e).includes(s)):[]; // whole words first, so tea never counts teacher
    if(!m.length)return null;const w=m.filter(e=>inR(e.date));return{word:k,inPeriod:{times:w.length,total:Math.round(total(w))},allTime:{times:m.length,total:Math.round(total(m)),first:m.map(e=>e.date).sort()[0],last:m.map(e=>e.date).sort().pop()},rows:(w.length?w:m).slice(-25).map(lkRow)};}).filter(Boolean).slice(0,4);
  const months={};all.forEach(e=>{const k=e.date.slice(0,7);(months[k]=months[k]||[]).push(e);});
  return{
    note:'EXACT ANSWERS worked out by the app from the full history. Trust these over everything else in the snapshot. Answer the question directly in the first sentence, with the name, the amount, the date or the count. When asked for the highest expense, give biggestExpense, and if that is a commitment also give biggestWithoutCommitments. When asked about an item, wordsFound.inPeriod is the exact count and total for the asked dates. When asked what repeats, use mostRepeated in its order. '+(dayQ?'He is asking about KINDS OF DAY, not about expenses named home or office. Answer only from spendingByKindOfDay. Compare averagePerLoggedDay, and say how many days had spending logged, because many days have nothing logged. If averageWithoutTheBiggestExpense changes the winner, say so.':'')+' Never say this data is missing.',
    period:{name:r.name,from:r.from,to:r.to,...(assumed?{assumed:'no period was named, so say which one you used if it matters'}:{})},
    expenses:{count:l.length,total:Math.round(total(l)),withoutCommitments:Math.round(total(own)),biggestExpense:lkRow(big[0]),biggestWithoutCommitments:lkRow(own[0]),top10:big.slice(0,10).map(lkRow),smallest:lkRow(big[big.length-1]),mostRepeated:lkRepeats(l.filter(e=>!lkLoan(e))).slice(0,12),byCategory:lkBy(l,e=>e.cat),byTag:lkBy(l,e=>e.tag),highestDay:top?{date:top[0],total:Math.round(top[1])}:null,averagePerDay:Math.round(total(l)/Math.max(1,daysBetween(r.from,r.to)+1)),
      rows:l.length<=160?l.map(e=>[e.date,e.amount,e.cat,lkName(e)].join('|')):undefined},
    budgetNow:lkBudget(),
    income:{total:Math.round(total(inc)),biggest:inc.slice().sort((a,b)=>b.amount-a.amount).slice(0,5).map(i=>({date:i.date,amount:i.amount,type:i.type,what:i.desc||i.source||''}))},
    study:{hours:+total(DB.studyLog.filter(s=>inR(s.date)),s=>s.hrs).toFixed(1)},tasksFinished:DB.tasks.filter(x=>x.done&&inR(x.doneDate)).length,officeDays:Object.entries(DB.corpAttendance||{}).filter(([d,v])=>inR(d)&&(v.type||v)==='wfo').length,
    ...(dayQ?{spendingByKindOfDay:lkDayTypes(r.from,r.to,l)}:{}),
    wordsFound:found,
    everyMonth:Object.entries(months).sort().slice(-14).map(([m,x])=>{const s=x.slice().sort((a,b)=>b.amount-a.amount);return{month:m,total:Math.round(total(x)),count:x.length,biggest:lkRow(s[0]),biggestWithoutCommitments:lkRow(s.find(e=>!lkLoan(e)))};})
  };
}
// A plain answer from the same numbers, for when the AI is busy
function lookupAnswer(q,k){
  const x=k.expenses,s=q.toLowerCase(),d=r=>r?fmt(r.amount)+' on '+mask(r.what).replace(/^A commitment/,'a commitment')+' ('+qlDay(r.date)+')':'';if(!/spen|expens|cost|paid|pay|buy|bought|money|highest|biggest|repeat|repetit/.test(s))return'';if(!x.count)return'You logged no expenses in '+k.period.name+'.';
  const kd=Object.entries(k.spendingByKindOfDay||{}).sort((a,b)=>b[1].averagePerLoggedDay-a[1].averagePerLoggedDay),asked=kd.filter(([n])=>n==='office days'&&/office|wfo/.test(s)||n==='work from home days'&&/home|wfh/.test(s)||n==='weekends'&&/weekend/.test(s)||n==='leave days'&&/leave/.test(s)||n==='holidays'&&/holiday/.test(s)),K=asked.length>1?asked:kd;
  if(K.length>1)return'In '+k.period.name+' '+K[0][0]+' cost you more. '+K.slice(0,3).map(([n,v])=>capF(n)+': '+fmt(v.averagePerLoggedDay)+' a day over '+v.daysWithSpendingLogged+' logged day'+(v.daysWithSpendingLogged===1?'':'s')+', mostly '+mask(catName(Object.keys(v.topCategories)[0]))).join('. ')+'.';
  if(/compar|pattern|\bwhy\b|\bplan\b|limit|should|suggest|advice|advise|notice|budget|how am i|reason/.test(s))return'';   // these need the AI, a word count would mislead
  const w=k.wordsFound[0];
  if(/repeat|repetit|often|frequent|common/.test(s)&&x.mostRepeated[0])return'In '+k.period.name+' you logged '+x.mostRepeated.slice(0,3).map(r=>mask(r.what)+' '+r.times+' times ('+fmt(r.total)+')').join(', ')+'.';
  if(/high|big|larg|most|max|top/.test(s))return'Your biggest expense in '+k.period.name+' was '+d(x.biggestExpense)+'.'+(x.biggestWithoutCommitments&&x.biggestWithoutCommitments.amount!==x.biggestExpense.amount?' Apart from commitments, it was '+d(x.biggestWithoutCommitments)+'.':'');
  if(w)return'In '+k.period.name+' you logged '+w.word+' '+w.inPeriod.times+' times, '+fmt(w.inPeriod.total)+' in total.';
  return'In '+k.period.name+' you spent '+fmt(x.total)+' across '+x.count+' expenses. The biggest was '+d(x.biggestExpense)+'.';
}
