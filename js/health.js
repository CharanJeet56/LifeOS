// ═══════════════════════════════════════════════════════════════

const HS_GRADES = [
  { min:90, grade:'S', label:'Elite',    color:'#4fd6a0', rgb:'79,214,160' },
  { min:75, grade:'A', label:'Strong',   color:'#6fd6d3', rgb:'111,214,211' },
  { min:60, grade:'B', label:'Good',     color:'#e9c46a', rgb:'233,196,106'  },
  { min:45, grade:'C', label:'Average',  color:'#ffab7a', rgb:'255,159,90'  },
  { min:30, grade:'D', label:'Weak',     color:'#ff7d8c', rgb:'255,125,140'  },
  { min:0,  grade:'F', label:'Critical', color:'#ff7d8c', rgb:'255,125,140'  },
];

function getGrade(score){
  return HS_GRADES.find(g=>score>=g.min) || HS_GRADES[HS_GRADES.length-1];
}

function computeHealthScore(){
  const now=new Date();
  const m=now.getMonth(); const y=now.getFullYear();
  // Month prefix for fast string-based date filtering (timezone-safe)
  const mPfx=y+'-'+String(m+1).padStart(2,'0');

  // ── Pillar 1: Savings Rate (0-15) ──────────────────────────
  const monthInc = DB.income
    .filter(i=>i.date&&i.date.startsWith(mPfx))
    .reduce((a,i)=>a+i.amount, 0);
  const monthExp = DB.expenses
    .filter(e=>e.date&&e.date.startsWith(mPfx))
    .reduce((a,e)=>a+e.amount, 0);
  const savingsRate = monthInc > 0 ? Math.max(0,(monthInc-monthExp)/monthInc) : 0;
  const p1 = Math.min(15, Math.round(savingsRate/0.25*15));
  const p1pct = Math.round(savingsRate*100);

  // ── Pillar 2: Waste Control (0-15) ─────────────────────────
  const wasteAmt = DB.expenses
    .filter(e=>e.date&&e.date.startsWith(mPfx)&&e.tag==='Waste')
    .reduce((a,e)=>a+e.amount, 0);
  const wasteRate = monthExp>0 ? wasteAmt/monthExp : 0;
  const p2 = Math.max(0, Math.round((1-wasteRate/0.40)*15));
  const p2pct = Math.round(wasteRate*100);

  // ── Pillar 3: Invincibles — EMI paid this month (0-15) ─────
  const activeDebts = DB.debts.filter(d=>d.paid<d.total);
  let p3, p3pct;
  if(activeDebts.length===0){
    p3=15; p3pct=100;
  } else {
    const paidThisMonth = activeDebts.filter(d=>{
      return (d.emiLog||[]).some(e=>e.date&&e.date.startsWith(mPfx));
    }).length;
    p3pct = Math.round(paidThisMonth/activeDebts.length*100);
    p3 = Math.round(paidThisMonth/activeDebts.length*15);
  }

  // ── Pillar 4: Side Income vs Goal (0-10) ───────────────────
  const sideInc = DB.income
    .filter(i=>i.date&&i.date.startsWith(mPfx)&&isSide(i))
    .reduce((a,i)=>a+i.amount, 0);
  const sideGoal = DB.settings.sideGoal||10000;
  const p4 = Math.min(15, Math.round(sideInc/sideGoal*15));
  const p4pct = Math.round(sideInc/sideGoal*100);

  // ── Pillar 5: Study Discipline (0-10) ──────────────────────
  const wa=daysAgo(6);
  // Use local date string for timezone-safe comparison
  const waStr=wa.getFullYear()+'-'+String(wa.getMonth()+1).padStart(2,'0')+'-'+String(wa.getDate()).padStart(2,'0');
  const studyHrs = DB.studyLog.filter(s=>s.date&&s.date>=waStr).reduce((a,s)=>a+s.hrs,0);
  const p5 = Math.min(10, Math.round(studyHrs/STUDY_GOAL*10));
  const p5pct = Math.round(studyHrs/STUDY_GOAL*100);

  // ── Pillar 6: Office Attendance — 3 WFO days/week (0-15) ──
  const dow_=now.getDay();
  const weekStart=new Date(now);
  weekStart.setDate(now.getDate()-(dow_===0?6:dow_-1));
  weekStart.setHours(0,0,0,0);
  const weekEnd=new Date(weekStart);
  weekEnd.setDate(weekStart.getDate()+6);
  weekEnd.setHours(23,59,59,999);
  // Use local date strings for comparison (timezone-safe)
  const wsStr=weekStart.getFullYear()+'-'+String(weekStart.getMonth()+1).padStart(2,'0')+'-'+String(weekStart.getDate()).padStart(2,'0');
  const weStr=weekEnd.getFullYear()+'-'+String(weekEnd.getMonth()+1).padStart(2,'0')+'-'+String(weekEnd.getDate()).padStart(2,'0');
  const wfoDaysThisWeek=Object.entries(DB.corpAttendance).filter(([d,v])=>{
    return d>=wsStr&&d<=weStr&&(v.type||v)==='wfo';
  }).length;
  const p6=Math.min(15,Math.round(wfoDaysThisWeek/3*15));
  const p6pct=Math.min(100,Math.round(wfoDaysThisWeek/3*100));
  const wfoDays=Object.entries(DB.corpAttendance).filter(([d,v])=>{
    return d.startsWith(mPfx)&&(v.type||v)==='wfo';
  }).length;

  // ── Pillar 7: Task Completion (0-15) ───────────────────────
  const monthTasks = DB.tasks.filter(t=>(t.date||today()).startsWith(mPfx));
  const doneTasks = monthTasks.filter(t=>t.done).length;
  const taskRate = monthTasks.length>0 ? doneTasks/monthTasks.length : 0.5;
  const p7 = Math.min(15, Math.round(taskRate*15));
  const p7pct = Math.round(taskRate*100);

  // How much each part counts is set in System Control
  const parts=[['savings',p1,15],['waste',p2,15],['invincible',p3,15],['side',p4,15],['study',p5,10],['attendance',p6,15],['tasks',p7,15]],wt=parts.reduce((a,x)=>a+ctl('score.'+x[0]),0);
  const total = wt?Math.round(parts.reduce((a,[k,p,m])=>a+p/m*ctl('score.'+k),0)/wt*100):0;

  return {
    score: total,
    pillars: [
      { key:'savings',    label:'Savings Rate',    pts:p1, max:15, pct:p1pct, detail:p1pct+'% savings rate',              color:'#4fd6a0' },
      { key:'waste',      label:'Waste Control',   pts:p2, max:15, pct:p2pct, detail:p2pct+'% of spend is waste',          color:p2pct>30?'#ff7d8c':'#e9c46a' },
      { key:'invincible', label:'Promises',    pts:p3, max:15, pct:p3pct, detail:p3pct+'% kept this month',      color:p3pct===100?'#4fd6a0':'#e9c46a' },
      { key:'side',       label:'Side Income',     pts:p4, max:15, pct:p4pct, detail:fmt(sideInc)+' of '+fmt(sideGoal),   color:'#86a8ff' },
      { key:'study',      label:'Study Hours',     pts:p5, max:10, pct:p5pct, detail:studyHrs.toFixed(1)+'h this week',   color:'#c39bff' },
      { key:'attendance', label:'Office Attend.',  pts:p6, max:15, pct:p6pct, detail:wfoDaysThisWeek+'/3 WFO days this week',               color:wfoDaysThisWeek>=3?'#4fd6a0':'#6fd6d3' },
      { key:'tasks',      label:'Tasks Done',      pts:p7, max:15, pct:p7pct, detail:doneTasks+'/'+monthTasks.length+' tasks completed', color:'#e9c46a' },
    ],
    monthInc, monthExp, wasteAmt, sideInc, studyHrs,
  };
}

