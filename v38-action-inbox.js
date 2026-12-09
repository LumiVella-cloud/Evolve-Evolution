function linkRow(root,text,href){
 const row=document.createElement("li");
 const link=document.createElement("a");
 link.textContent=text;
 link.href=href;
 row.append(link);
 root.append(row);
}
function fetchData(query){
 return Promise.resolve(query).then(result=>{
  if(result.error)throw result.error;
  return result.data;
 });
}

export function mountMemberActions(sb,userId){
 const root=document.getElementById("memberActionRows");
 const status=document.getElementById("memberActionStatus");
 if(!root||!status)return;
 let revision=0;
 async function refresh(){
  const version=++revision;
  const now=new Date().toISOString();
  const sources=await Promise.allSettled([
   fetchData(sb.rpc("evolve_online_group_catalog")),
   fetchData(sb.from("evolve_private_sessions").select("service,payment_status,payment_url")
    .eq("user_id",userId).eq("status","requested").gte("requested_at",now)),
   Promise.all([fetchData(sb.rpc("evolve_me_course_catalog")),
    fetchData(sb.from("evolve_me_courses").select("id"))])
  ]);
  if(version!==revision)return;
  root.replaceChildren();
  for(const group of sources[0].value||[]){
   if(group.my_status==="awaiting_payment")
    linkRow(root,group.title+" · Open payment details or check your booking status","#onlineGroupSessions");
   if(group.my_status==="payment_expired")
    linkRow(root,group.title+" · Payment hold expired. Review your booking","#onlineGroupSessions");
  }
  for(const session of sources[1].value||[]){
   let next="Wait for payment instructions";
   if(session.payment_status==="paid")next="Wait for your provider to confirm";
   else if(session.payment_url)next="Open payment details or check payment status";
   linkRow(root,session.service+" · "+next,"#privateSessions");
  }
  const [courses,unlocked]=sources[2].value||[[],[]];
  const open=new Set(unlocked.map(row=>row.id));
  for(const course of courses){
   if(open.has(course.id)||!course.booking_status)continue;
   linkRow(root,course.title+(course.booking_status==="Payment recorded"?
    " · Enter the access code from M.E when you receive it":" · Check M.E’s payment instructions"),"./me-courses.html");
  }
  status.textContent=sources.some(source=>source.status==="rejected")?"Some booking updates are temporarily unavailable.":
   root.children.length?"":"You’re up to date.";
 }
 for(const event of ["focus","hashchange","member-bookings-changed"])
  window.addEventListener(event,()=>{if(!location.hash||location.hash==="#overview")void refresh()});
 void refresh();
}

export async function loadAdminActions(sb){
 const root=document.getElementById("adminActionRows");
 const status=document.getElementById("adminActionStatus");
 const now=new Date().toISOString();
 const results=await Promise.allSettled([
  sb.from("evolve_online_group_bookings").select("id",{count:"exact",head:true})
   .eq("status","awaiting_payment").gte("requested_at",new Date(Date.now()-30*60000).toISOString()),
  sb.from("evolve_private_sessions").select("id",{count:"exact",head:true})
   .eq("status","requested").gte("requested_at",now).is("payment_url",null),
  sb.from("evolve_private_sessions").select("id",{count:"exact",head:true})
   .eq("status","requested").gte("requested_at",now).not("payment_url","is",null).neq("payment_status","paid")
 ]);
 const buckets=[
  ["Group class payments to review","#onlineGroupBookingsAdmin"],
  ["Private requests waiting for a payment link","#privateAdmin"],
  ["Private payments to review","#privateAdmin"]
 ];
 root.replaceChildren();
 let errors=0;
 for(const [index,result] of results.entries()){
  if(result.status==="rejected"||result.value.error){errors++;continue}
  if(result.value.count)linkRow(root,buckets[index][0]+" · "+result.value.count,buckets[index][1]);
 }
 linkRow(root,"M.E course payments and access codes","./me-courses.html#bookingDashboard");
 status.textContent=errors?"Some counts could not be loaded.":root.children.length===1?"No group or private booking actions right now.":"";
}
