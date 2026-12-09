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
export async function loadMemberBookings(sb,userId) {
  const [privateRows,groupRows]=await Promise.allSettled([
    read(sb.from("evolve_private_sessions").select("id,service,requested_at,status,payment_status,payment_url")
      .eq("user_id",userId).in("status",["requested","confirmed"])),
    read(sb.rpc("evolve_online_group_catalog"))
  ]);
  const items=[];
  function add(id,title,start,status,href) {
    const date=new Date(start);
    if(!start || !Number.isFinite(date.getTime())) return;
    items.push({id,title,status,href,category:"appointment",day:dayKey(date),
      start_time:date.toTimeString().slice(0,5),timestamp:date.getTime()});
  }
  for(const session of privateRows.value||[]) {
    let status="Waiting for payment link";
    if(session.status==="confirmed") status="Confirmed";
    else if(session.payment_status==="paid") status="Waiting for provider confirmation";
    else if(session.payment_url) status="Waiting for payment verification";
    add(session.id,session.service,session.requested_at,status,"#privateSessions");
  }
  for(const session of groupRows.value||[]) {
    if(session.my_status==="booked") add(session.id,session.title,session.starts_at,"Confirmed","#onlineGroupSessions");
    if(session.my_status==="awaiting_payment") add(session.id,session.title,session.starts_at,"Waiting for payment verification","#onlineGroupSessions");
  }
  return {items:items.sort((a,b)=>a.timestamp-b.timestamp),
    partial:[privateRows,groupRows].some(result=>result.status==="rejected")};
}

export function mountToday(sb,userId,planner) {
  const root=document.getElementById("myTodayCards");
  function card(title,action,href) {
    const article=document.createElement("article");
    article.className="card";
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
  const next=card("Next session","Open planner","#planner");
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
      next.link.href=item?.href||"#planner";
      next.link.textContent=item?"View booking":"Open planner";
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
  for(const event of ["focus","hashchange","member-bookings-changed"]) window.addEventListener(event,()=>{
    if(!location.hash||location.hash==="#overview") refresh();
  });
  refresh();
}
