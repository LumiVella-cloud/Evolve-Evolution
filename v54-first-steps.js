function make(tag,text,parent){
 const node=document.createElement(tag);node.textContent=text;parent?.append(node);return node;
}
function jump(selector){
 const area=document.querySelector(selector);
 if(!area)return;
 const details=area.querySelector("details");
 if(details)details.open=true;
 const target=details?.querySelector("summary")||area;
 target.focus({preventScroll:true});
 target.scrollIntoView({block:"start"});
}
export function mountFirstSteps(sb,user){
 const root=document.getElementById("firstSteps");
 const feedback=document.getElementById("firstWeekFeedback");
 if(!root||!feedback)return;
 for(const [id,selector] of [["firstReset","#guidedResetTools"],["firstPlanner","#memberWeekTools"]]){
  const button=document.getElementById(id);
  if(button)button.onclick=()=>jump(selector);
 }
 void (async()=>{
  const {data,error}=await sb.rpc("evolve_onboarding_feedback_due");
  if(error||data!==true)return;
  const key="evolve-first-week-feedback-dismissed";
  if(!user||!feedback.isConnected)return;
  const localKey=key+":"+user.id;
  try{if(localStorage.getItem(localKey)==="yes")return}catch{}
  feedback.hidden=false;
  const form=feedback.querySelector("form");
  const answer=form.elements.answer;
  const submit=form.querySelector("button[type=submit]");
  const status=feedback.querySelector("[role=status]");
  feedback.querySelector("[data-skip-feedback]").onclick=()=>{
   try{localStorage.setItem(localKey,"yes")}catch{}
   feedback.hidden=true;
  };
  form.onsubmit=async event=>{
   event.preventDefault();
   const response=answer.value.trim();
   if(!response){status.textContent="Please enter an answer.";return}
   submit.disabled=true;
   try{
    const {error:saveError}=await sb.from("evolve_member_onboarding_feedback").insert({answer:response});
    if(saveError&&saveError.code!=="23505")throw saveError;
    form.reset();form.hidden=true;
    status.textContent="Thanks for helping us improve Evolve–Evolution.";
   }catch{status.textContent="Your feedback could not be saved. Try again."}
   finally{submit.disabled=false}
  };
 })().catch(()=>{});
}

export function mountFirstWeekFeedbackAdmin(sb,studio){
 if(document.getElementById("firstWeekFeedbackAdmin"))return;
 const panel=make("section","",studio);panel.id="firstWeekFeedbackAdmin";panel.className="card";
 make("h2","First-week feedback",panel);
 const button=make("button","Load feedback",panel);button.type="button";button.className="outline";
 const status=make("p","",panel);status.setAttribute("role","status");
 const rows=make("div","",panel);
 button.onclick=async()=>{
  button.disabled=true;status.textContent="Loading feedback…";
  try{
   const {data,error}=await sb.from("evolve_member_onboarding_feedback").select("answer,submitted_at").order("submitted_at",{ascending:false}).limit(100);
   if(error)throw error;
   rows.replaceChildren();
   status.textContent=data.length?"Latest "+data.length+" response"+(data.length===1?"":"s")+".":"No responses yet.";
   for(const answer of data){
    const row=make("article","",rows);row.className="exercise-row";
    make("strong",new Date(answer.submitted_at).toLocaleDateString("en-ZA",{timeZone:"Africa/Johannesburg"}),row);
    make("p",answer.answer,row);
   }
  }catch{status.textContent="Feedback could not be loaded."}
  finally{button.disabled=false}
 };
}
