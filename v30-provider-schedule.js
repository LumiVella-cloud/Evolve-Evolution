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
   const [slotResult,requestResult]=await Promise.all([
    sb.from("evolve_provider_availability").select("id,provider_name,service_type,starts_at,duration_minutes,active").eq("provider_id",user.id).gt("starts_at",new Date().toISOString()).order("starts_at"),
    sb.from("evolve_private_sessions").select("id,service,requested_at,status,payment_status,price_cents,payment_url,phone,provider_name,availability_id").eq("provider_id",user.id).order("requested_at",{ascending:true})
   ]);
   if(slotResult.error)throw slotResult.error;if(requestResult.error)throw requestResult.error;
   slots.replaceChildren();requests.replaceChildren();
   const bookedSlots=new Set(requestResult.data.filter(x=>["requested","confirmed"].includes(x.status)).map(x=>x.availability_id).filter(Boolean));
   const open=slotResult.data.filter(x=>x.active&&!bookedSlots.has(x.id));
   if(!open.length)slots.textContent="No open time slots. Add one above when you are available.";
   for(const x of open){const row=document.createElement("div");row.className="exercise-row";const info=document.createElement("span");info.textContent=x.service_type+" · "+new Date(x.starts_at).toLocaleString()+" · "+x.duration_minutes+" min · Open";const remove=document.createElement("button");remove.type="button";remove.className="outline";remove.textContent="Remove time";remove.onclick=async()=>{if(!confirm("Remove this available time?"))return;remove.disabled=true;try{const r=await sb.from("evolve_provider_availability").update({active:false}).eq("id",x.id).eq("provider_id",user.id);if(r.error)throw r.error;await refresh()}catch(e){status.textContent=e.message||"Unable to remove time."}finally{remove.disabled=false}};row.append(info,remove);slots.append(row)}
   if(!requestResult.data.length)requests.textContent="No private session requests.";
   for(const x of requestResult.data){const row=document.createElement("article");row.className="exercise-row";const info=document.createElement("span");info.textContent=(x.provider_name||"Client")+" · "+x.service+" · "+new Date(x.requested_at).toLocaleString()+" · "+x.phone+" · "+x.status+" · payment "+x.payment_status;row.append(info);
    if(x.status==="requested"&&x.payment_status==="paid"&&x.payment_url){const confirm=document.createElement("button");confirm.type="button";confirm.textContent="Confirm appointment";confirm.onclick=async()=>{confirm.disabled=true;try{const r=await sb.rpc("evolve_provider_confirm_private",{p_id:x.id});if(r.error)throw r.error;status.textContent="Appointment confirmed.";await refresh()}catch(e){status.textContent=e.message||"Unable to confirm this appointment."}finally{confirm.disabled=false}};row.append(confirm)}
    if(x.status==="requested"){const decline=document.createElement("button");decline.type="button";decline.className="outline";decline.textContent="Decline request";decline.onclick=async()=>{if(!confirm("Decline this request? If the client paid, coordinate a refund with the admin."))return;decline.disabled=true;try{const r=await sb.rpc("evolve_provider_decline_private",{p_id:x.id});if(r.error)throw r.error;status.textContent="Request declined. The time is available again.";await refresh()}catch(e){status.textContent=e.message||"Unable to decline this request."}finally{decline.disabled=false}};row.append(decline)}
    requests.append(row)
   }
   status.textContent="Your availability and assigned requests are up to date.";
  }catch(error){status.textContent=error.message||"Unable to load your schedule."}
 }
 $("refreshProviderSchedule").onclick=refresh;await refresh();
}
