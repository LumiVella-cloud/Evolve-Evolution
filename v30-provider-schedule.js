export async function mountProviderSchedule(sb,user){
 const $=id=>document.getElementById(id),form=$("providerAvailabilityForm"),slots=$("providerAvailabilityRows"),requests=$("providerPrivateRequests"),status=$("providerScheduleStatus");
 if(!form||!slots||!requests)return;
 if(!form.dataset.bound){form.dataset.bound="1";form.addEventListener("submit",async e=>{
  e.preventDefault();const f=form.elements,button=form.querySelector('button[type="submit"]');button.disabled=true;status.textContent="Saving available time…";
  try{const row={provider_id:user.id,provider_name:f.provider_name.value.trim(),service_type:f.service_type.value,starts_at:new Date(f.starts_at.value).toISOString(),duration_minutes:Number(f.duration_minutes.value),active:true};const r=await sb.from("evolve_provider_availability").insert(row);if(r.error)throw r.error;status.textContent="Time added to your schedule.";f.starts_at.value="";await refresh()}
  catch(error){status.textContent=error.message||"Could not add this time."}finally{button.disabled=false}
 })}
 async function refresh(){
  status.textContent="Loading your schedule…";
  try{
   const [slotResult,requestResult,groupResult]=await Promise.all([
    sb.from("evolve_provider_availability").select("id,provider_name,service_type,starts_at,duration_minutes,active").eq("provider_id",user.id).gt("starts_at",new Date().toISOString()).order("starts_at"),
    sb.from("evolve_private_sessions").select("id,service,requested_at,status,payment_status,price_cents,payment_url,phone,provider_name,availability_id").eq("provider_id",user.id).order("requested_at",{ascending:true}),
    sb.from("evolve_online_group_classes").select("id,title,starts_at,duration_minutes,platform,join_url").eq("trainer_id",user.id).eq("active",true).gte("starts_at",new Date(new Date().setHours(0,0,0,0)).toISOString()).order("starts_at").limit(12)
   ]);
   if(slotResult.error)throw slotResult.error;if(requestResult.error)throw requestResult.error;
   slots.replaceChildren();requests.replaceChildren();
   const bookedSlots=new Set(requestResult.data.filter(x=>["requested","confirmed"].includes(x.status)).map(x=>x.availability_id).filter(Boolean));
   const open=slotResult.data.filter(x=>x.active&&!bookedSlots.has(x.id));
   renderStaffDashboard(document.getElementById("staffToday"),requestResult.data,open,groupResult);
   if(!open.length)slots.textContent="No open time slots. Add one above when you are available.";
   for(const x of open){const row=document.createElement("div");row.className="exercise-row";const info=document.createElement("span");info.textContent=x.service_type+" · "+new Date(x.starts_at).toLocaleString()+" · "+x.duration_minutes+" min · Open";const remove=document.createElement("button");remove.type="button";remove.className="outline";remove.textContent="Remove time";remove.onclick=async()=>{if(!confirm("Remove this available time?"))return;remove.disabled=true;try{const r=await sb.from("evolve_provider_availability").update({active:false}).eq("id",x.id).eq("provider_id",user.id);if(r.error)throw r.error;await refresh()}catch(e){status.textContent=e.message||"Unable to remove time."}finally{remove.disabled=false}};row.append(info,remove);slots.append(row)}
   if(!requestResult.data.length)requests.textContent="No private session requests.";
   for(const x of [...requestResult.data].sort((a,b)=>Number(b.status==="requested"&&b.payment_status==="paid")-Number(a.status==="requested"&&a.payment_status==="paid"))){const row=document.createElement("article");row.className="exercise-row";const info=document.createElement("span");info.textContent="Client · "+x.service+" · "+new Date(x.requested_at).toLocaleString()+" · "+x.phone+" · "+x.status+" · payment "+x.payment_status;row.append(info);
    if(x.status==="requested"&&x.payment_status==="paid"&&x.payment_url){const confirm=document.createElement("button");confirm.type="button";confirm.textContent="Confirm appointment";confirm.onclick=async()=>{confirm.disabled=true;try{const r=await sb.rpc("evolve_provider_confirm_private",{p_id:x.id});if(r.error)throw r.error;status.textContent="Appointment confirmed.";await refresh()}catch(e){status.textContent=e.message||"Unable to confirm this appointment."}finally{confirm.disabled=false}};row.append(confirm)}
    if(x.status==="requested"){const decline=document.createElement("button");decline.type="button";decline.className="outline";decline.textContent="Decline request";decline.onclick=async()=>{if(!confirm("Decline this request? If the client paid, coordinate a refund with the admin."))return;decline.disabled=true;try{const r=await sb.rpc("evolve_provider_decline_private",{p_id:x.id});if(r.error)throw r.error;status.textContent="Request declined. The time is available again.";await refresh()}catch(e){status.textContent=e.message||"Unable to decline this request."}finally{decline.disabled=false}};row.append(decline)}
    requests.append(row)
   }
   status.textContent="Your availability and assigned requests are up to date.";
  }catch(error){status.textContent=error.message||"Unable to load your schedule."}
 }
 $("refreshProviderSchedule").onclick=refresh;await refresh();
}

