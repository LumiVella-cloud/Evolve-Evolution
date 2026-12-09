import {bloomPreview} from "./v40-reset-bloom.js";
export const resetTitle="7-day wellness reset";
export const resetTask="Guided reset: movement, one habit and a reflection";
const reset=[
 {name:"Start small",activity:"Take a 10-minute easy walk or move gently indoors.",habit:"Choose a regular time for a drink of water.",prompt:"What would make this week feel doable?"},
 {name:"Make movement easy",activity:"Spend 10 minutes on gentle mobility. Try shoulder rolls, seated marches and relaxed ankle circles.",habit:"Set out what you need for tomorrow’s movement.",prompt:"What made it easier to get started?"},
 {name:"Make time to nourish",activity:"Spend 10 minutes planning a meal you enjoy and can realistically make.",habit:"Make time for one meal without rushing.",prompt:"What helped me feel nourished today?"},
 {name:"Find your pace",activity:"Try a comfortable 10-minute walk, easy cycle or seated movement break.",habit:"Take a brief break away from your screen.",prompt:"What pace felt right for me today?"},
 {name:"Build confidence",activity:"Choose 10 minutes of familiar strength movements, such as chair sit-to-stands and wall push-ups. Rest between sets.",habit:"Put a short movement break into your planner.",prompt:"What small win can I acknowledge?"},
 {name:"Make room for rest",activity:"Spend 10 minutes on an easy stretch or a quiet wind-down.",habit:"Set aside a few minutes to unwind before bed.",prompt:"What helped me recharge?"},
 {name:"Keep what worked",activity:"Repeat your favourite 10-minute activity from the week.",habit:"Choose one habit to carry into next week.",prompt:"What would I like to repeat next week?"}
];
export function dayKey(date=new Date()){
 return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
}
const wholeDay=day=>Date.parse(day+"T00:00:00Z")/86400000;
const shiftedDay=(day,days)=>new Date((wholeDay(day)+days)*86400000).toISOString().slice(0,10);
function node(tag,text,parent){
 const element=document.createElement(tag);element.textContent=text;parent?.append(element);return element;
}
async function data(query){
 const response=await query;
 if(response.error)throw response.error;
 return response.data;
}
function action(text,parent,run,status){
 const button=node("button",text,parent);
 button.type="button";
 button.onclick=async()=>{
  if(button.disabled)return;
  button.disabled=true;
  try{await run()}
  catch(error){if(status)status.textContent=error.message||"This action is temporarily unavailable."}
  finally{button.disabled=false}
 };
 return button;
}
function details(title,parent){
 const panel=node("details","",parent);panel.className="card";
 node("summary",title,panel);
 return panel;
}
function plannerLink(parent,date){
 const link=node("a","Open planner for "+date,parent);
 link.href="#planner";
 link.onclick=()=>{
  const picker=document.getElementById("plannerDate");
  if(!picker)return;
  document.querySelector('[data-planner-view="day"]')?.click();
  picker.value=date;
  picker.dispatchEvent(new Event("input",{bubbles:true}));
 };
 return link;
}

