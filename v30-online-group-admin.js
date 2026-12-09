import {whatsAppNumber} from "./v53-whatsapp-number.js";
export async function mountOnlineGroupAdmin(sb,trainers){
 const $=id=>document.getElementById(id),form=$("onlineGroupSessionForm"),sessionsEl=$("onlineGroupSessionsAdmin"),bookingsEl=$("onlineGroupBookingsAdmin"),status=$("onlineGroupAdminStatus");
 if(!form||!sessionsEl||!bookingsEl)return;
 const options=form.elements.trainer_id,prior=options.value;options.replaceChildren();
 for(const t of trainers.filter(x=>x.trainer)){const o=document.createElement("option");o.value=t.id;o.textContent=t.email+" · trainer";options.append(o)}
 if([...options.options].some(x=>x.value===prior))options.value=prior;
 async function result(p){const r=await p;if(r.error)throw Error(r.error.message);return r.data}
 if(!form.dataset.bound){form.dataset.bound="1";form.addEventListener("submit",async e=>{
  e.preventDefault();const f=form.elements,button=form.querySelector('button[type="submit"]');button.disabled=true;status.textContent="Saving class…";
  try{const price=Math.round(Number(f.price_rands.value)*100);if(!Number.isFinite(price)||price<100)throw Error("Enter a class price of at least R1.");
   await result(sb.from("evolve_online_group_classes").insert({title:f.title.value.trim(),description:f.description.value.trim(),trainer_id:f.trainer_id.value,trainer_name:f.trainer_name.value.trim(),starts_at:new Date(f.starts_at.value+"+02:00").toISOString(),duration_minutes:Number(f.duration_minutes.value),capacity:Number(f.capacity.value),price_cents:price,payment_url:f.payment_url.value.trim(),platform:f.platform.value,join_url:f.join_url.value.trim()||null,active:true}));
   form.reset();status.textContent="Online group class published.";await refresh();
  }catch(error){status.textContent=error.message||"Class could not be saved."}finally{button.disabled=false}
 })}
 async function refresh(){
  try{
   const [classes,bookings]=await Promise.all([
    result(sb.from("evolve_online_group_classes").select("*").order("starts_at",{ascending:true})),
    result(sb.from("evolve_online_group_bookings").select("*").order("requested_at",{ascending:false}).limit(500))
   ]);
   sessionsEl.replaceChildren();bookingsEl.replaceChildren();
   const classById=new Map(classes.map(x=>[x.id,x])),trainerById=new Map(trainers.map(x=>[x.id,x.email]));
   if(!classes.length)sessionsEl.textContent="No online group classes have been uploaded.";
   for(const x of classes){
    const row=document.createElement("article");row.className="exercise-row";
    const info=document.createElement("span");info.textContent=x.title+" · "+x.trainer_name+" ("+(trainerById.get(x.trainer_id)||"trainer account")+ ") · "+new Date(x.starts_at).toLocaleString("en-ZA",{timeZone:"Africa/Johannesburg"})+" SAST"+" · "+x.duration_minutes+" min · "+x.capacity+" places · "+new Intl.NumberFormat(undefined,{style:"currency",currency:"ZAR"}).format(x.price_cents/100)+" · "+(x.platform==="zoom"?"Zoom":"WhatsApp video")+" · "+(x.active?"Published":"Unpublished");
    const pay=document.createElement("a");pay.href=x.payment_url;pay.target="_blank";pay.rel="noopener noreferrer";pay.textContent="Paystack link";pay.className="outline";
    const toggle=document.createElement("button");toggle.type="button";toggle.className="outline";toggle.textContent=x.active?"Unpublish":"Publish";toggle.onclick=async()=>{toggle.disabled=true;try{await result(sb.from("evolve_online_group_classes").update({active:!x.active}).eq("id",x.id));await refresh()}catch(e){status.textContent=e.message||"Could not update class."}finally{toggle.disabled=false}};
    const linkForm=document.createElement("form");
    const label=document.createElement("label");
    label.textContent="Joining link";
    const linkInput=document.createElement("input");
    linkInput.type="url";
    linkInput.value=x.join_url||"";
    linkInput.placeholder="Link pending";
    label.append(linkInput);
    const save=document.createElement("button");
    save.type="submit";
    save.className="outline";
    save.textContent="Save joining link";
    linkForm.append(label,save);
    linkForm.onsubmit=async event=>{
     event.preventDefault();
     save.disabled=true;
     try{
      await result(sb.from("evolve_online_group_classes").update({join_url:linkInput.value.trim()||null}).eq("id",x.id));
      status.textContent="Joining link updated.";
      await refresh();
     }catch(error){status.textContent=error.message||"Could not save joining link."}
     finally{save.disabled=false}
    };
    row.append(info,pay,toggle,linkForm);sessionsEl.append(row);
   }
   if(!bookings.length)bookingsEl.textContent="No payment requests yet.";
   for(const b of bookings){
    const session=classById.get(b.session_id);if(!session)continue;
    const row=document.createElement("article");row.className="exercise-row";
    const info=document.createElement("span");const member=trainers.find(t=>t.id===b.member_id)?.email||b.member_id;
    const bookedAt=b.paid_at?new Date(b.paid_at).toLocaleString():"Payment requested "+new Date(b.requested_at).toLocaleString();
    info.textContent=session.title+" · "+member+" · "+b.phone+" · Trainer: "+session.trainer_name+" · "+b.status.replaceAll("_"," ")+" / "+b.payment_status+" · "+bookedAt;
    row.append(info);
    if(b.status==="awaiting_payment"&&b.payment_status==="pending"){
     const confirm=document.createElement("button");confirm.type="button";confirm.textContent="Confirm paid & book";confirm.onclick=async()=>{if(!window.confirm("Confirm only after checking this payment in Paystack."))return;confirm.disabled=true;try{await result(sb.rpc("evolve_admin_confirm_online_group_payment",{p_booking:b.id}));status.textContent="Payment confirmed and class place booked.";await refresh()}catch(e){status.textContent=e.message||"Could not confirm payment."}finally{confirm.disabled=false}};
     const cancel=document.createElement("button");cancel.type="button";cancel.className="outline";cancel.textContent="Cancel request";cancel.onclick=async()=>{if(!window.confirm("Cancel this pending payment request?"))return;cancel.disabled=true;try{await result(sb.rpc("evolve_admin_cancel_online_group_request",{p_booking:b.id}));await refresh()}catch(e){status.textContent=e.message||"Could not cancel request."}finally{cancel.disabled=false}};
     row.append(confirm,cancel);
    }else if(b.status==="booked"&&b.payment_status==="paid"&&session.join_url){
     const message=document.createElement("a");message.className="outline";message.target="_blank";message.rel="noopener noreferrer";message.textContent="Send class link on WhatsApp";const digits=whatsAppNumber(b.phone);const body="Your payment is confirmed for "+session.title+" on "+new Date(session.starts_at).toLocaleString("en-ZA",{timeZone:"Africa/Johannesburg"})+" SAST"+". Join using this "+(session.platform==="zoom"?"Zoom":"WhatsApp video")+" link: "+session.join_url;message.href="https://wa.me/"+digits+"?text="+encodeURIComponent(body);if(digits)row.append(message);else row.append(document.createTextNode("Check the client’s WhatsApp number before sending the link."));
    }
    bookingsEl.append(row);
   }
  }catch(error){sessionsEl.textContent="Group session data is unavailable.";bookingsEl.replaceChildren();status.textContent=error.message||"Unable to load online group sessions."}
 }
 $("refreshOnlineGroupAdmin").onclick=refresh;
 await refresh();
}
