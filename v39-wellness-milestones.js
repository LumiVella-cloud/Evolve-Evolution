import {sanctuaryArt} from "./v60-sanctuary-art.js";
import {mountGardenBloom,bloomPreview} from "./v40-reset-bloom.js?v=45";
import {resetTitle,resetTask} from "./v39-guided-reset.js?v=40";

export function mountWellnessMilestones(sb,user,parent){
 const shelf=document.createElement("div");
 shelf.className="v30-sanctuary-collectibles v39-milestones";
 parent.append(shelf);
 const updateBloom=mountGardenBloom(sb,user,parent.closest(".v30-sanctuary-root"));
 let revision=0;
 async function refresh(){
  const version=++revision;
  const [groups,courses,reset]=await Promise.all([
   sb.from("evolve_online_group_bookings").select("id").eq("member_id",user.id).eq("status","booked").eq("payment_status","paid").limit(1),
   sb.from("evolve_me_course_awards").select("course_id").eq("member_id",user.id).limit(1),
   sb.from("evolve_challenge_runs").select("evolve_challenge_days(day_number)").eq("user_id",user.id)
    .eq("title",resetTitle).eq("task",resetTask).eq("duration_days",7).limit(1)
  ]);
  if(version!==revision)return;
  const completed=new Set(reset.data?.[0]?.evolve_challenge_days.map(item=>item.day_number).filter(day=>day>=1&&day<=7));
  updateBloom(reset.error?null:completed.size);
  shelf.replaceChildren();
  for(const [image,title,goal,earned,error] of [
   ["ticket","First Class Ticket","Confirm your first paid online group class.",!!groups.data?.length,groups.error],
   ["medal","First Course Medal","Finish your first M.E course.",!!courses.data?.length,courses.error],
   ["flower","Reset Bloom","Complete all seven days of the Wellness Reset.",completed.size===7,reset.error]
  ]){
   const tile=document.createElement("article");
   tile.className="v30-sanctuary-item-card";
   const art=document.createElement("span");
   art.className="v30-sanctuary-item-art v34-collectible-icon";
   if(title==="Reset Bloom"){art.append(bloomPreview(completed.size));}
   else{art.append(sanctuaryArt(image));art.setAttribute("aria-hidden","true");}
   const label=document.createElement("strong");label.textContent=title;
   const detail=document.createElement("small");detail.textContent=error?"Status unavailable":earned?"Unlocked":goal;
   tile.dataset.unlocked=String(earned);
   tile.append(art,label,detail);shelf.append(tile);
  }
 }
 for(const event of ["guided-reset-progress","focus","member-bookings-changed"])
  window.addEventListener(event,()=>{if(parent.isConnected)void refresh().catch(()=>{})});
 void refresh().catch(()=>{});
}

