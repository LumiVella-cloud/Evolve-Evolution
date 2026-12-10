import {bookingReminder,loadMemberBookings} from "./v31-today.js?v=61";

const dateFormat=new Intl.DateTimeFormat("en-ZA",{
  timeZone:"Africa/Johannesburg",dateStyle:"medium",timeStyle:"short"
});

function node(tag,label){
  const element=document.createElement(tag);
  element.textContent=label;
  return element;
}

function externalLink(value,label){
  try{
    const url=new URL(value);
    if(url.protocol!=="https:")return null;
    const link=node("a",label);
    link.href=url.href;
    link.target="_blank";
    link.rel="noopener noreferrer";
    return link;
  }catch{return null}
}

function bookingCard(item,upcoming){
  const card=node("article","");
  card.className="card booking-desk-card";
  const heading=node("h4",item.title);
  const kind=node("small",item.type==="group"?"Online group class":"Private session");
  const when=node("p",dateFormat.format(item.timestamp)+" SAST");
  if(item.duration>0)when.append(" · "+item.duration+" min");
  if(item.provider)when.append(" · "+item.provider);
  const status=node("strong",item.status);
  status.className="booking-desk-status";
  card.append(kind,heading,when,status);

  const actions=node("div","");
  actions.className="booking-desk-actions";
  const details=node("a",item.inactive||!upcoming?"View sessions":"View session details");
  details.href=item.href;
  const payment=upcoming&&!item.inactive&&!item.confirmed&&externalLink(item.paymentUrl,"Pay with Paystack");
  if(payment){
    actions.append(payment);
    card.append(node("p","If you’ve already paid, wait for admin to verify your payment."));
  }
  if(upcoming&&item.confirmed){
    const join=externalLink(item.joinUrl,item.platform==="zoom"?"Join on Zoom":item.platform==="whatsapp"?"Join on WhatsApp":"Join session");
    if(join)actions.append(join);
    else if(item.type==="group")card.append(node("p","The joining link will appear here when your trainer adds it."));
    const calendar=node("button","Add to calendar");
    calendar.type="button";
    calendar.className="outline";
    calendar.onclick=()=>bookingReminder(item);
    actions.append(calendar);
  }
  actions.append(details);
  card.append(actions);
  return card;
}

export function mountMyBookings(sb,userId){
  const rows=document.getElementById("myBookingsRows");
  const status=document.getElementById("myBookingsStatus");
  const retry=document.getElementById("refreshMyBookings");
  let revision=0;
  async function refresh(){
    const token=++revision;
    retry.disabled=true;
    status.textContent="Checking your bookings…";
    try{
      const {items,partial}=await loadMemberBookings(sb,userId,{includeInactive:true});
      if(token!==revision)return;
      const now=Date.now();
      const active=item=>!item.inactive&&item.timestamp+Number(item.duration||0)*60000>=now;
      const upcoming=items.filter(active);
      const earlier=items.filter(item=>!active(item)).reverse();
      const groups=[["Upcoming and in progress",upcoming,true],["Earlier and closed requests",earlier,false]];
      rows.replaceChildren();
      for(const [label,bookings,isUpcoming] of groups){
        if(!bookings.length)continue;
        const section=node("section","");
        section.append(node("h3",label),...bookings.map(item=>bookingCard(item,isUpcoming)));
        rows.append(section);
      }
      status.textContent=partial?"Some bookings are unavailable. Refresh to try again.":
        items.length?"":"You have no bookings to display yet.";
    }catch{
      if(token===revision)status.textContent="Bookings could not be loaded. Refresh to try again.";
    }finally{
      if(token===revision)retry.disabled=false;
    }
  }
  retry.onclick=refresh;
  for(const event of ["hashchange","focus","member-bookings-changed"]){
    window.addEventListener(event,()=>{if(location.hash==="#myBookings")void refresh()});
  }
  if(location.hash==="#myBookings")void refresh();
}
