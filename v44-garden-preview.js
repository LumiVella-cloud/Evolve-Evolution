const previews=new WeakMap();

export function clearGardenPreview(root){
 const preview=previews.get(root);
 if(!preview)return;
 preview.panel.remove();
 preview.button.textContent="Preview in garden";
 preview.button.setAttribute("aria-pressed","false");
 previews.delete(root);
}

export function gardenPreviewButton(root,name,art){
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
  const stage=scene?.closest(".v45-garden-stage");
  if(!stage)return;
  const panel=document.createElement("div");
  panel.className="v44-garden-preview";
  panel.setAttribute("aria-label","Garden preview");
  const artwork=art.cloneNode(true);
  artwork.setAttribute("aria-hidden","true");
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
  };
  caption.append(label,note);
  panel.append(artwork,caption,close);
  stage.append(panel);
  previews.set(root,{button,panel});
  button.textContent="End garden preview";
  button.setAttribute("aria-pressed","true");
  close.focus({preventScroll:true});
  stage.scrollIntoView({block:"center"});
 };
 return button;
}
