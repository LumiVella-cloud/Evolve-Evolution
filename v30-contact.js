const form=document.getElementById("v30PublicContact");
if(form){
const status=form.querySelector("[role=status]"),submit=form.querySelector("button"),sitekey=form.dataset.sitekey;
let widget=null,token="",busy=false;
if(!sitekey){status.textContent="Online enquiries are not enabled yet. Please use WhatsApp.";submit.disabled=true}
else{
const script=document.createElement("script");script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";script.async=true;
script.onload=()=>{try{widget=window.turnstile.render("#v30Turnstile",{sitekey,action:"public_enquiry",callback:t=>{token=t;submit.disabled=busy},"expired-callback":()=>{token="";submit.disabled=true},"error-callback":()=>{token="";submit.disabled=true;status.textContent="Security check unavailable. Please use WhatsApp or retry."}})}catch{status.textContent="Security check unavailable."}};
script.onerror=()=>{status.textContent="Security check unavailable. Please use WhatsApp."};document.head.append(script);
}
form.addEventListener("submit",async e=>{e.preventDefault();if(busy||!token||!form.reportValidity())return;busy=true;submit.disabled=true;status.textContent="Sending enquiry…";const f=form.elements;
try{const r=await fetch("https://hcatisdfrdnbnsjfgycm.supabase.co/functions/v1/evolve-public-enquiry",{method:"POST",headers:{"Content-Type":"application/json","apikey":"sb_publishable_sURs5KvRZzJwEPKmtgmp4Q_mhUO1DnP"},body:JSON.stringify({full_name:f.full_name.value.trim(),email:f.email.value.trim(),phone:f.phone.value.trim(),category:f.category.value,subject:f.subject.value.trim(),message:f.message.value.trim(),turnstile_token:token})});const data=await r.json();if(!r.ok||data.success!==true||typeof data.ticket_reference!=="string")throw Error(r.status===429?"Please wait before sending another enquiry.":"Enquiry could not be sent. Please retry or use WhatsApp.");status.textContent="Enquiry received"+(data.ticket_reference?" · "+data.ticket_reference:"")+". Thank you.";form.reset()}catch(e){status.textContent=e.message||"Enquiry unavailable."}finally{busy=false;token="";submit.disabled=true;if(widget!==null)window.turnstile.reset(widget)}});
}
