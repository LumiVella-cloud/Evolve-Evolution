import {dailyTotals} from "./v30-food-calculations.mjs";

function dayKey(date) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"),
    String(date.getDate()).padStart(2,"0")].join("-");
}
async function read(query) {
  const {data,error}=await query;
  if(error) throw error;
  return data;
}
export async function loadMemberBookings(sb,userId,{includeInactive=false}={}) {
  let privateQuery=sb.from("evolve_private_sessions").select("*").eq("user_id",userId);
  if(!includeInactive)privateQuery=privateQuery.in("status",["requested","confirmed"]);
  const sources=await Promise.allSettled([read(privateQuery),read(sb.rpc("evolve_online_group_catalog"))]);
  const items=[];
  function add({id,title,start,status,href,joinUrl,paymentUrl,duration,provider,type,platform,confirmed,inactive}) {
    const date=new Date(start);
    if(!start||!Number.isFinite(date.getTime())||(!includeInactive&&inactive))return;
    items.push({id,calendarId:type+"-"+id,title,status,href,category:"appointment",day:dayKey(date),
      joinUrl,paymentUrl,duration,provider,type,platform,confirmed,inactive,
      start_time:date.toTimeString().slice(0,5),timestamp:date.getTime()});
  }
  for(const session of sources[0].value||[]) {
    const confirmed=session.status==="confirmed";
    const inactive=!["requested","confirmed"].includes(session.status);
    const paymentUrl=!inactive&&!confirmed&&session.payment_status!=="paid"?session.payment_url:null;
    const status=inactive?(session.status==="cancelled"?"Cancelled":session.status==="declined"?"Declined":"Closed request"):
      confirmed?"Confirmed":session.payment_status==="paid"?"Awaiting provider confirmation":
      paymentUrl?"Payment required":"Waiting for payment link";
    add({id:session.id,title:session.service,start:session.requested_at,status,href:"#privateSessions",
      type:"private",provider:session.provider_name,joinUrl:confirmed?session.join_url:null,
      paymentUrl,duration:session.duration_minutes,confirmed,inactive});
  }
  for(const session of sources[1].value||[]) {
    const confirmed=session.my_status==="booked";
    const pending=session.my_status==="awaiting_payment";
    const expired=session.my_status==="payment_expired";
    if(!confirmed&&!pending&&!expired&&session.my_status!=="cancelled")continue;
    add({id:session.id,title:session.title,start:session.starts_at,href:"#onlineGroupSessions",
      status:confirmed?"Confirmed":pending?"Payment hold active":expired?"Payment hold expired":"Cancelled",
      type:"group",provider:session.trainer_name,platform:session.platform,
      joinUrl:confirmed?session.join_url:null,paymentUrl:pending?session.payment_url:null,
      duration:session.duration_minutes,confirmed,inactive:!confirmed&&!pending});
  }
  return {items:items.sort((a,b)=>a.timestamp-b.timestamp),
    partial:sources.some(result=>result.status==="rejected")};
}

