const types={"video/mp4":"video","audio/mpeg":"audio","audio/mp4":"audio","image/jpeg":"image","image/png":"image","image/webp":"image","application/pdf":"pdf"};
const icons={video:"▶",audio:"♫",image:"▧",pdf:"▤"};
const bucketName="evolve-me-media";
const categories={general:"General",confidence:"Confidence",mindset:"Mindset",workshops:"Workshop Replays",activities:"Exercises & Activities"};
const covers={forest:["Forest","sanctuary-forest.webp"],movement:["Movement","fitness-studio.webp"],nourishment:["Nourishment","nutrition-centre.webp"]};
const mediaFields="title,description,media_type,object_path,category,cover,featured";

function el(tag,text,parent){
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 parent?.append(node);
 return node;
}
function field(parent,label,tag){
 return el(tag,"",el("label",label,parent));
}
function action(label,parent,run,status){
 const button=el("button",label,parent);
 button.type="button";
 button.className="me-secondary";
 button.onclick=async()=>{
  if(button.disabled)return;
  button.disabled=true;
  try{await run(button)}catch(error){status.textContent=error.message||"Could not complete this action."}
  finally{button.disabled=false}
 };
 return button;
}
async function read(query){
 const {data,error}=await query;
 if(error)throw Error(error.message);
 return data;
}
function choices(parent,label,options,value){
 const select=field(parent,label,"select");
 for(const [key,name] of Object.entries(options))select.add(new Option(Array.isArray(name)?name[0]:name,key));
 if(value)select.value=value;
 return select;
}
function resourceCard(row,parent){
 const card=el("article","",parent);
 card.className="me-resource card";
 const icon=el("span",icons[row.media_type]||"✧",card);
 icon.className="me-resource-icon me-collection-cover";
 const image=el("img","",icon);image.src="./assets/"+(covers[row.cover]||covers.forest)[1];image.alt="";image.loading="lazy";
 const symbol=el("span",icons[row.media_type]||"✧",icon);symbol.className="me-cover-symbol";
 icon.firstChild?.nodeType===3&&icon.firstChild.remove();
 icon.setAttribute("aria-hidden","true");
 el("small",(row.featured?"Start here · ":"")+(categories[row.category]||categories.general)+" · "+row.media_type.toUpperCase(),card);
 el("h3",row.title,card);
 if(row.description)el("p",row.description,card);
 return card;
}
function openResource(sb,row,card,status){
 action("Open resource",card,async button=>{
  const {signedUrl}=await read(sb.storage.from(bucketName).createSignedUrl(row.object_path,300));
  if(!card.isConnected)return;
  if(row.media_type==="video"||row.media_type==="audio"){
   const player=el(row.media_type,"",card);player.controls=true;player.preload="metadata";player.src=signedUrl;
  }else{
   const link=el("a","Open "+(row.media_type==="pdf"?"PDF":"image"),card);
   link.href=signedUrl;link.target="_blank";link.rel="noopener noreferrer";
   link.focus();
  }
  button.remove();
 },status);
}