function saveHealthScoreHistory(score){
  const m = new Date().getMonth();
  const y = new Date().getFullYear();
  const key = y + '-' + String(m+1).padStart(2,'0');
  if(!DB.settings.hsHistory) DB.settings.hsHistory = {};
  DB.settings.hsHistory[key] = score;
  // Keep only last 12 months
  const keys = Object.keys(DB.settings.hsHistory).sort();
  if(keys.length > 12) delete DB.settings.hsHistory[keys[0]];
}

function renderHealthScore(){
  const { score, pillars } = computeHealthScore();
  const grade = getGrade(score);

  // Save to history (once per render — lightweight)
  saveHealthScoreHistory(score);

  // ── Apply grade color as CSS variable ──────────────────────
  const card = document.getElementById('health-score-card');
  if(!card) return;
  card.style.setProperty('--score-color', grade.color);
  card.style.setProperty('--score-rgb', grade.rgb);

  // ── Animate arc meter ──────────────────────────────────────
  const arcFill = document.getElementById('hs-arc-fill');
  if(arcFill){
    // Use the REAL path length (the arc isn't a full 180° semicircle)
    const arcLen = (typeof arcFill.getTotalLength==='function') ? arcFill.getTotalLength() : 251.2;
    const clamped = Math.max(0, Math.min(100, score));
    const offset = arcLen - (clamped/100) * arcLen;
    arcFill.style.stroke = grade.color;
    arcFill.setAttribute('stroke-dasharray', String(arcLen));
    // Disable transition, jump to empty, then re-enable and animate to target
    arcFill.style.transition = 'none';
    arcFill.style.strokeDashoffset = String(arcLen);
    arcFill.getBoundingClientRect(); // force reflow
    arcFill.style.transition = 'stroke-dashoffset 1.4s cubic-bezier(.4,0,.2,1), stroke .5s';
    requestAnimationFrame(()=>{
      arcFill.style.strokeDashoffset = String(offset);
    });
  }

  // ── Score number (count-up animation) ─────────────────────
  const numEl = document.getElementById('hs-score-num');
  if(numEl){
    numEl.style.color = grade.color;
    let current = 0;
    const step = Math.ceil(score / 40); // ~40 frames
    const timer = setInterval(()=>{
      current = Math.min(current + step, score);
      numEl.textContent = current;
      if(current >= score) clearInterval(timer);
    }, 25);
  }

  // ── Grade label + badge ────────────────────────────────────
  const gradeEl = document.getElementById('hs-grade-label');
  if(gradeEl) gradeEl.textContent = grade.label;

  const badgeEl = document.getElementById('hs-badge');
  if(badgeEl){
    badgeEl.textContent = 'Grade ' + grade.grade;
    badgeEl.style.color = grade.color;
    badgeEl.style.borderColor = grade.color;
    badgeEl.style.background = `rgba(${grade.rgb},.12)`;
  }

  // ── Component bars ─────────────────────────────────────────
  const compEl = document.getElementById('hs-components');
  if(compEl){
    compEl.innerHTML = pillars.map(p => {
      const barWidth = Math.min(100, Math.round(p.pts / p.max * 100));
      return `<div class="hs-comp" title="${p.detail}">
        <div class="hs-comp-label">${p.label}</div>
        <div class="hs-comp-bar-wrap">
          <div class="hs-comp-bar" style="width:0%;background:${p.color}" data-target="${barWidth}"></div>
        </div>
        <div class="hs-comp-pts" style="color:${p.color}">${p.pts}/${p.max}</div>
      </div>`;
    }).join('');
    // Animate bars in with slight delay
    setTimeout(()=>{
      compEl.querySelectorAll('.hs-comp-bar').forEach((bar, i)=>{
        setTimeout(()=>{ bar.style.width = bar.dataset.target + '%'; }, i * 80);
      });
    }, 200);
  }

  // ── Verdict ────────────────────────────────────────────────
  const verdictEl = document.getElementById('hs-verdict');
  if(verdictEl) verdictEl.textContent = buildVerdict(score, pillars);

  // ── History mini-bars ──────────────────────────────────────
  renderHsHistory(grade.color);
}

