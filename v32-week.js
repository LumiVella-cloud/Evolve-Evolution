function dayKey(date) {
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
}
function offset(date, days) {
  const result=new Date(date);
  result.setDate(result.getDate()+days);
  return result;
}
function label(date) {
  return date.toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
}
function node(tag,text,parent) {
  const element=document.createElement(tag);
  element.textContent=text;
  parent?.append(element);
  return element;
}
function button(text,parent) {
  const action=node("button",text,parent);
  action.type="button";
  return action;
}
function panel(title,root) {
  const details=node("details","",root);
  details.className="card";
  node("summary",title,details);
  return details;
}
export function mountWeekTools(planner,userId) {
  const root=document.getElementById("memberWeekTools");
  const setup=panel("Plan my first week",root);
  const form=node("form","",setup);
  const goal=node("select","",node("label","My goal",form));
  const goals={strength:"Build strength",fitness:"Improve fitness",mobility:"Move more comfortably",balance:"Build a balanced routine"};
  for(const [value,title] of Object.entries(goals)) node("option",title,goal).value=value;
  const minutes=node("select","",node("label","Time per session",form));
  for(const value of [10,15,20,30,45,60]) node("option",value+" minutes",minutes).value=value;
  minutes.value="20";
  const days=node("fieldset","",form);
  node("legend","Days I’m available",days);
  const choices=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"].map((name,index)=>{
    const row=node("label","",days);
    const input=node("input","",row);
    input.type="checkbox";
    input.value=index;
    row.append(name);
    return input;
  });
  const preview=button("Preview my week",form);
  const suggestions=node("div","",setup);
  const setupStatus=node("p","",setup);
  setupStatus.setAttribute("role","status");
  const workouts={strength:["Full-body strength","Lower-body strength","Upper-body strength"],
    fitness:["Brisk walk","Low-impact cardio","Steady movement"],
    mobility:["Gentle mobility","Stretch and reset","Full-body mobility"],
    balance:["Enjoyable movement","Gentle stretching","Brisk walk"]};
  preview.onclick=()=>{
    suggestions.replaceChildren();
    setupStatus.textContent="";
    const today=new Date();
    const selected=choices.filter(choice=>choice.checked).map(choice=>Number(choice.value));
    if(!selected.length){setupStatus.textContent="Choose at least one day.";return}
    const proposed=[];
    for(let i=0;i<7;i++){
      const date=offset(today,i);
      if(!selected.includes((date.getDay()+6)%7)) continue;
      const options=workouts[goal.value];
      proposed.push({day:dayKey(date),title:options[proposed.length%options.length]+" · "+minutes.value+" min",category:"workout"});
    }
    proposed.push({day:dayKey(offset(today,6)),title:"Reflect on my first week",category:"task"});
    const editors=proposed.map(item=>{
      const date=new Date(item.day+"T12:00:00");
      const row=node("label",label(date),suggestions);
      const input=node("input","",row);
      input.value=item.title;
      input.maxLength=120;
      return {item,input};
    });
    node("p","Edit any suggestion or clear it to skip it.",suggestions);
    const save=button("Save to my planner",suggestions);
    save.onclick=async()=>{
      const items=editors.map(({item,input})=>({...item,title:input.value.trim()})).filter(item=>item.title);
      if(!items.length){setupStatus.textContent="Keep at least one suggestion.";return}
      save.disabled=true;
      try{
        await planner.addWeek(items);
        suggestions.replaceChildren();
        setupStatus.textContent="Your week is saved. Open your planner to see it.";
        window.dispatchEvent(new Event("member-week-changed"));
      }catch{
        setupStatus.textContent="Could not save your week. Try again.";
        save.disabled=false;
      }
    };
  };
  const checkIn=panel("Weekly check-in",root);
  const recap=node("p","",checkIn);
  recap.setAttribute("role","status");
  const reflection=node("textarea","",node("label","What felt manageable this week?",checkIn));
  reflection.maxLength=2000;
  const saveNote=button("Save check-in on this device",checkIn);
  const feedback=node("p","",checkIn);
  feedback.setAttribute("role","status");
  const carry=node("div","",checkIn);
  const date=new Date();
  const monday=offset(date,-((date.getDay()+6)%7));
  const key="evolve-weekly-check-in:"+userId+":"+dayKey(monday);
  try{reflection.value=localStorage.getItem(key)||""}catch{}
  saveNote.onclick=()=>{
    try{localStorage.setItem(key,reflection.value);feedback.textContent="Check-in saved."}
    catch{feedback.textContent="This browser could not save your check-in."}
  };
  async function load(){
    if(!checkIn.open)return;
    carry.replaceChildren();
    recap.textContent="Loading this week…";
    try{
      const items=await planner.load(dayKey(monday),dayKey(offset(monday,6)));
      const tasks=items.filter(item=>item.category==="task");
      recap.textContent=tasks.filter(item=>item.completed).length+" of "+tasks.length+" tasks completed · "+items.filter(item=>item.category==="workout").length+" planned workouts";
      for(const item of tasks.filter(item=>!item.completed)){
        const row=node("p",item.title+" ",carry);
        const move=button("Move to next week",row);
        move.onclick=async()=>{
          move.disabled=true;
          const next=offset(new Date(item.day+"T12:00:00"),7);
          try{
            await planner.move(item.id,dayKey(next));
            feedback.textContent="Moved to "+label(next)+".";
            await load();
            window.dispatchEvent(new Event("member-week-changed"));
          }catch{feedback.textContent="Could not move this task.";move.disabled=false}
        };
      }
    }catch{recap.textContent="This week’s plans are temporarily unavailable."}
  }
  checkIn.addEventListener("toggle",load);
}