export function mountMEMediaStudio(sb,user,host){
 const section=el("section","");
 section.id="meMediaStudio";
 section.className="me-media-studio";
 const heading=el("header","",section);
 heading.className="me-media-heading";
 el("h2","M.E Media Library",heading);
 el("p","Upload videos, audio, images and PDFs for all members or share a resource with an assigned client.",heading);
 const grid=el("div","",section);
 grid.className="me-studio-library-grid";
 const form=el("form","",grid);
 form.className="me-upload-panel";
 el("h3","Upload a resource",form);
 const title=field(form,"Title","input");
 title.required=true;title.maxLength=150;
 const description=field(form,"Description","textarea");
 description.maxLength=2000;
 const category=choices(form,"Collection",categories,"general");
 const cover=choices(form,"Cover image",covers,"forest");
 const featured=field(form,"Pin in Start here","input");featured.type="checkbox";
 const audience=field(form,"Who can see it?","select");
 audience.add(new Option("All members","members"));
 audience.add(new Option("One assigned client","client"));
 const client=field(form,"Assigned client","select");
 const clientLabel=client.parentElement;
 clientLabel.hidden=true;
 audience.onchange=()=>{
  clientLabel.hidden=audience.value!=="client";
  client.required=!clientLabel.hidden;
  applyFilters();
 };
 const file=field(form,"Media file (up to 20 MB)","input");
 file.type="file";file.accept=Object.keys(types).join(",");file.required=true;
 const upload=el("button","Upload draft",form);
 window.addEventListener("me-share-with-client",event=>{
  if(!section.isConnected||!labels.has(event.detail))return;
  audience.value="client";audience.onchange();client.value=event.detail;title.focus();
 });
 const status=el("p","",form);status.setAttribute("role","status");
 const library=el("div","",grid);
 library.className="me-owned-library";
 const controls=el("div","",library);
 controls.className="me-library-filters";
 const view=field(controls,"Library","select");
 view.add(new Option("Shared with all members","members"));
 view.add(new Option("Private client library","client"));
 const search=field(controls,"Search your media","input");
 search.type="search";
 const rows=el("div","",library);
 rows.className="me-media-cards";
 const summary=el("p","Loading your library…",library);
 summary.setAttribute("role","status");
 let resources=[],labels=new Map(),busy=false,revision=0;

 function applyFilters(){
  const term=search.value.trim().toLowerCase();
  const filtered=[...resources].sort((a,b)=>Number(b.featured)-Number(a.featured)).filter(row=>row.audience===view.value&&(!term||row.title.toLowerCase().includes(term)||row.description?.toLowerCase().includes(term)));
  rows.replaceChildren();
  summary.textContent=filtered.length?filtered.length+" resource"+(filtered.length===1?"":"s"):view.value==="client"?"No matching private resources.":"No matching shared resources.";
  for(const row of filtered){
   const card=resourceCard(row,rows);
   el("p",(row.published?"Published":"Draft")+" · "+(row.audience==="client"?(labels.get(row.client_id)||"Assigned client"):"All members"),card);
   const buttons=el("div","",card);buttons.className="me-studio-actions";
   openResource(sb,row,buttons,status);
   action(row.published?"Unpublish":"Publish",buttons,button=>mutate(button,async()=>{
    const updated=await read(sb.from("evolve_me_media").update({published:!row.published}).eq("id",row.id).select("id"));
    if(!updated.length)throw Error("Unable to change publication status.");
    await load();
    window.dispatchEvent(new Event("me-media-changed"));
    status.textContent=row.published?"Resource unpublished.":"Resource published.";
   }),status);
   const edit=el("details","",card);
   el("summary","Edit title and description",edit);
   const editTitle=field(edit,"Title","input");editTitle.maxLength=150;editTitle.value=row.title;
   const editDesc=field(edit,"Description","textarea");editDesc.maxLength=2000;editDesc.value=row.description||"";
   const editCategory=choices(edit,"Collection",categories,row.category);
   const editCover=choices(edit,"Cover image",covers,row.cover);
   const editFeatured=field(edit,"Pin in Start here","input");editFeatured.type="checkbox";editFeatured.checked=row.featured;
   action("Save details",edit,button=>mutate(button,async()=>{
    if(!editTitle.value.trim())throw Error("Enter a title.");
    const updated=await read(sb.from("evolve_me_media").update({title:editTitle.value.trim(),description:editDesc.value.trim(),category:editCategory.value,cover:editCover.value,featured:editFeatured.checked}).eq("id",row.id).select("id"));
    if(!updated.length)throw Error("Unable to save changes.");
    await load();window.dispatchEvent(new Event("me-media-changed"));status.textContent="Details saved.";
   }),status);
   if(!row.published)action("Delete draft",buttons,button=>mutate(button,async()=>{
    if(!confirm("Permanently delete this unpublished resource?"))return;
    const deleted=await read(sb.from("evolve_me_media").delete().eq("id",row.id).select("id"));
    if(!deleted.length)throw Error("Could not delete the draft.");
    const cleanup=await sb.storage.from(bucketName).remove([row.object_path]);
    await load();
    window.dispatchEvent(new Event("me-media-changed"));status.textContent=cleanup.error?"Draft removed. File cleanup needs owner attention.":"Draft deleted.";
   }),status);
  }
 }

 async function mutate(button,operation){
  if(busy)return;
  busy=true;upload.disabled=true;
  try{await operation()}
  finally{busy=false;upload.disabled=false;button.disabled=false}
 }

 async function load(){
  const token=++revision;
  const [media,assignments]=await Promise.all([
   read(sb.from("evolve_me_media").select("id,published,audience,client_id,"+mediaFields).eq("coach_id",user.id).order("created_at",{ascending:false}).limit(100)),
   read(sb.from("evolve_me_assignments").select("client_id,client_label").eq("coach_id",user.id).eq("active",true).order("client_label"))
  ]);
  if(token!==revision)return;
  resources=media;
  labels=new Map(assignments.map(item=>[item.client_id,item.client_label]));
  const previous=client.value;
  client.replaceChildren(new Option("Choose an assigned client",""));
  for(const [id,label] of labels)client.add(new Option(label,id));
  if(labels.has(previous))client.value=previous;
  applyFilters();
 }

 form.onsubmit=async event=>{
  event.preventDefault();
  if(busy)return;
  const uploadFile=file.files[0];
  const target=audience.value;
  if(!uploadFile||!types[uploadFile.type]||uploadFile.size>20971520||!title.value.trim()){
   status.textContent="Enter a title and choose a supported file up to 20 MB.";return;
  }
  if(target==="client"&&!labels.has(client.value)){status.textContent="Choose an assigned client before uploading.";return}
  await mutate(upload,async()=>{
   status.textContent="Uploading draft…";
   try{
    const path=user.id+"/"+crypto.randomUUID();
    const record={title:title.value.trim(),description:description.value.trim(),
     object_path:path,media_type:types[uploadFile.type],category:category.value,cover:cover.value,featured:featured.checked,audience:target,client_id:target==="client"?client.value:null};
    await read(sb.storage.from(bucketName).upload(path,uploadFile,{contentType:uploadFile.type,upsert:false}));
    const result=await sb.from("evolve_me_media").insert(record);
    if(result.error){
     const cleanup=await sb.storage.from(bucketName).remove([path]);
     throw Error(cleanup.error?"Draft registration failed. File cleanup needs owner attention.":"Draft registration failed. The uploaded file was removed.");
    }
    form.reset();clientLabel.hidden=true;client.required=false;
    view.value=target;
    await load();window.dispatchEvent(new Event("me-media-changed"));status.textContent="Draft uploaded. Publish it when you’re ready.";
   }catch(error){status.textContent=error.message||"Could not upload the file."}
  });
 };
 view.onchange=applyFilters;search.oninput=applyFilters;
 host.append(section);
 void load().catch(()=>{summary.textContent="Media library could not load."});
}