function buildVerdict(score, pillars){
  // Find weakest pillar
  const weakest = [...pillars].sort((a,b)=>a.pts-b.pts)[0];
  const strongest = [...pillars].sort((a,b)=>b.pts-a.pts)[0];

  if(score >= 90) return `🏆 Exceptional discipline. ${strongest.label} is your superpower.`;
  if(score >= 75) return `💪 Strong performance. Push ${weakest.label} to reach elite.`;
  if(score >= 60) return `📈 Good foundation. Your biggest drag: ${weakest.label} (${weakest.pts}/${weakest.max}).`;
  if(score >= 45) return `⚠️ Room to grow. Fix ${weakest.label} first — it's costing you ${weakest.max-weakest.pts} points.`;
  if(score >= 30) return `🚨 Needs attention. ${weakest.label} is critically low (${weakest.pts}/${weakest.max}). Take action now.`;
  return `🔴 Critical state. ${weakest.label} scoring ${weakest.pts}/${weakest.max}. Start with the basics.`;
}

function renderHsHistory(currentColor){
  const hist = DB.settings.hsHistory || {};
  const histEl = document.getElementById('hs-history');
  if(!histEl) return;

  // Build last 6 months
  const months = [];
  for(let i=5; i>=0; i--){
    const d = new Date();
    d.setDate(1);d.setMonth(d.getMonth()-i);
    const key = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
    const label = d.toLocaleDateString('en-IN',{month:'short'});
    months.push({ key, label, score: hist[key] ?? null });
  }

  histEl.innerHTML = months.map((m, i)=>{
    const s = m.score;
    const heightPct = s !== null ? Math.round(s/100*36) : 0; // max bar 36px
    const g = s !== null ? getGrade(s) : null;
    const isCurrentMonth = i === months.length - 1;
    const barColor = isCurrentMonth ? currentColor : (g ? g.color : '#3a2960');
    const opacity = isCurrentMonth ? '1' : '0.6';
    return `<div style="display:flex;flex-direction:column;align-items:center;gap:2px">
      <div class="hs-hist-bar" style="height:36px;width:18px;background:var(--bg4);position:relative;border:1px solid var(--border)"
           title="${m.label}${s!==null?': '+s+' ('+getGrade(s).grade+')':' — no data'}">
        <div style="position:absolute;bottom:0;left:0;right:0;height:${heightPct}px;background:${barColor};opacity:${opacity};transition:height .6s ${i*0.1}s"></div>
      </div>
      <div style="font-family:var(--mono);font-size:8px;color:var(--text3)">${m.label.slice(0,3)}</div>
    </div>`;
  }).join('');
}
