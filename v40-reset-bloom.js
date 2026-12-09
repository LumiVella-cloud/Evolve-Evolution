const spots=[
 ["entrance","At the garden entrance"],
 ["water","Near the water"],
 ["grove","By the grove"]
];
const stages=[
 "Seed","First sprout","Two fresh leaves","Growing stem","Flower bud","Petals opening","Almost in bloom","Full bloom"
];
export function bloomPreview(completed){
 const frame=document.createElement("div");
 const count=Math.max(0,Math.min(7,Math.trunc(Number(completed)||0)));
 frame.className="v40-bloom";
 frame.dataset.stage=String(count);
 frame.setAttribute("role","img");
 frame.setAttribute("aria-label","Reset Bloom: "+stages[count]+", "+count+" of 7 days complete");
 for(const part of ["soil","seed","stem","leaf-a","leaf-b","petals","centre"]){
  const element=document.createElement("span");
  element.className="v40-bloom-"+part;
  if(part==="petals")for(let i=0;i<5;i++)element.append(document.createElement("i"));
  frame.append(element);
 }
 return frame;
}
function element(tag,text,parent){
 const node=document.createElement(tag);
 node.textContent=text;
 parent.append(node);
 return node;
}
export function mountGardenBloom(sb,user,sanctuary){
 const scene=sanctuary?.querySelector(".v30-garden-scene");
 const stage=scene?.closest(".v45-garden-stage");
 if(!stage)return ()=>{};
 const marker=document.createElement("div");
 marker.className="v40-garden-bloom";
 stage.append(marker);
 const panel=document.createElement("section");
 panel.className="v40-bloom-panel";
 stage.after(panel);
 element("h4","Your Reset Bloom",panel);
 const growth=element("p","Loading bloom progress…",panel);
 const form=element("form","",panel);
 form.hidden=true;
 const selector=element("select","",element("label","Choose a garden spot",form));
 for(const [spot,label] of spots)selector.append(new Option(label,spot));
 const button=element("button","Plant my bloom",form);
 const status=element("p","",panel);
 status.setAttribute("role","status");
 const link=element("a","Open the Wellness Reset",panel);
 link.href="#overview";
 let saved=null, completed=0, ready=false;
 let progressKnown=false;
 function draw(){
  if(!progressKnown)return;
  marker.dataset.spot=completed===7&&saved?saved:"entrance";
  marker.replaceChildren(bloomPreview(completed));
  form.hidden=!(completed===7&&ready);
  growth.textContent=completed===7?(saved?"Bloom planted":"Your bloom is ready to plant")
   :stages[completed]+" · "+completed+" of 7 reset days complete";
  button.textContent=saved?"Move my bloom":"Plant my bloom";
 }
 void (async()=>{
  try{
   const {data,error}=await sb.from("evolve_sanctuary_preferences").select("reset_bloom_spot").eq("user_id",user.id).maybeSingle();
   if(error)throw error;
   saved=spots.some(([spot])=>spot===data?.reset_bloom_spot)?data.reset_bloom_spot:null;
   if(saved)selector.value=saved;
   ready=true;
   draw();
  }catch{status.textContent="Garden placement is temporarily unavailable."}
 })();
 form.onsubmit=async event=>{
  event.preventDefault();
  if(completed!==7||!ready||button.disabled)return;
  const spot=selector.value;
  button.disabled=true;
  selector.disabled=true;
  status.textContent="Saving your garden spot…";
  try{
   const {error}=await sb.from("evolve_sanctuary_preferences").upsert(
    {user_id:user.id,reset_bloom_spot:spot},{onConflict:"user_id"});
   if(error)throw error;
   saved=spot;
   draw();
   status.textContent="Your Reset Bloom is planted "+spots.find(([id])=>id===spot)[1].toLowerCase()+".";
  }catch{status.textContent="Could not save the garden spot. Try again."}
  finally{button.disabled=false;selector.disabled=false}
 };
 return count=>{
  if(count===null){
   growth.textContent="Bloom progress is temporarily unavailable.";
   form.hidden=true;
   progressKnown=false;
   return;
  }
  completed=count;
  progressKnown=true;
  draw();
 };
}
