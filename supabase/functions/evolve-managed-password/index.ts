import {createClient} from "npm:@supabase/supabase-js@2";

const cors={"Access-Control-Allow-Origin":"https://evolve-evolution.co.za",
 "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
 "Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};
function reply(status:number,body:Record<string,unknown>){
 return new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
}
function validPassword(password:unknown):password is string{
 return typeof password==="string"&&password.length>=12&&new TextEncoder().encode(password).length<=72;
}

Deno.serve(async request=>{
 if(request.method==="OPTIONS")return new Response(null,{headers:cors});
 if(request.method!=="POST")return reply(405,{error:"Method unavailable."});
 const token=request.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return reply(401,{error:"Sign in before continuing."});
 const url=Deno.env.get("SUPABASE_URL")!;
 const anon=Deno.env.get("SUPABASE_ANON_KEY")!;
 const auth={persistSession:false,autoRefreshToken:false};
 const caller=createClient(url,anon,{auth,global:{headers:{Authorization:"Bearer "+token}}});
 const {data:{user},error}=await caller.auth.getUser(token);
 if(error||!user)return reply(401,{error:"Sign in before continuing."});
 let input;
 try{input=await request.json()}catch{return reply(400,{error:"Invalid request."})}
 if(!validPassword(input?.password))return reply(400,{error:"Use at least 12 characters and at most 72 bytes for the password."});
 const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth});
 if(input?.action==="issue"){
  const username=typeof input.username==="string"?input.username.trim().toLowerCase():"";
  if(!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username))return reply(400,{error:"Enter a managed username."});
  const {data:allowed,error:accessError}=await caller.rpc("evolve_is_admin");
  if(accessError||allowed!==true)return reply(403,{error:"Main administrator access required."});
  const {data:id,error:lookupError}=await caller.rpc("evolve_managed_member_for_reset",{p_username:username});
  if(lookupError||!id)return reply(404,{error:"Managed account not found."});
  const updated=await admin.auth.admin.updateUserById(id,{
   password:input.password,app_metadata:{managed_password_reset:crypto.randomUUID()}
  });
  if(updated.error)return reply(400,{error:"Temporary password could not be issued."});
  return reply(200,{username});
 }
 if(input?.action==="complete"){
  const flag=user.app_metadata?.managed_password_reset;
  if(!flag||user.app_metadata?.managed_member!==true||!user.email)return reply(403,{error:"This account has no pending password change."});
  if(typeof input.currentPassword!=="string"||input.currentPassword===input.password)
   return reply(400,{error:"Enter the temporary password and choose a different new password."});
  const verify=createClient(url,anon,{auth});
  const proof=await verify.auth.signInWithPassword({email:user.email,password:input.currentPassword});
  if(proof.error||proof.data.user?.id!==user.id||proof.data.user.app_metadata?.managed_password_reset!==flag)
   return reply(400,{error:"The temporary password could not be verified."});
  await verify.auth.signOut({scope:"local"});
  const updated=await admin.auth.admin.updateUserById(user.id,{password:input.password,app_metadata:{managed_password_reset:null}});
  if(updated.error)return reply(400,{error:"Could not save the new password."});
  return reply(200,{changed:true});
 }
 return reply(400,{error:"Unknown action."});
});