export function mountToday(sb,userId,planner) {
  const root=document.getElementById("myTodayCards");
  function card(title,action,href) {
    const article=document.createElement("article");
    article.className=title==="Next session"?"card today-feature":"card";
    const heading=document.createElement("h3");
    heading.textContent=title;
    const detail=document.createElement("p");
    detail.textContent="Loading…";
    const link=document.createElement("a");
    link.href=href;
    link.textContent=action;
    article.append(heading,detail,link);
    root.append(article);
    return {detail,link};
  }
  const next=card("Next session","Open My Bookings","#myBookings");
  const tasks=card("Today's tasks","Open today's plan","#planner");
  const food=card("Food diary","Open nutrition","#nutrition");
  const reflection=card("Daily reflection","Open daily prompt","#planner");
  for(const item of [tasks,reflection]) item.link.addEventListener("click",()=>{
    document.querySelector('[data-planner-view="day"]').click();
    document.getElementById("v30Today").click();
  });
  function openTool(link, id) {
    link.addEventListener("click", () => {
      requestAnimationFrame(() => {
        const target=document.getElementById(id);
        for(let parent=target;parent;parent=parent.parentElement) {
          if(parent.tagName==="DETAILS") parent.open=true;
        }
        target.scrollIntoView({block:"start"});
      });
    });
  }
  openTool(food.link,"v30FoodDiary");
  openTool(reflection.link,"v30JournalPrompt");
  let revision=0;
  function refresh() {
    const token=++revision;
    const day=dayKey(new Date());
    async function show(card,request,describe) {
      try {
        const data=await request;
        if(token===revision) card.detail.textContent=describe(data);
      } catch {
        if(token===revision) card.detail.textContent="Temporarily unavailable.";
      }
    }
    show(next,planner.bookings(),({items,partial})=>{
      const item=items.find(booking=>booking.timestamp>=Date.now());
      next.link.href="#myBookings";
      next.link.textContent=item?"View My Bookings":"Open My Bookings";
      if(!item) return partial?"Some bookings are temporarily unavailable.":"No upcoming sessions on your schedule.";
      return item.title+" · "+new Date(item.timestamp).toLocaleString(undefined,{weekday:"short",
        month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})+" · "+item.status;
    });
    show(tasks,planner.load(day,day),events=>{
      const open=events.filter(item=>item.category==="task"&&!item.completed);
      return open.length ? open.slice(0,3).map(item=>item.title).join(" · ")+
        (open.length>3?" · +"+(open.length-3)+" more":"") : "No open tasks today.";
    });
    show(food,Promise.all([
      read(sb.from("evolve_food_diary").select("*").eq("user_id",userId).eq("day",day).limit(1000)),
      read(sb.from("evolve_food_goals").select("kcal").eq("user_id",userId).maybeSingle())
    ]),([entries,goal])=>{
      if(!entries.length) return "No foods logged today.";
      const energy=dailyTotals(entries).kcal;
      return Math.round(energy.known)+" kcal logged"+(goal?.kcal?" / "+goal.kcal+" kcal target":"")+
        (energy.missing||entries.length>=1000?" (partial total)":"");
    });
    show(reflection,read(sb.from("evolve_client_planner").select("reflection")
      .eq("user_id",userId).eq("day",day).maybeSingle()),plan=>
      plan?.reflection?.trim()?"Today's reflection is saved.":"Today's prompt is ready for you.");
  }
  for(const event of ["focus","hashchange","member-bookings-changed","member-week-changed"]) window.addEventListener(event,()=>{
    if(!location.hash||location.hash==="#overview") refresh();
  });
  refresh();
}

export function bookingReminder(item) {
  const start=new Date(item.timestamp);
  const format=date=>date.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"");
  const escape=value=>String(value).replace(/\\/g,"\\\\").replace(/\r?\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
  const portal=new URL(item.href,location.href).href;
  const join=/^https:\/\//i.test(item.joinUrl||"")?item.joinUrl:portal;
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Evolve-Evolution//Bookings//EN",
    "BEGIN:VEVENT","UID:"+escape(item.calendarId||item.id)+"@evolve-evolution.co.za","DTSTAMP:"+format(new Date()),
    "DTSTART:"+format(start),"SUMMARY:"+escape(item.title),"URL:"+join,
    "DESCRIPTION:"+escape("Open your session: "+join)];
  if(Number(item.duration)>0) lines.push("DTEND:"+format(new Date(item.timestamp+item.duration*60000)));
  lines.push("BEGIN:VALARM","TRIGGER:-PT30M","ACTION:DISPLAY","DESCRIPTION:Your Evolve-Evolution session starts in 30 minutes.",
    "END:VALARM","END:VEVENT","END:VCALENDAR","");
  const url=URL.createObjectURL(new Blob([lines.join("\r\n")],{type:"text/calendar;charset=utf-8"}));
  const link=document.createElement("a");
  link.href=url;
  link.download="evolve-session.ics";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
