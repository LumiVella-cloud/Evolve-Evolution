import {sanctuaryArt} from "./v60-sanctuary-art.js";
import {gardenPreviewButton,clearGardenPreview} from "./v44-garden-preview.js?v=60";
import {rewardExpansion} from "./v43-sanctuary-catalog.js?v=60";
import {mountWellnessMilestones} from "./v39-wellness-milestones.js?v=60";
import {decorateCollectible,placeCollectible} from "./v34-sanctuary-collectibles.js?v=60";
const artPositions={bow:"0% 0%",lantern:"33.333% 0%",crown:"66.667% 0%",stars:"100% 0%"};
export const rewards=[{id:"bow",name:"Golden bow",xp:50},{id:"crown",name:"Royal crown",xp:200},{id:"lantern",name:"Garden lantern",xp:100},{id:"stars",name:"Starlight garden",xp:350},
  {id:"seedling",name:"Jade seedling",xp:75},
  {id:"sunstone",name:"Sunstone",xp:150},
  {id:"moonflower",name:"Moonflower charm",xp:275},
  {id:"phoenix",name:"Phoenix ember",xp:500},
  {id:"rainbow",name:"Rainbow arch",xp:750},...rewardExpansion.map(([id,name,xp])=>({id,name,xp}))].sort((a,b)=>a.xp-b.xp);
export function mountSanctuaryRewards(root,sb,user){const panel=document.createElement("section");panel.className="v30-companion-care";const h=document.createElement("h4");h.textContent="Sanctuary collection";panel.append(h);const note=document.createElement("p");note.textContent="Earn XP through your wellness challenges to unlock these keepsakes. No coins or purchases needed.";panel.append(note);const list=document.createElement("div");list.className="v30-sanctuary-collectibles";const buttons=[];let stored=new Set(),xpNow=0,storageReady=false;const feedback=document.createElement("p");feedback.className="v30-sanctuary-status";feedback.setAttribute("role","status");const filter=document.createElement("select");filter.setAttribute("aria-label","Filter XP rewards");for(const [value,label] of [["all","All XP rewards"],["earned","Unlocked"],["locked","Still to unlock"]])filter.add(new Option(label,value));const tally=document.createElement("p");tally.className="muted";panel.append(filter,tally,list,feedback);for(const item of rewards){const tile=document.createElement("article");tile.className="v30-sanctuary-item-card";const art=document.createElement("span");art.className="v30-sanctuary-item-art";if(!decorateCollectible(art,item.id))art.style.setProperty("--collectible-position",artPositions[item.id]);art.setAttribute("aria-hidden","true");const title=document.createElement("strong");title.textContent=item.name;const detail=document.createElement("small");detail.textContent=item.xp+" XP reward";const b=document.createElement("button");b.type="button";b.disabled=true;b.setAttribute("aria-pressed","false");b.onclick=async()=>{const scene=root.querySelector(".v30-garden-scene");if(!scene)return;clearGardenPreview(root);const active=b.getAttribute("aria-pressed")!=="true";b.setAttribute("aria-pressed",String(active));scene.classList.toggle("v30-reward-"+item.id,active);placeCollectible(scene,item.id,item.name,active);b.textContent=active?"Hide from garden":"Display in garden";if(active)stored.add(item.id);else stored.delete(item.id);if(storageReady){b.disabled=true;try{const r=await sb.from("evolve_sanctuary_inventory").upsert({user_id:user.id,item_id:item.id,equipped:active},{onConflict:"user_id,item_id"});feedback.textContent=r.error?"Could not save this choice; it is shown in your garden preview.":"Garden choice saved."}catch{feedback.textContent="Could not save this choice; it is shown in your garden preview."}finally{b.disabled=xpNow<item.xp}}};buttons.push({b,item,tile});tile.append(art,title,detail,b,gardenPreviewButton(root,item.name,art,item.id));list.append(tile)}const courseCollection=document.createElement("div");courseCollection.className=list.className;panel.append(courseCollection);
if(sb&&user)sb.from("evolve_me_course_awards").select("course_title").eq("member_id",user.id).order("earned_at",{ascending:false}).then(({data,error})=>{
  if(error)return;
  for(const award of data){
    const tile=document.createElement("article");
    tile.className="v30-sanctuary-item-card";
    const art=document.createElement("span");
    art.className="v30-sanctuary-item-art v34-collectible-icon";
    art.append(sanctuaryArt("medal"));
    art.setAttribute("aria-hidden","true");
    const title=document.createElement("strong");
    title.textContent=award.course_title;
    const detail=document.createElement("small");
    detail.textContent="M.E course medal";
    tile.append(art,title,detail);
    courseCollection.append(tile);
  }
});
root.append(panel);mountWellnessMilestones(sb,user,panel);const update=xp=>{xpNow=xp;tally.textContent=rewards.filter(item=>xp>=item.xp).length+" of "+rewards.length+" rewards unlocked";for(const {b,item,tile} of buttons){tile.hidden=(filter.value==="earned"&&xp<item.xp)||(filter.value==="locked"&&xp>=item.xp);b.disabled=xp<item.xp;const active=!b.disabled&&stored.has(item.id);b.setAttribute("aria-pressed",String(active));root.querySelector(".v30-garden-scene")?.classList.toggle("v30-reward-"+item.id,active);placeCollectible(root.querySelector(".v30-garden-scene"),item.id,item.name,active);b.textContent=b.disabled?item.xp+" XP to unlock":active?"Hide from garden":"Display in garden"}};filter.onchange=()=>{clearGardenPreview(root);update(xpNow)};if(sb&&user)(async()=>{try{const r=await sb.from("evolve_sanctuary_inventory").select("item_id,equipped").eq("user_id",user.id);if(r.error)throw Error();stored=new Set((r.data||[]).filter(x=>x.equipped).map(x=>x.item_id));storageReady=true;feedback.textContent="";update(xpNow)}catch{feedback.textContent="Garden choices will be previewed for this visit."}})();return update}
