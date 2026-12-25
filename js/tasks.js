// ═══════════════════════════════════════════════════════════════
// TASKS & HABITS
// ═══════════════════════════════════════════════════════════════
function delTask(id){DB.tasks=DB.tasks.filter(t=>t.id!==id);saveDB();renderTasks();renderDashboard();}
function addTimeBlock(){
  const start=$('#tb-start').value;const end=$('#tb-end').value;const label=$('#tb-label').value.trim();
  if(!start||!end||!label){toast('Fill all fields','bad');return;}
  DB.timeBlocks.push({id:uid(),date:today(),start,end,label});
  saveDB();renderTimeBlocks();$('#tb-label').value='';
}
function renderTimeBlocks(){
  const list=$('#time-blocks-list');list.innerHTML='';
  DB.timeBlocks.filter(b=>b.date===today()).sort((a,b)=>a.start.localeCompare(b.start)).forEach(b=>{
    list.innerHTML+=`<div class="flex justify-between items-center" style="padding:5px 0;border-bottom:1px solid var(--border)"><span class="text-mono text-amber" style="font-size:11px">${b.start}→${b.end}</span><span style="font-size:12px">${b.label}</span><button class="del-btn" onclick="delTimeBlock('${b.id}')">✕</button></div>`;
  });
}
function delTimeBlock(id){DB.timeBlocks=DB.timeBlocks.filter(b=>b.id!==id);saveDB();renderTimeBlocks();}
function addHabit(){
  const name=$('#habit-name-input').value.trim();if(!name){toast('Enter habit name','bad');return;}
  DB.habits.push({id:uid(),name,log:[]});saveDB();renderHabits();$('#habit-name-input').value='';toast('Habit added: '+name,'good');
}
function toggleHabitToday(id){
  const h=DB.habits.find(x=>x.id===id);if(!h)return;const t=today();
  if(h.log.includes(t))h.log=h.log.filter(d=>d!==t);else h.log.push(t);
  saveDB();renderHabits();renderDashboard();
}
function renderHabits(){
  const list=$('#habits-list');list.innerHTML='';const t=today();
  DB.habits.forEach(h=>{
    const done=h.log&&h.log.includes(t);const streak=calcStreak(h.log);
    list.innerHTML+=`<div class="habit-row"><div class="flex items-center gap8"><div class="habit-check ${done?'done':''}" onclick="toggleHabitToday('${h.id}')">${done?'✓':''}</div><span style="font-size:12px">${h.name}</span></div><div class="flex items-center gap8"><span class="text-mono text-amber text-sm">🔥${streak}</span><button class="del-btn" onclick="delHabit('${h.id}')">✕</button></div></div>`;
  });
}
function delHabit(id){DB.habits=DB.habits.filter(h=>h.id!==id);saveDB();renderHabits();}
function calcStreak(log){
  if(!log||!log.length)return 0;let streak=0;let d=new Date();
  for(let i=0;i<30;i++){const ds=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');if(log.includes(ds))streak++;else if(i>0)break;d.setDate(d.getDate()-1);}
  return streak;
}
