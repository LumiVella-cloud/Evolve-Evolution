import {placeGardenOrnament} from "./v34-sanctuary-collectibles.js?v=60";

const previews=new WeakMap();

export function clearGardenPreview(root){
 const preview=previews.get(root);
 if(!preview)return;
 preview.panel.remove();
 preview.placement.remove();
 preview.button.textContent="Preview in garden";
 preview.button.setAttribute("aria-pressed","false");
 previews.delete(root);
}

export function gardenPreviewButton(root,name,art,key=name){
 const button=document.createElement("button");
 button.type="button";
 button.className="outline";
 button.textContent="Preview in garden";
 button.setAttribute("aria-pressed","false");
 button.onclick=()=>{
  const repeat=previews.get(root)?.button===button;
  clearGardenPreview(root);
  if(repeat)return;
  const scene=root.querySelector(".v30-garden-scene");
  if(!scene)return;
  let stage=scene.closest(".v45-garden-stage");
  if(!stage){
   stage=document.createElement("div");
   stage.className="v45-garden-stage";
   scene.before(stage);
   stage.append(scene);
  }

  const placement=document.createElement("div");
  placement.className="v56-preview-placement";
  const artwork=art.cloneNode(true);
  artwork.setAttribute("aria-hidden","true");
  placement.setAttribute("aria-hidden","true");
  placement.append(artwork);
  const panel=document.createElement("div");
  panel.className="v44-garden-preview";
  panel.setAttribute("aria-label","Garden preview");
  const caption=document.createElement("span");
  caption.className="v44-preview-caption";
  const label=document.createElement("strong");
  label.textContent=name;
  const note=document.createElement("small");
  note.textContent="Preview only";
  const close=document.createElement("button");
  close.type="button";
  close.className="outline";
  close.textContent="Close preview";
  close.onclick=()=>{
   clearGardenPreview(root);
   if(button.isConnected&&!button.closest("[hidden]"))button.focus();
   else scene.scrollIntoView({block:"center"});
  };
  caption.append(label,note);
  panel.append(caption,close);
  placeGardenOrnament(stage,placement,key);
  stage.after(panel);
  previews.set(root,{button,panel,placement});
  button.textContent="End garden preview";
  button.setAttribute("aria-pressed","true");
  for(let parent=stage.parentElement;parent;parent=parent.parentElement){
   if(parent.tagName==="DETAILS")parent.open=true;
  }
  close.focus({preventScroll:true});
  placement.scrollIntoView({block:"center"});
 };
 return button;
}
