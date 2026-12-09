import {rewardExpansion,shopExpansion} from "./v43-sanctuary-catalog.js";
export const collectibleIcons={
  seedling:"🌱",sunstone:"☀️",moonflower:"🌙",phoenix:"🔥",rainbow:"🌈",
  windchime:"🎐",pond:"🪷",greenhouse:"🪴",gazebo:"🏛️",waterfall:"💧"
};

const expansion=new Map([...rewardExpansion,...shopExpansion].map(([id,,,icon,collection])=>[id,{icon,collection}]));
export function decorateCollectible(art,id){
  const item=expansion.get(id);
  const icon=item?.icon||collectibleIcons[id];
  if(!icon)return false;
  art.classList.add("v34-collectible-icon");
  art.dataset.collectible=id;
  if(item)art.dataset.collection=item.collection;
  art.textContent=icon;
  return true;
}

export function placeCollectible(scene,id,name,visible){
  if(!scene||(!collectibleIcons[id]&&!expansion.has(id)))return;
  const stage=scene.closest(".v45-garden-stage");
  if(!stage)return;
  let shelf=stage.querySelector(".v34-garden-collectibles");
  if(!shelf){
    if(!visible)return;
    shelf=document.createElement("div");
    shelf.className="v34-garden-collectibles";
    stage.append(shelf);
  }
  const existing=shelf.querySelector('[data-collectible="'+id+'"]');
  if(!visible){
    existing?.remove();
    return;
  }
  if(existing)return;
  const ornament=document.createElement("span");
  decorateCollectible(ornament,id);
  ornament.title=name;
  ornament.setAttribute("role","img");
  ornament.setAttribute("aria-label",name);
  shelf.append(ornament);
}