function renderStaffDashboard(root,requests,openSlots,groups){
  if(!root)return;
  root.replaceChildren();
  const now=new Date();
  const today=now.toDateString();
  function card(title,label,href){
    const section=document.createElement("article");
    section.className="card";
    const heading=document.createElement("h3");
    heading.textContent=title;
    const link=document.createElement("a");
    link.textContent=label;
    link.href=href;
    section.append(heading,link);
    root.append(section);
    return section;
  }
  function line(section,value){
    const paragraph=document.createElement("p");
    paragraph.textContent=value;
    section.insertBefore(paragraph,section.lastChild);
    return paragraph;
  }
  const format=value=>new Date(value).toLocaleString(undefined,{weekday:"short",day:"numeric",month:"short",hour:"numeric",minute:"2-digit"});
  const schedule=card("Today’s sessions","Open availability","#providerSchedule");
  const sessions=requests.filter(item=>item.status==="confirmed"&&new Date(item.requested_at).toDateString()===today)
    .map(item=>({title:item.service,time:item.requested_at}));
  for(const group of groups.data||[])if(new Date(group.starts_at).toDateString()===today){
    sessions.push({title:group.title,time:group.starts_at,join:group.join_url});
  }
  sessions.sort((a,b)=>new Date(a.time)-new Date(b.time));
  if(!sessions.length)line(schedule,"No confirmed sessions today.");
  for(const session of sessions){
    const row=line(schedule,format(session.time)+" · "+session.title);
    if(/^https:\/\//i.test(session.join||"")){
      const link=document.createElement("a");
      link.href=session.join;
      link.textContent=" · Open class link";
      link.target="_blank";
      link.rel="noopener noreferrer";
      row.append(link);
    }
  }
  if(groups.error)line(schedule,"Group schedule is temporarily unavailable.");
  else {
    const next=groups.data?.find(group=>new Date(group.starts_at).toDateString()!==today);
    if(next)line(schedule,"Next group class: "+next.title+" · "+format(next.starts_at));
  }
  const action=card("Requests to review","Open private requests","#providerPrivateRequests");
  const pending=requests.filter(item=>item.status==="requested"&&new Date(item.requested_at)>=now);
  const ready=pending.filter(item=>item.payment_status==="paid"&&item.payment_url).length;
  line(action,ready+" ready for your confirmation");
  line(action,(pending.length-ready)+" awaiting payment or admin review");
  const clients=card("Client workspace","Choose a client","#staffClients");
  line(clients,openSlots.length+" upcoming open time "+(openSlots.length===1?"slot":"slots"));
}
