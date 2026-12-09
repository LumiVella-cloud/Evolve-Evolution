const tz="Africa/Johannesburg";
const date=new Intl.DateTimeFormat("sv-SE",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit"});
const clock=new Intl.DateTimeFormat("en-ZA",{timeZone:tz,dateStyle:"medium",timeStyle:"short"});
function el(tag,text,parent){
 const item=document.createElement(tag);item.textContent=text;parent?.append(item);return item;
}
async function get(query){
 const {data,error}=await query;
 if(error)throw Error(error.message);
 return data;
}
function panel(parent,title,href,label){
 const card=el("article","",parent);card.className="me-resource card";
 el("h3",title,card);
 const body=el("div","",card);
 if(href){const link=el("a",label,card);link.href=href}
 return body;
}
function list(parent,rows,message,format){
 parent.replaceChildren();
 if(!rows.length){el("p",message,parent);return}
 for(const row of rows)el("p",format(row),parent);
}
function fill(body,result,empty,format){
 if(result.status==="fulfilled")list(body,result.value||[],empty,format);
 else list(body,[],"Temporarily unavailable.");
}

export function mountMEWorkspace(sb,user,host,clientSelect){
 const root=el("section","",host);
 root.id="meClientWorkspace";
 el("h2","Client workspace",root);
 const selected=el("p","Choose an assigned client.",root);
 const grid=el("div","",root);grid.className="me-media-cards";
 const dateCard=panel(grid,"Upcoming coaching","#meCalendar","Open calendar");
 const messages=panel(grid,"Recent messages","#meMessages","Open conversation");
 const tasks=panel(grid,"Open goals and exercises","#meCoachingTools","Manage activities");
 const resources=panel(grid,"Private resources","#meMediaStudio","Open Media Library");
 const share=el("a","Share a private resource with this client",root);
 share.href="#meMediaStudio";
 share.hidden=true;
 share.onclick=()=>window.dispatchEvent(new CustomEvent("me-share-with-client",{detail:clientSelect.value}));
 const notesPanel=el("details","",root);notesPanel.className="me-staff-notes";
 el("summary","Private staff notes",notesPanel);
 el("p","These notes are visible to you while this client is assigned to you.",notesPanel);
 const noteRows=el("div","",notesPanel);
 const form=el("form","",notesPanel);
 const input=el("textarea","",el("label","Add a private note",form));
 input.maxLength=4000;input.required=true;
 const save=el("button","Save note",form);
 const feedback=el("p","",form);feedback.setAttribute("role","status");
 let active="",revision=0;

 async function refresh(){
  const client=clientSelect.value,token=++revision;
  if(active!==client){active=client;form.reset();feedback.textContent=""}
  selected.textContent=client?"Viewing "+clientSelect.selectedOptions[0]?.textContent:"Choose an assigned client.";
  grid.hidden=notesPanel.hidden=share.hidden=!client;
  if(!client)return;
  for(const body of [dateCard,messages,tasks,resources,noteRows])body.textContent="Loading…";
  const scoped=(table,columns)=>sb.from(table).select(columns).eq("coach_id",user.id).eq("client_id",client);
  const results=await Promise.allSettled([
   get(scoped("evolve_me_appointments","title,starts_at,status").in("status",["proposed","confirmed"]).gte("starts_at",new Date().toISOString()).order("starts_at").limit(3)),
   get(scoped("evolve_me_messages","body,sender_id").order("created_at",{ascending:false}).limit(3)),
   get(scoped("evolve_me_tasks","title,due_day").eq("completed",false).order("due_day").limit(5)),
   get(scoped("evolve_me_media","title,published").eq("audience","client").order("created_at",{ascending:false}).limit(5)),
   get(scoped("evolve_me_staff_notes","body,created_at").order("created_at",{ascending:false}).limit(15))
  ]);
  if(token!==revision||clientSelect.value!==client)return;
  fill(dateCard,results[0],"No upcoming appointments.",row=>row.title+" · "+clock.format(new Date(row.starts_at))+" · "+row.status);
  fill(messages,results[1],"No messages yet.",row=>(row.sender_id===user.id?"You: ":"Client: ")+row.body.slice(0,180));
  fill(tasks,results[2],"No open goals or exercises.",row=>row.title+(row.due_day?" · "+row.due_day:""));
  fill(resources,results[3],"No private resources yet.",row=>row.title+" · "+(row.published?"Shared":"Draft"));
  fill(noteRows,results[4],"No notes yet.",row=>clock.format(new Date(row.created_at))+" · "+row.body);
 }
 form.onsubmit=async event=>{
  event.preventDefault();
  const client=clientSelect.value;
  if(!client||!input.value.trim()||save.disabled)return;
  save.disabled=true;
  try{
   await get(sb.from("evolve_me_staff_notes").insert({coach_id:user.id,client_id:client,body:input.value.trim()}));
   if(client===clientSelect.value){form.reset();await refresh();feedback.textContent="Private note saved."}
  }catch(error){feedback.textContent=error.message||"Could not save note."}
  finally{save.disabled=false}
 };
 const rerender=()=>{if(root.isConnected&&!host.hidden)void refresh()};
 clientSelect.addEventListener("change",rerender);
 for(const event of ["me-appointment-changed","me-assigned-clients-changed","me-media-changed","focus"])
  window.addEventListener(event,rerender);
 void refresh();
}

export function mountMEToday(sb,user,host,clientSelect){
 const root=el("section","",host);root.id="meToday";
 const head=el("div","",root);head.className="me-studio-actions";
 el("h2","Today in M.E Studio",head);
 const refreshButton=el("button","Refresh",head);refreshButton.className="me-secondary";refreshButton.type="button";
 const grid=el("div","",root);grid.className="me-media-cards";
 const schedule=panel(grid,"Today’s appointments","#meCalendar","Open calendar");
 const unread=panel(grid,"Unread messages","#meMessages","Open messages");
 const followups=panel(grid,"Overdue activities","#meClientWorkspace","Open client workspace");
 let revision=0;
 async function refresh(){
  const token=++revision;
  const day=date.format(new Date());
  const start=new Date(day+"T00:00:00+02:00");
  const end=new Date(start.getTime()+86400000);
  const labels=new Map(Array.from(clientSelect.options,row=>[row.value,row.textContent]));
  const [meetings,messages,actions]=await Promise.allSettled([
   get(sb.from("evolve_me_appointments").select("title,starts_at,status,client_id").eq("coach_id",user.id).in("status",["confirmed","proposed"]).gte("starts_at",start.toISOString()).lt("starts_at",end.toISOString()).order("starts_at")),
   get(sb.rpc("evolve_me_unread_count")),
   get(sb.from("evolve_me_tasks").select("title,due_day,client_id").eq("coach_id",user.id).eq("completed",false).lt("due_day",day).order("due_day").limit(12))
  ]);
  if(token!==revision)return;
  fill(schedule,meetings,"Nothing booked today.",row=>clock.format(new Date(row.starts_at))+" · "+(labels.get(row.client_id)||"Assigned client")+" · "+row.title+" · "+row.status);
  unread.textContent=messages.status==="fulfilled"?String(messages.value??0)+" unread":"Messages unavailable.";
  fill(followups,actions,"No overdue activities.",row=>(labels.get(row.client_id)||"Assigned client")+" · "+row.title+" · due "+row.due_day);
 }
 refreshButton.onclick=refresh;
 for(const event of ["me-appointment-changed","me-assigned-clients-changed","focus"])
  window.addEventListener(event,()=>{if(root.isConnected&&!host.hidden)void refresh()});
 void refresh();
}