export async function mountGuidedReset(sb,user,planner){
 const root=document.getElementById("guidedResetTools");
 if(!root)return;
 const guided=details("7-Day Wellness Reset",root);
 guided.open=true;
 const content=node("div","",guided);
 const message=node("p","Loading your reset…",guided);
 message.setAttribute("role","status");
 async function render(){
  const today=dayKey();
  const rows=await data(sb.from("evolve_challenge_runs").select("id,start_day,evolve_challenge_days(day_number)")
   .eq("user_id",user.id).eq("title",resetTitle).eq("task",resetTask).order("start_day").order("id").limit(1));
  const run=rows[0];
  content.replaceChildren();
  message.textContent="";
  if(!run){
   content.append(bloomPreview(0));
   node("p","Your Reset Bloom starts as a seed. Complete each day to help it grow, then plant it in the Sanctuary.",content);
   action("Start my reset",content,async()=>{

     const existing=await data(sb.from("evolve_challenge_runs").select("id").eq("user_id",user.id)
      .eq("title",resetTitle).eq("task",resetTask).limit(1));
     if(!existing.length){
     const created=await sb.from("evolve_challenge_runs").insert({title:resetTitle,
      task:resetTask,duration_days:7,start_day:today});
     if(created.error&&created.error.code!=="23505")throw created.error;
    }
     await render();
     window.dispatchEvent(new Event("guided-reset-progress"));
   },message);
   return;
  }
  const done=new Set(run.evolve_challenge_days.map(row=>row.day_number).filter(day=>day>=1&&day<=7));
  const day=reset.findIndex((_,index)=>!done.has(index+1));
  const trail=node("ol","",content);
  trail.className="v39-reset-trail";
  trail.setAttribute("aria-label","Your seven reset days");
  for(const [index,lesson] of reset.entries()){
   const step=node("li",done.has(index+1)?"✓":String(index+1),trail);
   step.title="Day "+(index+1)+" · "+lesson.name;
   step.setAttribute("aria-label",step.title+(done.has(index+1)?" · complete":""));
   if(done.has(index+1))step.dataset.complete="true";
   if(index===day)step.setAttribute("aria-current","step");
  }
  content.append(bloomPreview(done.size));
  node("p",done.size+" of 7 days complete · "+done.size*10+" challenge XP",content);
  const bar=node("progress","",content);
  bar.max=7;bar.value=done.size;bar.setAttribute("aria-label","Reset days completed");
  if(day<0){
   node("p","You finished the reset. Open the Sanctuary to choose where to plant your Reset Bloom.",content);
   node("a","Open Sanctuary",content).href="#sanctuary";
   return;
  }
  const date=shiftedDay(run.start_day,day);
  const lesson=reset[day];
  node("h3","Day "+(day+1)+" · "+lesson.name,content);
  for(const [label,text] of [["Activity",lesson.activity],["Habit",lesson.habit],["Reflect",lesson.prompt]]){
   const row=node("p","",content);node("strong",label+" ",row);row.append(text);
  }
  const journal=node("form","",content);
  const note=node("textarea","",node("label","Your reset reflection",journal));
  note.name="reflection";note.maxLength=2000;note.rows=3;
  const reflectionKey="evolve-reset-reflection:"+user.id+":"+run.id+":"+day;
  try{note.value=localStorage.getItem(reflectionKey)||""}catch{}
  note.addEventListener("input",()=>{try{localStorage.setItem(reflectionKey,note.value)}catch{}});
  node("small","Your reset reflection is saved on this device as you type.",journal);
  journal.onsubmit=event=>event.preventDefault();
  if(date>today){node("p","Come back on "+date+" for this day.",content);return}
  const plan=action("Add activity to today’s planner",content,async()=>{
   const title="Reset · "+lesson.name+" (10 min)";
   if(!(await planner.load(today,today)).some(item=>item.title===title))
    await planner.add({title,day:today,category:"workout"});
   plan.textContent="Added to today’s planner";
   window.dispatchEvent(new Event("member-week-changed"));
  },message);
  plannerLink(content,today);
  action("Mark day complete",content,async()=>{
   const completed=await sb.from("evolve_challenge_days").insert({run_id:run.id,day_number:day+1});
   if(completed.error&&completed.error.code!=="23505")throw completed.error;
   await render();
   window.dispatchEvent(new Event("guided-reset-progress"));
  },message);
 }

 await render().catch(error=>{message.textContent=error.message||"Reset could not load."});
 mountFitPicker(root,planner);
}

const activityLibrary={
 gentle:{
   none:["Take an easy walk or march in place","Pause for seated shoulder and ankle mobility","Take a slow full-body stretch break"],
   chair:["Try seated marches, heel raises and shoulder rolls","Take a gentle chair mobility break","Mix chair stretches with relaxed walking"],
   bands:["Try light band rows and relaxed mobility","Alternate gentle band pulls with easy movement","Repeat a light band circuit at a comfortable pace"]
 },
 active:{
   none:["Take a brisk walk with easy breaks","Alternate brisk walking and comfortable bodyweight movements","Take a steady walk or use a low-impact circuit"],
   chair:["Alternate chair sit-to-stands, wall push-ups and easy walking","Try a steady chair circuit with breaks","Combine a chair strength circuit with walking"],
   bands:["Try band rows, supported squats and side steps","Alternate band strength work with easy walking","Repeat a band strength circuit with rest breaks"]
 }
};
function mountFitPicker(root,planner){
 const panel=details("What fits today?",root);
 const form=node("form","",panel);
 const select=(title,items)=>{
  const input=node("select","",node("label",title,form));
  for(const [value,label] of items)node("option",label,input).value=value;
  return input;
 };
 const durations=[10,20,30];
 const time=select("Time available",durations.map(value=>[value,value+" minutes"]));
 const energy=select("How does your energy feel?",[["gentle","Low energy"],["active","Ready to move"]]);
 const gear=select("Equipment",[["none","None"],["chair","Sturdy chair"],["bands","Resistance band"]]);
 const result=node("div","",panel);
 const status=node("p","",panel);status.setAttribute("role","status");
 form.onsubmit=event=>event.preventDefault();
 action("Find an activity",form,async()=>{
  result.replaceChildren();
  status.textContent="";
  const day=dayKey(),minutes=Number(time.value);
  const idea=activityLibrary[energy.value][gear.value][durations.indexOf(minutes)];
  const title=idea+" · "+minutes+" min";
  node("p",title+". Take breaks whenever you need them.",result);
  action("Add to today’s planner",result,async()=>{
   if(!(await planner.load(day,day)).some(item=>item.title===title))
    await planner.add({title,day,category:"workout"});
   status.textContent="Activity added to today’s planner.";
   window.dispatchEvent(new Event("member-week-changed"));
  },status);
  const missed=(await planner.load(shiftedDay(day,-7),shiftedDay(day,-1)))
   .filter(item=>item.category==="workout"&&!item.completed).sort((a,b)=>b.day.localeCompare(a.day));
  if(missed.length){
   const workout=node("select","",node("label","Move a recent planned workout",result));
   for(const item of missed)node("option",item.day+" · "+item.title,workout).value=item.id;
   action("Move workout to today",result,async()=>{
    await planner.move(workout.value,day);
    result.replaceChildren();
    status.textContent="Workout moved to today.";
    window.dispatchEvent(new Event("member-week-changed"));
   },status);
  }
  plannerLink(result,day);
 },status);
}
