import {createClient} from "https://esm.sh/@supabase/supabase-js@2";

const sb=createClient("https://hcatisdfrdnbnsjfgycm.supabase.co","sb_publishable_sURs5KvRZzJwEPKmtgmp4Q_mhUO1DnP");
const bucket=sb.storage.from("evolve-me-courses");
const el=id=>document.getElementById(id);
const status=el("courseStatus");
const selectedLesson=new URLSearchParams(location.search).get("lesson");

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
async function files(path,container){
  const list=node("ul","",container);
  try{
    const entries=[];
    for(let offset=0;;offset+=100){
      const page=await result(bucket.list(path,{limit:100,offset,sortBy:{column:"name",order:"asc"}}));
      entries.push(...page);
      if(page.length<100)break;
    }
    if(!entries.length) node("li","No files uploaded yet.",list);
    for(const file of entries){
      if(!file.id)continue;
      const button=node("button","Download "+file.name,node("li","",list));
      button.type="button";
      if(/\.(mp4|webm)$/i.test(file.name)){
        const play=node("button","Play video",button.parentElement);
        play.type="button";
        play.onclick=async()=>{
          play.disabled=true;
          try{
            const {signedUrl}=await result(bucket.createSignedUrl(path+"/"+file.name,3600));
            const video=node("video","",play.parentElement);
            video.src=signedUrl;
            video.controls=true;
            video.playsInline=true;
            video.style.maxWidth="100%";
            video.preload="metadata";
            play.remove();
          }catch{status.textContent="This video could not be opened.";play.disabled=false}
        };
      }
      button.onclick=async()=>{
        button.disabled=true;
        try{
          const data=await result(bucket.download(path+"/"+file.name));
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
function uploadFiles(path,container,fileList){
  const upload=node("form","",container);
  const uploadInput=field(upload,"Course file (up to 50 MB)","file","file");
  node("button","Upload file",upload);
  submit(upload,async()=>{
    const file=uploadInput.files[0];
    if(!file||file.size>50*1024*1024)throw Error("Choose a file up to 50 MB.");
    const name=file.name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,120);
    if(!name||name==="."||name==="..")throw Error("Enter a valid filename.");
    await result(bucket.upload(path+"/"+name,file,{upsert:false}));
    upload.reset();
    fileList.replaceChildren();
    await files(path,fileList);
    status.textContent="File uploaded.";
  });

}

async function lessons(course,card,isAdmin){
  const section=node("section","",card);
  node("h4","Lessons",section);
  const list=await result(sb.from("evolve_me_course_lessons").select("id,position,title,instructions")
    .eq("course_id",course.id).order("position"));
  const progress=!isAdmin&&list.length
    ?await result(sb.from("evolve_me_lesson_progress").select("lesson_id").in("lesson_id",list.map(lesson=>lesson.id))):[];
  const completed=new Set(progress.map(item=>item.lesson_id));
  if(!list.length)node("p","No lessons have been added yet.",section);
  if(!isAdmin&&list.length){
    node("p",completed.size+" of "+list.length+" lessons completed",section);
    node("p","Finish every lesson to earn an M.E course collectible in your Sanctuary.",section);
  }
  for(const lesson of list){
    const details=node("details","",section);
    details.id="lesson-"+lesson.id;
    node("summary",lesson.position+". "+lesson.title+(completed.has(lesson.id)?" · Completed":""),details);
    if(lesson.instructions)node("p",lesson.instructions,details);
    const path=course.id+"/"+lesson.id;
    const resources=node("div","",details);
    let loaded=false;
    function loadResources(){
      if(loaded)return;
      loaded=true;
      void files(path,resources);
    }
    details.addEventListener("toggle",()=>{if(details.open)loadResources()});
    if(isAdmin)uploadFiles(path,details,resources);
    else if(!completed.has(lesson.id)){
      const form=node("form","",details);
      node("button","Mark lesson complete",form);
      submit(form,async()=>{
        await result(sb.rpc("evolve_me_complete_lesson",{p_lesson:lesson.id}));
        completed.add(lesson.id);
        const next=list.find(item=>!completed.has(item.id));
        const url=new URL(location.href);
        if(next)url.searchParams.set("lesson",next.id);
        else url.searchParams.delete("lesson");
        history.replaceState(null,"",url);
        await render(false,next?.id);
        status.textContent=next?"Lesson complete. Your progress is saved.":"Course complete. Your Sanctuary collectible is ready.";
      });
    }
  }
  if(!isAdmin) return;
  const form=node("form","",section);
  const order=field(form,"Lesson order","position","number");
  order.min=1;
  order.max=9999;
  order.value=String((list.at(-1)?.position||0)+1);
  const title=field(form,"Lesson title","title","text");
  title.maxLength=150;
  const instructions=node("textarea","",node("label","Lesson instructions or activity",form));
  instructions.name="instructions";
  instructions.maxLength=12000;
  node("button","Add lesson",form);
  submit(form,async()=>{
    const lesson=await result(sb.from("evolve_me_course_lessons").insert({
      course_id:course.id,position:Number(order.value),title:title.value.trim(),
      instructions:instructions.value.trim()
    }).select("id").single());
    await render(true,lesson.id);
    status.textContent="Lesson added. You can now upload its resources.";
  });
}

async function render(isAdmin,openLesson=selectedLesson){
  const rows=el(isAdmin?"courseAdminRows":"courseMemberRows");
  const courses=await result(sb.from("evolve_me_courses").select("id,title,description,listed,price_note").order("title"));
  rows.replaceChildren();
  if(!courses.length) node("p",isAdmin?"No courses created yet.":"Enter the code provided for your account to unlock a course.",rows);
  for(const course of courses){
    const card=node("article","",rows);
    node("h3",course.title,card);
    if(course.description)node("p",course.description,card);
    const fileList=node("div","",card);
    void files(course.id,fileList);
    await lessons(course,card,isAdmin);
    if(!isAdmin) continue;
    uploadFiles(course.id,card,fileList);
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

  }
  if(openLesson){
    const target=el("lesson-"+openLesson);
    if(target){target.open=true;target.scrollIntoView({block:"start"});}
  }
}

async function bookingDashboard(){
  const root=el("bookingDashboard");
  const bookings=await result(sb.rpc("evolve_me_bookings_dashboard"));
  root.replaceChildren();
  const filter=node("select","",node("label","Booking status",root));
  const stages=["Awaiting payment","Ready for code","Code generated","Unlocked"];
  node("option","All bookings",filter).value="";
  for(const stage of stages)node("option",stage+" ("+bookings.filter(row=>row.stage===stage).length+")",filter).value=stage;
  const rows=node("div","",root);
  function draw(){
    rows.replaceChildren();
    const matches=bookings.filter(row=>!filter.value||row.stage===filter.value);
    if(!matches.length)node("p","No matching requests.",rows);
    for(const booking of matches){
      const form=node("form","",rows);
      node("strong",booking.course_title+" · "+booking.display_name,form);
      node("span",booking.login+" · "+booking.stage,form);
      if(booking.stage==="Unlocked")continue;
      const awaiting=booking.stage==="Awaiting payment";
      node("button",awaiting?"Mark payment received":booking.stage==="Ready for code"?"Generate access code":"Replace access code",form);
      const output=node("output","",form);
      submit(form,async()=>{
        if(awaiting){
          await result(sb.rpc("evolve_me_record_course_payment",{p_course:booking.course_id,p_member:booking.member_id}));
          booking.stage="Ready for code";
          filter.value="";
          draw();
          status.textContent="Payment recorded. The access code can now be generated.";
        }else{
          const code=await result(sb.rpc("evolve_me_assign_course",{p_course:booking.course_id,p_login:booking.login}));
          output.textContent=code;
          status.textContent="Share this code privately with "+booking.display_name+".";
        }
      });
    }
  }
  filter.onchange=draw;
  draw();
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
  if(user?.app_metadata?.managed_password_reset){location.replace("./managed-password.html");return}
  if(!user?.email_confirmed_at){status.textContent="Sign in to view M.E Courses.";return}
  const isAdmin=await result(sb.rpc("evolve_me_course_admin"));
  if(!isAdmin&&user.app_metadata?.member_profile_type==="me_staff"){
    const assurance=await result(sb.auth.mfa.getAuthenticatorAssuranceLevel());
    if(assurance.currentLevel!=="aal2"){status.textContent="Verify your authenticator in Account security to open Course Admin.";return}
    status.textContent="M.E staff access is unavailable. Contact the Evolve–Evolution administrator.";return;
  }
  el(isAdmin?"courseAdmin":"courseMember").hidden=false;
  if(isAdmin){
    await bookingDashboard();
    el("refreshCourseBookings").onclick=()=>bookingDashboard().catch(error=>{status.textContent=error.message});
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
