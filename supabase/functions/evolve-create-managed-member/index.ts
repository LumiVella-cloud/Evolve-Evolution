import {createClient} from "npm:@supabase/supabase-js@2";

const origin="https://evolve-evolution.co.za";
const cors={"Access-Control-Allow-Origin":origin,
  "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"};

function reply(status:number,body:Record<string,unknown>) {
  return new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
}

Deno.serve(async request=>{
  if(request.method==="OPTIONS") return new Response(null,{headers:cors});
  if(request.method!=="POST") return reply(405,{error:"Method unavailable."});
  const token=request.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if(!token) return reply(401,{error:"Sign in as an administrator."});
  const url=Deno.env.get("SUPABASE_URL")!;
  const caller=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{
    global:{headers:{Authorization:"Bearer "+token}},
    auth:{persistSession:false,autoRefreshToken:false}
  });
  const {data:{user},error:authError}=await caller.auth.getUser(token);
  if(authError||!user) return reply(401,{error:"Sign in as an administrator."});
  const {data:isAdmin,error:roleError}=await caller.rpc("evolve_is_admin");
  if(roleError||isAdmin!==true) return reply(403,{error:"Administrator access required."});

  let input;
  try{input=await request.json()}catch{return reply(400,{error:"Invalid request."})}
  const name=typeof input?.name==="string"?input.name.trim():"";
  const username=typeof input?.username==="string"?input.username.trim().toLowerCase():"";
  const password=typeof input?.password==="string"?input.password:"";
  const profileType=input?.profileType;
  if(!name||name.length>100||!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username)||
    password.length<12||password.length>72||!["member","me","me_admin","me_staff"].includes(profileType)){
    return reply(400,{error:"Enter a display name, valid username, profile type and a password of 12 to 72 characters."});
  }
  const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{
    auth:{persistSession:false,autoRefreshToken:false}
  });
  const {error}=await admin.auth.admin.createUser({
    email:username+"@member-login.invalid",password,email_confirm:true,
    user_metadata:{full_name:name},
    app_metadata:{managed_member:true,member_profile_type:profileType,member_username:username}
  });
  if(error){
    if(["email_exists","user_already_exists"].includes(error.code||"")) return reply(409,{error:"That username is already taken."});
    return reply(400,{error:"Could not create profile. Check the password and try again."});
  }
  return reply(201,{username,profileType});
});
