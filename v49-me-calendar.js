const tz="Africa/Johannesburg";
const localDate=new Intl.DateTimeFormat("sv-SE",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit"});
const timeLabel=new Intl.DateTimeFormat("en-ZA",{timeZone:tz,hour:"2-digit",minute:"2-digit"});
const fullLabel=new Intl.DateTimeFormat("en-ZA",{timeZone:tz,dateStyle:"full"});
const ymd=d=>d.toISOString().slice(0,10);
const next=(s,days)=>new Date(Date.parse(s+"T00:00:00Z")+days*86400000);
const midnight=day=>new Date(day+"T00:00:00+02:00").toISOString();
function element(tag,text,parent){
 const node=document.createElement(tag);node.textContent=text;parent?.append(node);return node;
}
function btn(text,host,fn){
 const node=element("button",text,host);node.type="button";node.className="me-secondary";node.onclick=fn;return node;
}
async function get(query){
 const r=await query;if(r.error)throw Error(r.error.message);return r.data;
}
export function mountMECalendar(sb,user,host,clientSelect){
 const root=element("section","",host);root.id="meCalendar";
 const header=element("header","",root);header.className="me-calendar-heading";
 element("h2","M.E Calendar",header);
 element("span","SAST",header).className="me-calendar-zone";
 const controls=element("div","",root);controls.className="me-calendar-view";
 controls.setAttribute("role","group");controls.setAttribute("aria-label","Calendar view");
 const toolbar=element("div","",root);toolbar.className="me-calendar-toolbar";
 const navigation=element("div","",toolbar);navigation.className="me-calendar-period";
 const period=element("strong","",navigation);period.setAttribute("aria-live","polite");
 const arrows=element("div","",toolbar);arrows.className="me-calendar-arrows";
 const extras=element("div","",root);extras.className="me-calendar-extras";
 let selected=localDate.format(new Date()),view="week",revision=0;
 const tabs=new Map();
 for(const key of ["day","week","month"])tabs.set(key,btn(key[0].toUpperCase()+key.slice(1),controls,()=>{view=key;void load()}));
 const jump=element("label","Jump to date",extras);
 const date=element("input","",jump);
 date.type="date";date.value=selected;
 date.onchange=()=>{if(date.value){selected=date.value;void load()}};
 function step(direction){
  if(view==="month"){
   const start=next(selected,0);start.setUTCDate(1);start.setUTCMonth(start.getUTCMonth()+direction);
   selected=ymd(start);
  }else selected=ymd(next(selected,direction*(view==="week"?7:1)));
  date.value=selected;void load();
 }
 const previous=btn("‹",arrows,()=>step(-1));previous.setAttribute("aria-label","Previous period");
 const forward=btn("›",arrows,()=>step(1));forward.setAttribute("aria-label","Next period");
 btn("Today",extras,()=>{selected=localDate.format(new Date());date.value=selected;void load()});
 const weekdays=element("div","",root);weekdays.className="me-calendar-weekdays";
 weekdays.setAttribute("aria-hidden","true");
 for(const name of ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"])element("span",name,weekdays);
 const days=element("div","",root);days.className="me-calendar-grid";
 const list=element("div","",root);list.className="me-calendar-list";
 const status=element("p","",root);status.setAttribute("role","status");
 const availability=element("div","",root);availability.className="me-calendar-availability";
 element("h3","Availability",availability);
 const single=element("details","",availability);
 element("summary","Offer one booking time",single);
 const form=element("form","",single);
 const start=element("input","",element("label","Date and time (SAST)",form));start.type="datetime-local";start.required=true;
 const duration=element("input","",element("label","Duration (minutes)",form));duration.type="number";duration.min="15";duration.max="120";duration.value="45";duration.required=true;
 const save=element("button","Add availability",form);
 const feedback=element("p","",form);feedback.setAttribute("role","status");
 form.onsubmit=async event=>{
  event.preventDefault();save.disabled=true;
  try{
   const instant=new Date(start.value+"+02:00");
   if(!Number.isFinite(instant.getTime())||instant<=new Date())throw Error("Choose a future time.");
   await get(sb.from("evolve_me_calendar_slots").upsert({coach_id:user.id,starts_at:instant.toISOString(),duration_minutes:Number(duration.value),active:true},{onConflict:"coach_id,starts_at",ignoreDuplicates:true}).select("id")).then(rows=>{if(!rows.length)throw Error("A time already exists at this start. Reactivate it from the calendar if needed.")});
   selected=localDate.format(instant);date.value=selected;
   start.value="";feedback.textContent="Booking time added.";
   await load();
  }catch(error){feedback.textContent=error.message||"Could not add availability."}
  finally{save.disabled=false}
 };

 const recurring=element("details","",availability);
 element("summary","Add weekly availability",recurring);
 const repeatForm=element("form","",recurring);
 const recurringField=(label,type,value,min,max)=>{
  const field=element("input","",element("label",label,repeatForm));field.type=type;field.required=true;
  if(value!==undefined)field.value=value;
  if(min!==undefined)field.min=min;
  if(max!==undefined)field.max=max;
  return field;
 };
 const first=recurringField("First date","date",selected,localDate.format(new Date()));
 const begin=recurringField("Start time (SAST)","time","14:00");
 const end=recurringField("End time (SAST)","time","17:00");
 const length=recurringField("Session minutes","number",45,15,120);
 const pause=recurringField("Break between sessions (minutes)","number",15,0,120);
 const weeks=recurringField("Number of weeks","number",4,1,12);
 element("p","Times repeat on the weekday you choose. Pause individual slots on dates you’ll be away.",repeatForm);
 const repeatButton=element("button","Add weekly times",repeatForm);
 const repeatStatus=element("p","",repeatForm);repeatStatus.setAttribute("role","status");
 repeatForm.onsubmit=async event=>{
  event.preventDefault();repeatButton.disabled=true;
  try{
   const count=await get(sb.rpc("evolve_me_add_weekly_slots",{p_first:first.value,p_start:begin.value,p_end:end.value,
    p_minutes:Number(length.value),p_break:Number(pause.value),p_weeks:Number(weeks.value)}));
   selected=first.value;date.value=selected;
   repeatStatus.textContent=count?count+" new times added. Existing or overlapping times were skipped.":"No new times added. These times may already exist or overlap.";
   await load();
  }catch(error){repeatStatus.textContent=error.message||"Could not add weekly availability."}
  finally{repeatButton.disabled=false}
 };
 function range(){
  if(view==="day")return [selected,ymd(next(selected,1))];
  const picked=next(selected,0);
  if(view==="week"){
   const first=ymd(next(selected,-((picked.getUTCDay()+6)%7)));
   return [first,ymd(next(first,7))];
  }
  picked.setUTCDate(1);
  const first=ymd(picked);
  picked.setUTCMonth(picked.getUTCMonth()+1);
  return [first,ymd(picked)];
 }
 async function load(){
  const token=++revision;
  for(const [key,tab] of tabs)tab.setAttribute("aria-pressed",String(view===key));
  const [from,to]=range();
  const monthLabel=new Intl.DateTimeFormat("en-ZA",{timeZone:"UTC",month:"long",year:"numeric"});
  const shortDate=new Intl.DateTimeFormat("en-ZA",{timeZone:"UTC",day:"numeric",month:"short"});
  period.textContent=view==="month"?monthLabel.format(next(selected,0)):
   view==="week"?shortDate.format(next(from,0))+" – "+shortDate.format(next(to,-1)):shortDate.format(next(selected,0));
  weekdays.hidden=days.hidden=view==="day";
  status.textContent="Loading calendar…";
  try{
   const [appointments,slots]=await Promise.all([
    get(sb.from("evolve_me_appointments").select("id,title,client_id,starts_at,duration_minutes,status").eq("coach_id",user.id).gte("starts_at",midnight(from)).lt("starts_at",midnight(to)).order("starts_at")),
    get(sb.from("evolve_me_calendar_slots").select("id,starts_at,duration_minutes,active").eq("coach_id",user.id).gte("starts_at",midnight(from)).lt("starts_at",midnight(to)).order("starts_at"))
   ]);
   if(token!==revision)return;
   const labels=new Map(Array.from(clientSelect.options,option=>[option.value,option.textContent]));
   const blocked=slot=>appointments.some(item=>{
    if(!["confirmed","proposed"].includes(item.status))return false;
    const startA=Date.parse(item.starts_at),startS=Date.parse(slot.starts_at);
    return startA<startS+slot.duration_minutes*60000&&startS<startA+item.duration_minutes*60000;
   });
   const items=[
    ...appointments.map(row=>({...row,label:row.title+" · "+(labels.get(row.client_id)||"Assigned client")+" · "+row.status})),
    ...slots.filter(slot=>!blocked(slot)).map(row=>({...row,slot:true,label:row.active?"Available to book":"Availability paused"}))
   ].sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
   days.replaceChildren();list.replaceChildren();
   if(view==="month")for(let i=0;i<(next(from,0).getUTCDay()+6)%7;i++)element("span","",days);
   const todayKey=localDate.format(new Date());
   if(view!=="day")for(let day=from;day<to;day=ymd(next(day,1))){
    const cell=btn(String(next(day,0).getUTCDate()),days,()=>{selected=day;date.value=day;void load()});
    cell.setAttribute("aria-label",fullLabel.format(next(day,0)));
    cell.setAttribute("aria-pressed",String(day===selected));
    if(day===todayKey)cell.setAttribute("aria-current","date");
    const count=items.filter(item=>localDate.format(new Date(item.starts_at))===day).length;
    if(count){const badge=element("small",String(count),cell);badge.setAttribute("aria-hidden","true");cell.setAttribute("aria-label",fullLabel.format(next(day,0))+", "+count+(count===1?" item":" items"));}
   }
   element("h3",fullLabel.format(next(selected,0)),list);
   const today=items.filter(item=>localDate.format(new Date(item.starts_at))===selected);
   if(!today.length)element("p","Nothing scheduled for this date.",list).className="me-calendar-empty";
   for(const item of today){
    const row=element("article","",list);
    row.dataset.kind=item.slot?(item.active?"available":"paused"):item.status;
    element("time",timeLabel.format(new Date(item.starts_at)),row).dateTime=item.starts_at;
    element("strong",item.label,row);
    element("p",item.duration_minutes+" min",row);
    if(item.slot&&Date.parse(item.starts_at)>Date.now()){
     const toggle=btn(item.active?"Pause booking":"Reopen booking",row,async()=>{
      toggle.disabled=true;
      try{await get(sb.from("evolve_me_calendar_slots").update({active:!item.active}).eq("id",item.id));await load()}
      catch(error){status.textContent=error.message;toggle.disabled=false}
     });
    }
   }
   status.textContent="";
  }catch(error){if(token===revision)status.textContent="Calendar unavailable. "+error.message}
 }
 window.addEventListener("me-appointment-changed",()=>{if(root.isConnected)void load()});
 window.addEventListener("focus",()=>{if(root.isConnected)void load()});
 void load();
}
export function mountMEBooking(sb,host,onBooked){
 const box=element("section","",host);box.className="me-client-library";
 element("h3","Book a coaching time",box);
 const status=element("p","",box);status.setAttribute("role","status");
 const times=element("select","",element("label","Available times (SAST)",box));
 let revision=0;
 async function load(){
  const token=++revision;
  times.disabled=true;book.disabled=true;
  try{
   const slots=await get(sb.rpc("evolve_me_calendar_open_slots"));
   if(token!==revision)return;
   times.replaceChildren(new Option(slots.length?"Choose a time":"No times available",""));
   for(const slot of slots){
    const date=new Date(slot.starts_at);
    times.add(new Option(fullLabel.format(date)+" · "+timeLabel.format(date)+" · "+slot.duration_minutes+" min · "+slot.coach_label,slot.id));
   }
   times.disabled=!slots.length;
  }catch{if(token===revision)status.textContent="Available times could not be loaded."}
 }
 const book=btn("Confirm coaching time",box,async()=>{
  if(!times.value)return;
  book.disabled=true;
  try{await get(sb.rpc("evolve_me_book_calendar_slot",{p_slot:times.value}));await load();onBooked();status.textContent="Your coaching session is confirmed."}
  catch(error){await load();status.textContent=error.message}
 });
 book.disabled=true;
 times.onchange=()=>{book.disabled=!times.value};
 btn("Refresh available times",box,()=>void load());
 if(host.tagName==="DETAILS")host.addEventListener("toggle",()=>{if(host.open)void load()});
 window.addEventListener("me-appointment-changed",()=>{if(box.isConnected&&host.open)void load()});
 if(host.open)void load();
}
