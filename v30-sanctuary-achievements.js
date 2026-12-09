import {sanctuaryArt} from "./v60-sanctuary-art.js";
import {gardenPreviewButton} from "./v44-garden-preview.js?v=60";
const trophies=[
 {name:"First steps",xp:10,label:"10 XP",symbol:"star",colour:"sage"},
 {name:"Golden beginnings",xp:50,label:"50 XP",symbol:"sun",colour:"gold"},
 {name:"Dedicated explorer",xp:100,label:"100 XP",symbol:"gem",colour:"sky"},
 {name:"Journey finisher",challenges:1,label:"Complete a challenge",symbol:"flower",colour:"rose"},
 {name:"Sanctuary guardian",xp:350,label:"350 XP",symbol:"leaf",colour:"emerald"},
 {name:"Evolution legend",xp:750,label:"750 XP",symbol:"crown",colour:"violet"}
];
function element(tag,className,text){
 const node=document.createElement(tag);
 if(className)node.className=className;
 if(text)node.textContent=text;
 return node;
}
export function mountAchievements(root){
 const panel=element("section","v30-companion-care");
 const heading=element("h4","","Evolution trophy room");
 const summary=element("p","muted");
 const list=element("div","v30-sanctuary-collectibles v43-trophy-grid");
 panel.append(heading,summary,list);
 root.append(panel);
 return (xp,completed)=>{
  list.replaceChildren();
  let earnedCount=0;
  for(const trophy of trophies){
   const earned=trophy.challenges?completed>=trophy.challenges:xp>=trophy.xp;
   if(earned)earnedCount++;
   const card=element("article","v30-sanctuary-item-card v43-trophy-card");
   card.dataset.earned=String(earned);
   card.dataset.colour=trophy.colour;
   const art=element("div","v43-trophy-art");
   art.dataset.colour=trophy.colour;
   art.setAttribute("aria-hidden","true");
   const medal=element("span","v43-trophy-medal");
   medal.append(sanctuaryArt(trophy.symbol));
   art.append(medal);
   card.append(art,element("strong","",trophy.name),
    element("small","",trophy.label),element("small","v43-trophy-status",earned?"Earned":"Locked"),gardenPreviewButton(root,trophy.name,art));
   list.append(card);
  }
  summary.textContent=earnedCount+" of "+trophies.length+" trophies earned";
 };
}
