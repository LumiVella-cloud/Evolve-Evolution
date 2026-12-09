function el(tag,text,parent){
 const item=document.createElement(tag);item.textContent=text;parent?.append(item);return item;
}
function field(form,label,tag="input"){
 return el(tag,"",el("label",label,form));
}
function button(label,host,fn,status){
 const item=el("button",label,host);item.type="button";item.className="outline";
 item.onclick=async()=>{
  item.disabled=true;
  try{await fn()}catch(error){status.textContent=error.message||"Action failed."}
  finally{item.disabled=false}
 };
 return item;
}
async function read(query){
 const {data,error}=await query;
 if(error)throw Error(error.message);
 return data;
}
async function invoke(sb,body){
 const {data,error}=await sb.functions.invoke("evolve-admin-removal",{body});
 if(error){
  const details=await error.context?.json?.().catch(()=>null);
  throw Error(details?.error||"The admin action could not be completed.");
 }
 return data;
}
export async function confirmRemoval(sb,kind,id,label){
 const account=kind==="profile";
 const wording=account?"Permanently delete this member’s sign-in and associated profile data?":"Permanently delete this resource from the library?";
 const confirmation=prompt(wording+" Enter the exact "+(account?"username or email":"title")+" to confirm.", "");
 if(confirmation===null)return false;
 if(account?confirmation.trim().toLowerCase()!==label.toLowerCase():confirmation.trim()!==label.trim()){
  throw Error("The confirmation did not match.");
 }
 await invoke(sb,{kind,id,confirmation});
 return true;
}
export function mountContentControls(sb,host){
 let root=document.getElementById("adminRecipeTools");
 if(root)return;
 root=el("section","",host);root.id="adminRecipeTools";root.className="card";
 el("h2","Recipes",root);
 el("p","Published recipes appear in the member Recipe Finder and weekly meal ideas.",root);
 const form=el("form","",root);
 const title=field(form,"Recipe title");title.required=true;title.maxLength=150;
 const meal=field(form,"Meal","select");
 for(const option of ["Breakfast","Lunch","Dinner","Snack"])meal.add(new Option(option,option));
 const preference=field(form,"Preference","select");
 for(const option of ["Mixed","Vegetarian","Plant-based"])preference.add(new Option(option,option));
 const ingredients=field(form,"Ingredients, one per line","textarea");ingredients.required=true;
 const instructions=field(form,"Method","textarea");instructions.required=true;instructions.maxLength=8000;
 const visibility=field(form,"Visibility","select");
 visibility.add(new Option("Publish to member Recipe Finder","published"));
 visibility.add(new Option("Save as draft","draft"));
 const save=el("button","Save recipe",form);
 const status=el("p","",root);status.setAttribute("role","status");
 let editing=null;
 button("Clear form",form,()=>{form.reset();editing=null;save.textContent="Save recipe";},status);
 const cards=el("div","",root);
 async function loadRecipes(){
  const rows=await read(sb.from("evolve_published_recipes").select("*").order("created_at",{ascending:false}).limit(200));
  cards.replaceChildren();
  if(!rows.length)el("p","No admin recipes added yet.",cards);
  for(const row of rows){
   const item=el("article","",cards);item.className="exercise-row";
   el("strong",row.title+" · "+row.meal_type+" · "+(row.published?"Published":"Draft"),item);
   button("Edit",item,()=>{
    editing=row.id;title.value=row.title;meal.value=row.meal_type;preference.value=row.preference;
    ingredients.value=row.ingredients.join("\n");instructions.value=row.instructions;
    visibility.value=row.published?"published":"draft";save.textContent="Save changes";title.focus();
   },status);
   button("Delete recipe",item,async()=>{
    if(!confirm("Permanently delete the recipe “"+row.title+"”?"))return;
    const deleted=await read(sb.from("evolve_published_recipes").delete().eq("id",row.id).select("id"));
    if(!deleted.length)throw Error("Could not delete this recipe.");
    if(editing===row.id){form.reset();editing=null;save.textContent="Save recipe"}
    await loadRecipes();status.textContent="Recipe deleted.";
   },status);
  }
 }
 form.onsubmit=async e=>{
  e.preventDefault();save.disabled=true;
  try{
   const list=ingredients.value.split(/\r?\n/).map(value=>value.trim()).filter(Boolean);
   if(!title.value.trim()||!instructions.value.trim()||!list.length||list.length>40)
    throw Error("Enter a title, method, and between 1 and 40 ingredients.");
   const recipe={title:title.value.trim(),meal_type:meal.value,preference:preference.value,
    ingredients:list,instructions:instructions.value.trim(),published:visibility.value==="published"};
   const saved=await read(editing?sb.from("evolve_published_recipes").update(recipe).eq("id",editing).select("id"):
     sb.from("evolve_published_recipes").insert(recipe).select("id"));
   if(!saved.length)throw Error("Could not save recipe.");
   form.reset();editing=null;save.textContent="Save recipe";await loadRecipes();
   status.textContent=recipe.published?"Recipe published.":"Recipe draft saved.";
  }catch(error){status.textContent=error.message}
  finally{save.disabled=false}
 };
 void loadRecipes().catch(error=>{status.textContent=error.message});

 const media=el("section","",host);media.className="card";
 el("h2","M.E media removal",media);
 const meStatus=el("p","",media);meStatus.setAttribute("role","status");
 const meRows=el("div","",media);
 async function loadMedia(){
  const {items}=await invoke(sb,{kind:"list-me"});
  meRows.replaceChildren();
  if(!items.length)el("p","No M.E media to display.",meRows);
  for(const resource of items){
   const row=el("div","",meRows);row.className="exercise-row";
   el("span",resource.title+" · "+resource.media_type+" · "+(resource.audience==="client"?"Private":"Shared")+" · "+(resource.published?"Published":"Draft"),row);
   button("Delete resource",row,async()=>{
    if(await confirmRemoval(sb,"me-resource",resource.id,resource.title)){
     await loadMedia();meStatus.textContent="Resource deleted.";
    }
   },meStatus);
  }
 }
 button("Load M.E media",media,loadMedia,meStatus);
}
