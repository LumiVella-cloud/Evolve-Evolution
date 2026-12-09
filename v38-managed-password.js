import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
const sb=createClient("https://hcatisdfrdnbnsjfgycm.supabase.co","sb_publishable_sURs5KvRZzJwEPKmtgmp4Q_mhUO1DnP");
const form=document.getElementById("changeManagedPassword");
const status=document.getElementById("passwordStatus");
const {data:{user}}=await sb.auth.getUser();
if(user?.app_metadata?.managed_password_reset){
 form.hidden=false;
 status.textContent="";
}else status.textContent=user?"Your account has no temporary password to change.":"Sign in with your temporary password first.";
form.onsubmit=async event=>{
 event.preventDefault();
 const button=form.querySelector("button");
 const {temporaryPassword,newPassword,confirmPassword}=form.elements;
 if(newPassword.value!==confirmPassword.value){status.textContent="The new passwords do not match.";return}
 button.disabled=true;
 status.textContent="Saving your new password…";
 try{
  const {error}=await sb.functions.invoke("evolve-managed-password",{body:{
   action:"complete",currentPassword:temporaryPassword.value,password:newPassword.value
  }});
  if(error){const details=await error.context?.json?.().catch(()=>null);throw Error(details?.error||"Password change unavailable.")}
  form.reset();
  form.hidden=true;
  await sb.auth.signOut({scope:"local"}).catch(()=>{});
  status.textContent="Password saved. Return to sign in with your new password.";
 }catch(error){status.textContent=error.message||"Could not save your password."}
 finally{button.disabled=false}
};