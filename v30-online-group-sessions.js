import {whatsAppNumber} from "./v53-whatsapp-number.js";
const $=id=>document.getElementById(id);
const root=$("onlineGroupSessions"),list=$("onlineGroupSessionList"),status=$("onlineGroupSessionStatus");
let api=null,busy=false;
const money=n=>new Intl.NumberFormat(undefined,{style:"currency",currency:"ZAR",minimumFractionDigits:0,maximumFractionDigits:2}).format(Number(n||0)/100);
function node(tag,text){const x=document.createElement(tag);if(text)x.textContent=text;return x}
function safeLink(url,label){if(!url||!/^https:\/\//i.test(url))return null;const a=node("a",label);a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.className="outline";return a}
function render(sessions){
 list.replaceChildren();
 if(!sessions.length){list.textContent="No upcoming online group sessions are available yet.";return}
 for(const session of sessions){
  const card=node("article");card.className="card v30-online-session-card";
  const eyebrow=node("span",session.platform==="zoom"?"ZOOM GROUP CLASS":"WHATSAPP VIDEO CLASS");eyebrow.className="eyebrow";
  const title=node("h3",session.title),description=node("p",session.description||"Join a small online group session led by your assigned trainer.");
  const details=node("p",new Date(session.starts_at).toLocaleString(undefined,{timeZone:"Africa/Johannesburg",weekday:"long",day:"numeric",month:"long",year:"numeric",hour:"numeric",minute:"2-digit"})+" SAST · "+session.duration_minutes+" min");
  const trainer=node("p","Trainer: "+session.trainer_name);
  const price=node("p",money(session.price_cents)+" · "+Math.max(0,Number(session.spaces||0))+" spot"+(Number(session.spaces)===1?"":"s")+" available");
  card.append(eyebrow,title,description,details,trainer,price);
  if(session.my_status==="booked"){
   const confirmed=node("p","Payment confirmed · Your place is booked.");
   const join=safeLink(session.join_url,session.platform==="zoom"?"Join Zoom class":"Open WhatsApp video class");
   card.append(confirmed);if(join)card.append(join);else card.append(node("p","Your joining link will appear here closer to the class."));
  }else if(session.my_status==="awaiting_payment"&&session.payment_url){
   const pending=node("p","Your spot is held for 30 minutes while you pay. The booking is confirmed after the admin verifies your Paystack payment.");
   const pay=safeLink(session.payment_url,"Continue to Paystack");
   if(pay)pay.dataset.payForSession=session.id;
   card.append(pending);if(pay)card.append(pay);
  }else{
   if(session.my_status==="payment_expired")card.append(node("p","Your 30-minute payment hold expired. If you already paid, contact us; otherwise request a fresh hold."));
   else if(session.my_status==="cancelled")card.append(node("p","This payment request was cancelled. You can request a new spot if one is available."));
   const form=node("form");form.className="v30-online-session-request";
   const label=node("label","WhatsApp phone number");
   const input=node("input");input.name="phone";input.type="tel";input.autocomplete="tel";input.required=true;input.maxLength=40;input.placeholder="+27 60 000 0000";input.value=session.my_phone||"";
   label.append(input);const button=node("button",session.my_status==="payment_expired"||session.my_status==="cancelled"?"Request a new payment hold":"Reserve a spot & get payment link");
   button.type="submit";button.disabled=busy||Number(session.spaces)<1;form.append(label,button);
   form.addEventListener("submit",async event=>{
    event.preventDefault();if(busy||!api)return;busy=true;button.disabled=true;
    let reserved=false;
    let message="";
    try{
     const digits=whatsAppNumber(input.value);
     if(!digits)throw Error("Enter a valid South African number or a number with its country code.");
     const result=await api.request(session.id,"+"+digits);
     if(!result?.payment_url)throw Error("Payment link is unavailable for this class.");
     reserved=true;
     message="Your spot is held for 30 minutes. Continue to Paystack to pay.";
    }catch(error){message=error.message||"Unable to request a place. Please try again."}
    finally{
     busy=false;
     if(reserved){
      await refresh();
      const pay=Array.from(list.querySelectorAll("[data-pay-for-session]")).find(link=>link.dataset.payForSession===session.id);
      if(pay){status.textContent=message;pay.focus()}
     }else{
      button.disabled=false;
      status.textContent=message;
     }
     window.dispatchEvent(new Event("member-bookings-changed"));
    }
   });
   card.append(form);
  }
  if(["awaiting_payment","payment_expired","booked"].includes(session.my_status)){
   const help=card.appendChild(node("a","I need help with this booking"));
   help.href="#v30Support";
   help.className="v54-booking-help";
  }
  list.append(card);
 }
}
async function refresh(){if(!api)return;status.textContent="Loading online group sessions…";try{const rows=await api.list();render(rows);status.textContent="Payment must be verified before a place is confirmed."}catch{list.replaceChildren();status.textContent="Online group sessions are temporarily unavailable."}}
function connect(){api=window.v30OnlineGroupApi||api;if(api&&!root.dataset.mounted){root.dataset.mounted="1";$("refreshOnlineGroupSessions").onclick=refresh;refresh()}}
window.addEventListener("v30-online-group-sessions-ready",connect);connect();
