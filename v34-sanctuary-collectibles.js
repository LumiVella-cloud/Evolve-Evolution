import {sanctuaryArt} from "./v60-sanctuary-art.js";
import {rewardExpansion,shopExpansion} from "./v43-sanctuary-catalog.js?v=60";
export const collectibleIcons={
  seedling:"leaf",sunstone:"sun",moonflower:"moon",phoenix:"flame",rainbow:"arch",
  windchime:"chime",pond:"pool",greenhouse:"planter",gazebo:"tower",waterfall:"drop"
};

const expansion=new Map([...rewardExpansion,...shopExpansion].map(([id,,,icon,collection])=>[id,{icon,collection}]));
export function decorateCollectible(art,id){
  const item=expansion.get(id);
  const icon=item?.icon||collectibleIcons[id];
  if(!icon)return false;
  art.classList.add("v34-collectible-icon");
  art.dataset.collectible=id;
  if(item)art.dataset.collection=item.collection;
  art.replaceChildren(sanctuaryArt(icon));
  return true;
}

const gardenPlots=[
  [19,24],[33,24],[47,24],[61,24],[75,24],
  [19,47],[33,47],[47,47],[61,47],[75,47]
];

export function placeGardenOrnament(stage,node,key){
  const occupied=new Set([...stage.querySelectorAll("[data-garden-plot]")]
    .map(item=>Number(item.dataset.gardenPlot)));
  let hash=0;
  for(const letter of key)hash=(Math.imul(hash,31)+letter.codePointAt(0))>>>0;
  for(let offset=0;offset<gardenPlots.length;offset++){
    const index=(hash+offset)%gardenPlots.length;
    if(occupied.has(index))continue;
    const [left,bottom]=gardenPlots[index];
    node.dataset.gardenPlot=String(index);
    node.style.setProperty("--garden-left",left+"%");
    node.style.setProperty("--garden-bottom",bottom+"%");
    stage.append(node);
    return;
  }
  let beds=stage.parentElement.querySelector(".v59-garden-beds");
  if(!beds){
    beds=document.createElement("div");
    beds.className="v59-garden-beds";
    beds.setAttribute("aria-label","More garden plots");
    stage.after(beds);
  }
  beds.append(node);
}

export function placeCollectible(scene,id,name,visible){
  if(!scene||(!collectibleIcons[id]&&!expansion.has(id)))return;
  const stage=scene.closest(".v45-garden-stage");
  if(!stage)return;
  const existing=[...stage.parentElement.querySelectorAll(".v59-garden-ornament")]
    .find(item=>item.dataset.collectible===id);
  if(!visible){
    existing?.remove();
    return;
  }
  if(existing)return;
  const ornament=document.createElement("span");
  decorateCollectible(ornament,id);
  ornament.classList.add("v59-garden-ornament");
  ornament.title=name;
  ornament.setAttribute("role","img");
  ornament.setAttribute("aria-label",name);
  placeGardenOrnament(stage,ornament,id);
}