export function mountMEMediaLibrary(sb,tile){
 tile.replaceChildren(el("summary","M.E TV & resources"));
 const libraries=["members","client"].map(audience=>{
  const area=el("section","",tile);
  area.className="me-client-library";
  el("h3",audience==="members"?"M.E Library":"Shared privately with you",area);
  const status=el("p","",area);status.setAttribute("role","status");
  const filter=choices(area,"Browse collections",{all:"All collections",...categories},"all");
  const featured=el("div","",area);featured.className="me-media-cards";
  const rows=el("div","",area);rows.className="me-media-cards";
  return {audience,status,rows,featured,filter};
 });
 let revision=0;
 async function load(){
  const token=++revision;
  if(!tile.open)return;
  await Promise.all(libraries.map(async({audience,status,rows,featured,filter})=>{
   rows.replaceChildren();featured.replaceChildren();status.textContent="Loading…";
   try{
    const media=await read(sb.from("evolve_me_media").select(mediaFields)
     .eq("published",true).eq("audience",audience).order("created_at",{ascending:false}).limit(100));
    if(token!==revision||!tile.open)return;
    function render(){
     rows.replaceChildren();featured.replaceChildren();
     const matches=media.filter(row=>filter.value==="all"||row.category===filter.value);
     status.textContent=matches.length?"":"No resources in this collection.";
     if(!media.length)status.textContent=audience==="members"?"No shared resources yet.":"No private resources have been shared with you yet.";
     for(const row of matches)openResource(sb,row,resourceCard(row,row.featured?featured:rows),status);
    }
    filter.onchange=render;render();
   }catch{if(token===revision)status.textContent="Unable to load this library."}
  }));
 }
 tile.addEventListener("toggle",load);
}
