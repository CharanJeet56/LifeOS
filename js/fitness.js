// ═══════════════════════════════════════════════════════════════
// FITNESS — gym, diet, body weight, water, supplements
// ═══════════════════════════════════════════════════════════════
function fitTargets(){return DB.gym.targets||(DB.gym.targets={calories:2200,protein:140,water:8});}

function renderFitness(){
  const t=today();const g=DB.gym;const tg=fitTargets();

  // ── Today's meals → calories + protein ─────────────────────
  const todayMeals=g.meals.filter(m=>m.date===t);
  const cal=todayMeals.reduce((a,m)=>a+(m.calories||0),0);
  const pro=todayMeals.reduce((a,m)=>a+(m.protein||0),0);
  const calPct=tg.calories?Math.min(100,Math.round(cal/tg.calories*100)):0;
  const proPct=tg.protein?Math.min(100,Math.round(pro/tg.protein*100)):0;
  const set=(id,v)=>{const e=$('#'+id);if(e)e.textContent=v;};
  set('fit-cal',cal);set('fit-cal-sub','of '+tg.calories+' target');
  set('fit-pro',pro+'g');set('fit-pro-sub','of '+tg.protein+'g target');
  const cb=$('#fit-cal-bar');if(cb){cb.style.width=calPct+'%';cb.style.background=cal>tg.calories?'var(--red)':'var(--amber)';}
  const pb=$('#fit-pro-bar');if(pb)pb.style.width=proPct+'%';

  // ── Workouts this week ─────────────────────────────────────
  const wa=daysAgo(6);const waStr=wa.getFullYear()+'-'+String(wa.getMonth()+1).padStart(2,'0')+'-'+String(wa.getDate()).padStart(2,'0');
  const weekWorkoutDays=new Set(g.workouts.filter(w=>w.date>=waStr).map(w=>w.date)).size;
  set('fit-workouts',weekWorkoutDays);

  // ── Current weight ─────────────────────────────────────────
  const sortedW=[...g.weights].sort((a,b)=>a.date.localeCompare(b.date));
  if(sortedW.length){
    const last=sortedW[sortedW.length-1];
    set('fit-weight',last.kg);
    let sub='kg · '+last.date;
    if(sortedW.length>1){const prev=sortedW[sortedW.length-2];const diff=Math.round((last.kg-prev.kg)*10)/10;sub=(diff>0?'▲ +':diff<0?'▼ ':'– ')+diff+' kg since last';}
    set('fit-weight-sub',sub);
  } else {set('fit-weight','—');set('fit-weight-sub','no data');}

  // ── Targets inputs (prefill) ───────────────────────────────
  if($('#fit-target-cal')&&!$('#fit-target-cal').value)$('#fit-target-cal').value=tg.calories;
  if($('#fit-target-pro')&&!$('#fit-target-pro').value)$('#fit-target-pro').value=tg.protein;
  if($('#fit-target-water')&&!$('#fit-target-water').value)$('#fit-target-water').value=tg.water;

  renderFitWorkouts();
  renderFitMeals();
  renderFitWater();
  renderFitSupps();
  renderFitWeight();
  renderFitVolume();
}

// ── Workouts ───────────────────────────────────────────────────
function addWorkout(){
  const name=$('#fit-ex-name').value.trim();
  if(!name){toast('Enter exercise name','bad');return;}
  const muscle=$('#fit-ex-muscle').value;
  const weight=parseFloat($('#fit-ex-weight').value)||0;
  const sets=parseInt($('#fit-ex-sets').value)||0;
  const reps=parseInt($('#fit-ex-reps').value)||0;
  DB.gym.workouts.push({id:uid(),date:today(),name,muscle,weight,sets,reps});
  $('#fit-ex-name').value='';$('#fit-ex-weight').value='';$('#fit-ex-sets').value='';$('#fit-ex-reps').value='';
  saveDB();renderFitness();toast('💪 '+name+' logged','good');
}
function delWorkout(id){DB.gym.workouts=DB.gym.workouts.filter(w=>w.id!==id);saveDB();renderFitness();}
function renderFitWorkouts(){
  const el=$('#fit-workout-list');if(!el)return;
  const t=today();const todayW=DB.gym.workouts.filter(w=>w.date===t);
  if(!todayW.length){el.innerHTML='<div class="text-dim text-xs">No exercises logged today.</div>';return;}
  const vol=todayW.reduce((a,w)=>a+(w.sets*w.reps*(w.weight||1)),0);
  el.innerHTML='<div class="text-dim text-xs mb8" style="font-family:var(--mono)">TODAY · '+todayW.length+' exercises · vol '+vol.toLocaleString('en-IN')+'</div>'+
    todayW.map(w=>`<div class="flex justify-between items-center" style="padding:6px 0;border-bottom:1px solid var(--border)">
      <div><div style="font-size:13px">${E(w.name)}</div><div class="text-dim" style="font-size:10px">${E(w.muscle)} · ${w.sets}×${w.reps}${w.weight?' @ '+w.weight+'kg':''}</div></div>
      <button class="del-btn" onclick="delWorkout('${w.id}')">✕</button>
    </div>`).join('');
}

