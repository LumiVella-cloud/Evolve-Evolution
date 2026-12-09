export const collectibleIcons={
  seedling:"🌱",sunstone:"☀️",moonflower:"🌙",phoenix:"🔥",rainbow:"🌈",
  windchime:"🎐",pond:"🪷",greenhouse:"🪴",gazebo:"🏛️",waterfall:"💧"
};

export function decorateCollectible(art,id){
  const icon=collectibleIcons[id];
  if(!icon)return false;
  art.classList.add("v34-collectible-icon");
  art.dataset.collectible=id;
  art.textContent=icon;
  return true;
}

export function placeCollectible(scene,id,name,visible){
  if(!scene||!collectibleIcons[id])return;
  let shelf=scene.querySelector(".v34-garden-collectibles");
  if(!shelf){
    if(!visible)return;
    shelf=document.createElement("div");
    shelf.className="v34-garden-collectibles";
    scene.append(shelf);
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
