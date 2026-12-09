import {createClient} from "https://esm.sh/@supabase/supabase-js@2";

const sb=createClient("https://hcatisdfrdnbnsjfgycm.supabase.co","sb_publishable_sURs5KvRZzJwEPKmtgmp4Q_mhUO1DnP");
const bucket=sb.storage.from("evolve-me-courses");
const el=id=>document.getElementById(id);
const status=el("courseStatus");

function node(tag,text,parent){
  const element=document.createElement(tag);
  element.textContent=text;
  parent?.append(element);
  return element;
}
async function result(query){
  const {data,error}=await query;
  if(error) throw Error(error.message);
  return data;
}
function submit(form,action){
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const button=form.querySelector("button");
    button.disabled=true;
    status.textContent="Working…";
    try{await action(form.elements)}
    catch(error){status.textContent=error.message||"The request failed."}
    finally{button.disabled=false}
  });
}
function field(form,title,name,type){
  const input=node("input","",node("label",title,form));
  input.name=name;
  input.type=type;
  input.required=true;
  return input;
}
async function files(course,container){
  const list=node("ul","",container);
  try{
    const entries=[];
    for(let offset=0;;offset+=100){
      const page=await result(bucket.list(course.id,{limit:100,offset,sortBy:{column:"name",order:"asc"}}));
      entries.push(...page);
      if(page.length<100)break;
    }
    if(!entries.length) node("li","No files uploaded yet.",list);
    for(const file of entries){
      if(!file.id)continue;
      const button=node("button","Download "+file.name,node("li","",list));
      button.type="button";
      button.onclick=async()=>{
        button.disabled=true;
        try{
          const data=await result(bucket.download(course.id+"/"+file.name));
          const objectUrl=URL.createObjectURL(data);
          const link=node("a","",null);
          link.href=objectUrl;
          link.download=file.name;
          link.click();
          setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
        }catch{status.textContent="This file could not be downloaded."}
        finally{button.disabled=false}
      };
    }
  }catch{node("li","Files are temporarily unavailable.",list)}
}
async function render(isAdmin){
  const rows=el(isAdmin?"courseAdminRows":"courseMemberRows");
  const courses=await result(sb.from("evolve_me_courses").select("id,title,description,listed,price_note").order("title"));
  rows.replaceChildren();
  if(!courses.length) node("p",isAdmin?"No courses created yet.":"Enter the code provided for your account to unlock a course.",rows);
  for(const course of courses){
    const card=node("article","",rows);
    node("h3",course.title,card);
    if(course.description)node("p",course.description,card);
    const fileList=node("div","",card);
    void files(course,fileList);
    if(!isAdmin) continue;
    const upload=node("form","",card);
    const uploadInput=field(upload,"Course file (up to 50 MB)","file","file");
    node("button","Upload file",upload);
    submit(upload,async()=>{
      const file=uploadInput.files[0];
      if(!file||file.size>50*1024*1024)throw Error("Choose a file up to 50 MB.");
      const name=file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,120);
      if(!name||name==="."||name==="..")throw Error("Enter a valid filename.");
      await result(bucket.upload(course.id+"/"+name,file,{upsert:false}));
      upload.reset();
      fileList.replaceChildren();
      await files(course,fileList);
      status.textContent="Course file uploaded.";
    });
    const listing=node("form","",card);
    const note=field(listing,"Price or payment instructions","priceNote","text");
    note.required=false;
    note.maxLength=180;
    note.value=course.price_note;
    const visibility=node("select","",node("label","Catalogue visibility",listing));
    node("option","Draft",visibility).value="draft";
    node("option","Listed for booking",visibility).value="listed";
    visibility.value=course.listed?"listed":"draft";
    node("button","Save listing",listing);
    submit(listing,async()=>{
      await result(sb.from("evolve_me_courses").update({
        listed:visibility.value==="listed",price_note:note.value.trim()}).eq("id",course.id));
      status.textContent="Listing updated.";
    });
    const bookings=node("div","",card);
    node("h4","Booking requests",bookings);
    const roster=await result(sb.rpc("evolve_me_course_roster",{p_course:course.id}));
    if(!roster.length)node("p","No requests yet.",bookings);
    for(const member of roster){
      const form=node("form","",bookings);
      node("p",member.display_name+" ("+member.login+") · "+(member.paid?"Paid":"Awaiting payment"),form);
      node("button",member.paid?"Generate access code":"Mark payment received",form);
      const output=node("output","",form);
      submit(form,async()=>{
        if(!member.paid){
          await result(sb.rpc("evolve_me_record_course_payment",{p_course:course.id,p_member:member.member_id}));
          await render(true);
          status.textContent="Payment recorded. You can now generate the access code.";
          return;
        }
        const code=await result(sb.rpc("evolve_me_assign_course",{p_course:course.id,p_login:member.login}));
        output.textContent="Code for "+member.display_name+": "+code;
        status.textContent="Share the code privately with the member. Generating a new code replaces the previous code.";
      });
    }
  }
}

async function catalogue(){
  const root=el("courseCatalogue");
  const courses=await result(sb.rpc("evolve_me_course_catalog"));
  root.replaceChildren();
  if(!courses.length)node("p","No courses are available to book yet.",root);
  for(const course of courses){
    const card=node("article","",root);
    node("h3",course.title,card);
    if(course.description)node("p",course.description,card);
    if(course.price_note)node("p",course.price_note,card);
    if(course.booking_status){
      node("p",course.booking_status==="Payment recorded"?"Payment recorded. Enter the access code from M.E when you receive it.":"Booking requested. Follow the payment instructions from M.E.",card);
      continue;
    }
    const form=node("form","",card);
    node("button","Request booking",form);
    submit(form,async()=>{
      await result(sb.rpc("evolve_me_book_course",{p_course:course.id}));
      await catalogue();
      status.textContent="Booking requested. M.E handles course payments directly.";
    });
  }
}
async function start(){
  const {data:{user}}=await sb.auth.getUser();
  if(!user?.email_confirmed_at){status.textContent="Sign in to view M.E Courses.";return}
  const isAdmin=await result(sb.rpc("evolve_me_course_admin"));
  el(isAdmin?"courseAdmin":"courseMember").hidden=false;
  if(isAdmin){
    submit(el("createCourse"),async fields=>{
      await result(sb.from("evolve_me_courses").insert({title:fields.title.value.trim(),
        description:fields.description.value.trim(),price_note:fields.priceNote.value.trim(),created_by:user.id}));
      el("createCourse").reset();
      await render(true);
      status.textContent="Course created.";
    });
  }else{
    await catalogue();
    submit(el("unlockCourse"),async fields=>{
      await result(sb.rpc("evolve_me_unlock_course",{p_code:fields.code.value}));
      el("unlockCourse").reset();
      await render(false);
      status.textContent="Course unlocked.";
    });
  }
  await render(isAdmin);
  status.textContent="";
}
start().catch(()=>{status.textContent="M.E Courses are temporarily unavailable."});