// ── Meals ──────────────────────────────────────────────────────
function addMeal(){
  const name=$('#fit-meal-name').value.trim();
  if(!name){toast('Enter food','bad');return;}
  const type=$('#fit-meal-type').value;
  const calories=parseInt($('#fit-meal-cal').value)||0;
  const protein=parseInt($('#fit-meal-pro').value)||0;
  DB.gym.meals.push({id:uid(),date:today(),name,type,calories,protein});
  $('#fit-meal-name').value='';$('#fit-meal-cal').value='';$('#fit-meal-pro').value='';
  saveDB();renderFitness();toast('🍽️ '+name+' logged','good');
}
function delMeal(id){DB.gym.meals=DB.gym.meals.filter(m=>m.id!==id);saveDB();renderFitness();}
function renderFitMeals(){
  const el=$('#fit-meal-list');if(!el)return;
  const t=today();const todayM=DB.gym.meals.filter(m=>m.date===t);
  if(!todayM.length){el.innerHTML='<div class="text-dim text-xs">No meals logged today.</div>';return;}
  el.innerHTML=todayM.map(m=>`<div class="flex justify-between items-center" style="padding:6px 0;border-bottom:1px solid var(--border)">
      <div><div style="font-size:13px">${E(m.name)}</div><div class="text-dim" style="font-size:10px">${E(m.type)} · ${m.calories} cal · ${m.protein}g protein</div></div>
      <button class="del-btn" onclick="delMeal('${m.id}')">✕</button>
    </div>`).join('');
}

// ── Water ──────────────────────────────────────────────────────
function addWater(n){
  const t=today();
  DB.gym.water[t]=Math.max(0,(DB.gym.water[t]||0)+n);
  saveDB();renderFitWater();
}
function renderFitWater(){
  const t=today();const tg=fitTargets();
  const glasses=DB.gym.water[t]||0;
  const gv=$('#fit-water');if(gv)gv.textContent=glasses;
  const tv=$('#fit-water-target');if(tv)tv.textContent=tg.water;
  const dots=$('#fit-water-dots');
  if(dots){
    const total=Math.max(tg.water,glasses);
    let html='';
    for(let i=0;i<total;i++){
      const filled=i<glasses;
      html+=`<span style="font-size:20px;opacity:${filled?1:.25}">💧</span>`;
    }
    dots.innerHTML=html;
  }
}

