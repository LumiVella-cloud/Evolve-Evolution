import {createClient} from "npm:@supabase/supabase-js@2";
const authOptions={persistSession:false,autoRefreshToken:false};
const cors={"Access-Control-Allow-Origin":"https://evolve-evolution.co.za",
 "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
 "Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
function reply(status:number,body:Record<string,unknown>){
 return new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
}
Deno.serve(async request=>{
 if(request.method==="OPTIONS")return new Response(null,{headers:cors});
 if(request.method!=="POST")return reply(405,{error:"Method unavailable."});
 const token=request.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return reply(401,{error:"Sign in as a main administrator."});
 const url=Deno.env.get("SUPABASE_URL")!;
 const caller=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{
  auth:authOptions,global:{headers:{Authorization:"Bearer "+token}}
 });
 const {data:{user},error:authError}=await caller.auth.getUser(token);
 if(authError||!user)return reply(401,{error:"Sign in as a main administrator."});
 const allowed=await caller.rpc("evolve_is_admin");
 if(allowed.error||allowed.data!==true)return reply(403,{error:"Verified main administrator access required."});
 let input;
 try{input=await request.json()}catch{return reply(400,{error:"Invalid request."})}
 const id=typeof input?.id==="string"?input.id:"";
 const confirmation=typeof input?.confirmation==="string"?input.confirmation.trim():"";
 const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:authOptions});
 if(input?.kind==="list-me"){
  const {data,error}=await admin.from("evolve_me_media").select("id,title,media_type,audience,published").order("created_at",{ascending:false}).limit(200);
  return error?reply(503,{error:"M.E media could not load."}):reply(200,{items:data});
 }
 if(!uuid.test(id)||!confirmation)return reply(400,{error:"Enter the exact confirmation text."});
 if(input?.kind==="profile"){
  if(id===user.id)return reply(409,{error:"You cannot delete the account you’re using."});
  const permission=await admin.from("evolve_admins").select("user_id").eq("user_id",id).maybeSingle();
  if(permission.error)return reply(503,{error:"Could not check whether this profile is protected."});
  if(permission.data)return reply(409,{error:"Main administrator profiles are protected from deletion here."});
  const target=await admin.auth.admin.getUserById(id);
  if(target.error||!target.data.user)return reply(404,{error:"Profile not found."});
  const account=target.data.user;
  const login=account.app_metadata?.member_username||account.email;
  if(!login||String(login).toLowerCase()!==confirmation.toLowerCase())return reply(400,{error:"The username or email does not match."});
  const removed=await admin.auth.admin.deleteUser(id);
  if(removed.error)return reply(409,{error:"The profile could not be deleted. It may still own files or be linked to classes, appointments or courses."});
  return reply(200,{deleted:true});
 }
 const libraries:Record<string,[string,string]>={"resource":["evolve_member_content","evolve-member-media"],
  "me-resource":["evolve_me_media","evolve-me-media"]};
 const library=libraries[input?.kind as string];
 if(!Array.isArray(library))return reply(400,{error:"Unknown removal type."});
 const [table,bucket]=library;
 const found=await admin.from(table).select("id,title,object_path").eq("id",id).maybeSingle();
 if(found.error)return reply(503,{error:"Could not look up the resource."});
 if(!found.data)return reply(404,{error:"Resource not found."});
 if(found.data.title.trim()!==confirmation)return reply(400,{error:"The title does not match."});
 const draft=await admin.from(table).update({published:false}).eq("id",id).eq("title",found.data.title).select("id");
 if(draft.error||!draft.data.length)return reply(409,{error:"The resource changed. Refresh and try again."});
 const path=found.data.object_path;
 if(path){
  const shared=await admin.from(table).select("id",{count:"exact",head:true}).eq("object_path",path).neq("id",id);
  if(shared.error)return reply(503,{error:"The resource was unpublished. Could not verify whether the file is shared."});
  if(!shared.count){
   const removal=await admin.storage.from(bucket).remove([path]);
   if(removal.error)return reply(409,{error:"The resource was unpublished. File removal failed, so the draft is still available for retry."});
  }
 }
 const removed=await admin.from(table).delete().eq("id",id);
 if(removed.error)return reply(409,{error:"The resource remains unpublished. Retry to remove its listing."});
 return reply(200,{deleted:true});
});
