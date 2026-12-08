const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text||""});
function field(parent,label,input){
 const wrap=node("label",label);wrap.append(input);parent.append(wrap);return input;
}
function action(parent,label,fn,status){
 const button=node("button",label);button.type="button";parent.append(button);
 button.onclick=async()=>{if(button.disabled)return;button.disabled=true;
  try{await fn()}catch{status.textContent="Unable to complete this action. Refresh and try again."}
  finally{button.disabled=false}
 };return button;
}
function panel(root,title){
 const box=node("details");box.className="evolve-disclosure";box.append(node("summary",title));
 const content=node("div"),status=node("p");content.className="portal-tool-body";
 status.setAttribute("role","status");box.append(content,status);root.append(box);
 return {box,content,status};
}
function data(result){if(result.error)throw result.error;return result.data}
function localDay(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}

function gallery(root,sb,{bucket,folder,title,upload,photos}){
 const {box,content,status}=panel(root,title),store=sb.storage.from(bucket),list=node("div");
 list.className="portal-gallery";let revision=0,offset=0;
 async function load(){
  const token=++revision;list.replaceChildren();status.textContent="Loading…";
  const files=data(await store.list(folder,{limit:25,offset,sortBy:{column:"created_at",order:"desc"}}));
  if(token!==revision||!box.isConnected||!box.open)return;
  status.textContent=files.length?"":"No files on this page.";
  previous.disabled=offset===0;next.disabled=files.length<25;
  for(const file of files){
   const row=node("article");const date=new Date(file.created_at).toLocaleDateString(undefined,{dateStyle:"medium"});
   const caption=file.name.replace(/^[a-f\d-]{36}_/i,"").replace(/\.[^.]+$/,"").replaceAll("_"," ");
   row.append(node("strong",caption+" · "+date));
   const path=folder+"/"+file.name;
   action(row,"View",async()=>{
    const {signedUrl}=data(await store.createSignedUrl(path,90));
    if(token!==revision||!box.isConnected||!box.open)return;
    let media=row.querySelector("img,video");
    if(!media){media=node(file.metadata?.mimetype?.startsWith("video/")?"video":"img");media.controls=true;media.alt=caption;row.append(media)}
    media.src=signedUrl;
   },status);
   if(upload)action(row,"Remove",async()=>{if(!confirm("Remove this file?"))return;data(await store.remove([path]));await load()},status);
   list.append(row);
  }
 }
 if(upload){
  const input=field(content,photos?"Choose a progress photo":"Choose a demonstration",node("input"));input.type="file";
  input.accept=photos?"image/jpeg,image/png,image/webp":"image/jpeg,image/png,image/webp,video/mp4,video/webm";
  const label=field(content,"Caption",node("input"));label.maxLength=65;
  action(content,"Upload",async()=>{
   const file=input.files[0];if(!file||!input.accept.split(",").includes(file.type)||file.size>(photos?8:50)*1024*1024){
    status.textContent=photos?"Choose a JPG, PNG or WebP up to 8 MB.":"Choose an image or MP4/WebM up to 50 MB.";return
   }
   const name=(label.value.trim()||(photos?"Progress photo":"Training demonstration")).replace(/[^A-Za-z0-9 -]/g,"").trim().replace(/ +/g,"_")||"File";
   const ext={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","video/mp4":"mp4","video/webm":"webm"}[file.type];
   status.textContent="Uploading…";data(await store.upload(folder+"/"+crypto.randomUUID()+"_"+name+"."+ext,file,{contentType:file.type}));
   input.value="";label.value="";offset=0;await load();
  },status);
 }
 content.append(list);
 const previous=action(content,"Previous files",async()=>{offset=Math.max(0,offset-25);await load()},status);
 const next=action(content,"More files",async()=>{offset+=25;await load()},status);
 previous.disabled=next.disabled=true;
 box.ontoggle=()=>{if(box.open)load().catch(()=>status.textContent="Files unavailable.");else{revision++;list.replaceChildren()}};
}

function conversation(root,sb,trainer,client,user){
 const {box,content,status}=panel(root,"Trainer conversation"),list=node("div"),text=field(content,"Message",node("textarea"));text.maxLength=3000;
 async function load(){
  const rows=data(await sb.from("evolve_trainer_messages").select("body,sender_id,created_at")
   .eq("trainer_id",trainer).eq("client_id",client).order("created_at",{ascending:false}).limit(50));
  if(!box.open||!box.isConnected)return;list.replaceChildren();
  for(const row of rows.reverse()){
   const item=node("article");item.append(node("small",(row.sender_id===user?"You":row.sender_id===trainer?"Trainer":"Client")+" · "+new Date(row.created_at).toLocaleString()),node("p",row.body));list.append(item);
  }
  status.textContent=rows.length?"Showing the latest 50 messages or fewer.":"No messages yet.";
 }
 action(content,"Send message",async()=>{
  const body=text.value.trim();if(!body){status.textContent="Write a message first.";return}
  data(await sb.from("evolve_trainer_messages").insert({trainer_id:trainer,client_id:client,body}));text.value="";await load()
 },status);
 action(content,"Refresh messages",load,status);content.append(list);
 box.ontoggle=()=>{if(box.open)load().catch(()=>status.textContent="Conversation unavailable.")};
}
export async function mountMemberTools(sb,user){
 const progress=document.getElementById("progress");
 gallery(progress,sb,{bucket:"evolve-private-progress",folder:user.id,title:"My private progress photos",upload:true,photos:true});
 const section=document.getElementById("assignedTraining"),host=node("div");section.append(host);
 const assignments=await sb.from("evolve_trainer_assignments").select("trainer_id").eq("client_id",user.id).eq("active",true);
 if(assignments.error){host.textContent="Trainer conversations and demonstrations are unavailable.";return}
 if(!assignments.data.length){host.textContent="Your trainer conversation and demonstrations appear here when a trainer is assigned.";return}
 const select=field(host,"Assigned trainer",node("select"));for(const [i,row] of assignments.data.entries())select.add(new Option("Trainer "+(i+1),row.trainer_id));
 const tools=node("div");host.append(tools);function show(){tools.replaceChildren();conversation(tools,sb,select.value,user.id,user.id);
 gallery(tools,sb,{bucket:"evolve-trainer-library",folder:select.value+"/"+user.id,title:"Exercise demonstrations",upload:false})}
 select.onchange=show;show();
}
export function mountTrainerTools(host,sb,user,client){
 host.replaceChildren();if(!client)return;
 conversation(host,sb,user.id,client,user.id);
 gallery(host,sb,{bucket:"evolve-trainer-library",folder:user.id+"/"+client,title:"Client exercise photos & videos",upload:true});
 const {box,content,status}=panel(host,"Client planner and tasks");
 const day=field(content,"Training date",node("input"));day.type="date";day.value=localDay();
 const task=field(content,"Task",node("input"));task.maxLength=180;const list=node("div");let revision=0;
 async function load(){
  const token=++revision;list.replaceChildren();if(!day.value)return;
  const rows=data(await sb.from("evolve_trainer_tasks").select("id,title,completed").eq("trainer_id",user.id).eq("client_id",client).eq("day",day.value).order("title"));
  if(token!==revision)return;
  status.textContent=rows.length?rows.filter(r=>r.completed).length+" of "+rows.length+" completed.":"No tasks planned for this date.";
  for(const row of rows){const line=node("p",row.title+" ");action(line,row.completed?"Reopen":"Mark complete",async()=>{
   data(await sb.from("evolve_trainer_tasks").update({completed:!row.completed}).eq("id",row.id).select("id").single());await load()
  },status);list.append(line)}
 }
 action(content,"Add task",async()=>{if(!day.value||!task.value.trim()){status.textContent="Choose a date and enter a task.";return}
  data(await sb.from("evolve_trainer_tasks").insert({client_id:client,day:day.value,title:task.value.trim()}));task.value="";await load()
 },status);content.append(list);
 day.onchange=()=>load().catch(()=>status.textContent="Planner unavailable.");box.ontoggle=()=>{if(box.open)day.onchange()};
 const report=panel(host,"Client activity report");
 report.box.ontoggle=async()=>{if(!report.box.open)return;
  try{const queries=[["Programmes","evolve_assigned_programmes"],["Tasks","evolve_trainer_tasks"],["Completed tasks","evolve_trainer_tasks"],["Messages","evolve_trainer_messages"]];
   const counts=await Promise.all(queries.map(async([label,table])=>{let q=sb.from(table).select("id",{count:"exact",head:true}).eq("trainer_id",user.id).eq("client_id",client);if(label==="Completed tasks")q=q.eq("completed",true);const result=await q;data(result);return node("p",label+" · "+result.count)}));
   report.content.replaceChildren(...counts);report.status.textContent="";
  }catch{report.status.textContent="Client report unavailable."}
 };
}