// ── Supplements ────────────────────────────────────────────────
function addSupp(){
  const name=$('#fit-supp-name').value.trim();
  if(!name){toast('Enter supplement','bad');return;}
  DB.gym.supps.push({id:uid(),name});
  $('#fit-supp-name').value='';
  saveDB();renderFitSupps();
}
function delSupp(id){
  DB.gym.supps=DB.gym.supps.filter(s=>s.id!==id);
  saveDB();renderFitSupps();
}
function toggleSupp(id){
  const t=today();
  if(!DB.gym.suppLog[t])DB.gym.suppLog[t]={};
  DB.gym.suppLog[t][id]=!DB.gym.suppLog[t][id];
  saveDB();renderFitSupps();
}
function renderFitSupps(){
  const el=$('#fit-supp-list');if(!el)return;
  const t=today();const log=DB.gym.suppLog[t]||{};
  if(!DB.gym.supps.length){el.innerHTML='<div class="text-dim text-xs">No supplements added.</div>';return;}
  el.innerHTML=DB.gym.supps.map(s=>{
    const done=!!log[s.id];
    return `<div class="flex justify-between items-center" style="padding:5px 0;border-bottom:1px solid var(--border)">
      <div class="flex items-center gap8"><div class="habit-check ${done?'done':''}" style="cursor:pointer" onclick="toggleSupp('${s.id}')">${done?'✓':''}</div><span style="font-size:12px;${done?'color:var(--green)':''}">${E(s.name)}</span></div>
      <button class="del-btn" onclick="delSupp('${s.id}')">✕</button>
    </div>`;
  }).join('');
}

// ── Body weight ────────────────────────────────────────────────
function addWeight(){
  const kg=parseFloat($('#fit-weight-input').value);
  if(!kg||kg<=0){toast('Enter weight','bad');return;}
  const t=today();
  const existing=DB.gym.weights.find(w=>w.date===t);
  if(existing)existing.kg=kg;
  else DB.gym.weights.push({id:uid(),date:t,kg});
  $('#fit-weight-input').value='';
  saveDB();renderFitness();toast('⚖️ Weight logged: '+kg+'kg','good');
}
function delWeight(id){DB.gym.weights=DB.gym.weights.filter(w=>w.id!==id);saveDB();renderFitness();}
function renderFitWeight(){
  const chart=$('#fit-weight-chart');const list=$('#fit-weight-list');
  const sorted=[...DB.gym.weights].sort((a,b)=>a.date.localeCompare(b.date)).slice(-14);
  if(chart){
    if(!sorted.length){chart.innerHTML='<div class="text-dim text-xs">No weight data yet.</div>';}
    else{
      const kgs=sorted.map(w=>w.kg);const mn=Math.min(...kgs);const mx=Math.max(...kgs);const range=(mx-mn)||1;
      chart.innerHTML=sorted.map(w=>{
        const h=Math.round((w.kg-mn)/range*40)+8;
        return `<div class="bar-col"><div class="bar" style="height:${h}px;background:var(--cyan)" title="${w.date}: ${w.kg}kg"></div><div class="blabel">${w.date.slice(5)}</div></div>`;
      }).join('');
    }
  }
  if(list){
    const recent=[...DB.gym.weights].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
    list.innerHTML=recent.map(w=>`<div class="flex justify-between items-center" style="padding:4px 0;border-bottom:1px solid var(--border);font-size:12px"><span class="text-dim">${w.date}</span><span class="font-mono">${w.kg} kg</span><button class="del-btn" onclick="delWeight('${w.id}')">✕</button></div>`).join('');
  }
}

// ── Weekly volume chart ────────────────────────────────────────
function renderFitVolume(){
  const chart=$('#fit-volume-chart');if(!chart)return;
  const days=[];
  for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);days.push(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'));}
  const vols=days.map(ds=>DB.gym.workouts.filter(w=>w.date===ds).reduce((a,w)=>a+(w.sets*w.reps*(w.weight||1)),0));
  const mx=Math.max(...vols,1);
  chart.innerHTML=days.map((ds,i)=>{
    const h=Math.round(vols[i]/mx*60)+2;
    const lbl=new Date(ds+'T00:00:00').toLocaleDateString('en-IN',{weekday:'short'});
    return `<div class="bar-col"><div class="bar" style="height:${h}px;background:${vols[i]?'var(--amber)':'var(--bg4)'}" title="${ds}: ${vols[i].toLocaleString('en-IN')}"></div><div class="blabel">${lbl}</div></div>`;
  }).join('');
}

// ── Targets ────────────────────────────────────────────────────
function saveFitTargets(){
  const cal=parseInt($('#fit-target-cal').value)||2200;
  const pro=parseInt($('#fit-target-pro').value)||140;
  const water=parseInt($('#fit-target-water').value)||8;
  DB.gym.targets={calories:cal,protein:pro,water};
  saveDB();renderFitness();toast('🎯 Targets saved','good');
}
