const $=id=>document.getElementById(id);
const form=$("v30TargetForm"),status=$("v30TargetStatus"),results=$("v30TargetResults");
const outputs={ree:$("v30TargetRee"),maintenance:$("v30TargetMaintenance"),calories:$("v30TargetCalories")};
const macroGrid=$("v30TargetMacroGrid"),progressGrid=$("v30TargetProgressGrid"),progressDate=$("v30TargetProgressDate");
const activityFactors={sedentary:1.2,light:1.375,moderate:1.55,high:1.725};
const activityNames={sedentary:"mostly sitting",light:"light activity",moderate:"moderate activity",high:"high activity"};
const goalNames={maintain:"weight maintenance",fat_loss:"gradual fat loss",muscle_gain:"gradual muscle gain"};
let api=null,savedTargets=null,lastFoodLog=null,busy=false;
const number=(v)=>Number(v);
const kcalText=n=>Math.round(n).toLocaleString()+" kcal/day";
function compute(){
 const f=form.elements,age=number(f.age_years.value),weight=number(f.weight_kg.value),height=number(f.height_cm.value);
 if(!Number.isFinite(age)||age<19||age>78)throw Error("This estimate is for adults aged 19–78.");
 if(!Number.isFinite(weight)||weight<25||weight>300)throw Error("Enter a weight between 25 and 300 kg.");
 if(!Number.isFinite(height)||height<100||height>250)throw Error("Enter a height between 100 and 250 cm.");
 const measuredText=f.measured_ree.value.trim(),measured=measuredText===""?null:number(measuredText);
 if(measured!==null&&(!Number.isFinite(measured)||measured<500||measured>8000))throw Error("Enter a measured REE between 500 and 8,000 kcal/day.");
 const sex=f.sex_equation.value;
 if(measured===null&&!["female","male"].includes(sex))throw Error("Choose the REE equation to use, or enter your measured REE.");
 const activity=f.activity_level.value,factor=activityFactors[activity];
 if(!factor)throw Error("Choose an activity level.");
 const goal=f.goal_type.value;
 if(!["maintain","fat_loss","muscle_gain"].includes(goal))throw Error("Choose a goal.");
 const ree=measured??(10*weight+6.25*height-5*age+(sex==="male"?5:-161));
 if(!Number.isFinite(ree)||ree<500||ree>8000)throw Error("Your REE estimate is outside the supported range. Check your details or use a measured REE.");
 const maintenance=ree*factor,adjustment=goal==="fat_loss"?.9:goal==="muscle_gain"?1.05:1,target=maintenance*adjustment;
 if(!Number.isFinite(target)||target<500||target>10000)throw Error("These details produce an unsupported daily target. Check them with a registered dietitian.");
 const proteinBase=weight*(goal==="fat_loss"?1.6:1.4);
 const proteinCalories=Math.min(Math.max(proteinBase*4,target*.10),target*.30);
 const protein=proteinCalories/4,fat=target*.25/9,carbs=(target-proteinCalories-target*.25)/4;
 if(!Number.isFinite(carbs)||carbs<=0)throw Error("These details do not produce balanced macro targets. Please consult a registered dietitian.");
 return{age_years:age,weight_kg:weight,height_cm:height,sex_equation:sex||null,ree_kcal:Math.round(ree),ree_source:measured===null?"mifflin_st_jeor":"measured",activity_level:activity,goal_type:goal,kcal:Math.round(target),protein:Math.round(protein),carbs:Math.round(carbs),fat:Math.round(fat),maintenance:Math.round(maintenance),factor};
}
function render(target,source="saved"){
 savedTargets=target;results.hidden=false;
 outputs.ree.textContent=kcalText(target.ree_kcal)+(target.ree_source==="measured"?" · measured":" · estimated");
 outputs.maintenance.textContent=kcalText(target.maintenance??target.ree_kcal*activityFactors[target.activity_level]);
 outputs.calories.textContent=kcalText(target.kcal);
 macroGrid.replaceChildren();
 for(const [key,label,unit] of [["protein","Protein","g"],["carbs","Carbohydrates","g"],["fat","Fat","g"]]){
  const card=document.createElement("article");card.className="v30-target-macro";
  const title=document.createElement("span");title.textContent=label;
  const value=document.createElement("strong");value.textContent=target[key]+" "+unit+"/day";
  const hint=document.createElement("small");hint.textContent=key==="protein"?"Body-weight based starting target":key==="fat"?"25% of daily target energy":"Remaining daily energy";
  card.append(title,value,hint);macroGrid.append(card);
 }
 status.textContent=source==="saved"?"Your saved targets are ready. Update the details and recalculate when they change.":"Targets calculated and saved to your account.";
 renderProgress(lastFoodLog);
}
function renderProgress(log){
 progressGrid.replaceChildren();
 if(!savedTargets||!log){progressDate.textContent="Log food for a date to compare your intake with these targets.";return}
 progressDate.textContent=(log.entryCount?"Food logged for ":"No food logged for ")+new Date(log.day+"T12:00:00").toLocaleDateString(undefined,{dateStyle:"full"});
 for(const [key,label,unit] of [["kcal","Energy","kcal"],["protein","Protein","g"],["carbs","Carbohydrates","g"],["fat","Fat","g"]]){
  const target=Number(savedTargets[key]),logged=Number(log.macros?.[key]?.grams||0);
  const row=document.createElement("div");row.className="v30-target-progress-row";
  const line=document.createElement("div");line.className="v30-target-progress-label";
  const name=document.createElement("strong");name.textContent=label;
  const amount=document.createElement("span");amount.textContent=Math.round(logged)+" / "+target+" "+unit;
  line.append(name,amount);const bar=document.createElement("progress");bar.max=target;bar.value=Math.min(target,logged);bar.setAttribute("aria-label",label+" "+Math.round(logged)+" of "+target+" "+unit);
  const missing=log.macros?.[key]?.missing||0;const note=document.createElement("small");note.textContent=missing?"Some logged foods have unknown "+label.toLowerCase()+".":Math.max(0,target-logged).toFixed(0)+" "+unit+" remaining to target.";
  row.append(line,bar,note);progressGrid.append(row);
 }
}
async function loadSaved(){
 api=window.v30NutritionTargetApi||api;if(!api)return;
 try{const saved=await api.load();if(!saved)return;if(!saved.age_years||!saved.weight_kg||!saved.height_cm||!saved.ree_kcal||!saved.activity_level||!saved.goal_type){status.textContent="Your earlier diary goals are still saved. Enter your details to calculate a personal target.";return}
  for(const key of ["age_years","weight_kg","height_cm","sex_equation","activity_level","goal_type"])form.elements[key].value=saved[key]??(key==="activity_level"?"moderate":key==="goal_type"?"maintain":"");
  form.elements.measured_ree.value=saved.ree_source==="measured"?saved.ree_kcal:"";
  render({ree_kcal:saved.ree_kcal,ree_source:saved.ree_source,maintenance:saved.ree_kcal*activityFactors[saved.activity_level],...saved},"saved");
 }catch{status.textContent="Saved targets are unavailable. Please try again later."}
}
form.addEventListener("input",()=>{if(savedTargets)status.textContent="Your details changed. Recalculate to update your saved targets.";});
form.addEventListener("submit",async event=>{
 event.preventDefault();if(busy)return;
 let target;try{target=compute()}catch(error){status.textContent=error.message;return}
 if(!api){status.textContent="Sign in to save your nutrition targets.";return}
 busy=true;form.querySelector('button[type="submit"]').disabled=true;
 try{await api.save(target);render(target,"calculated");document.dispatchEvent(new CustomEvent("v30-nutrition-targets-saved",{detail:target}))}
 catch{status.textContent="Your targets could not be saved. Please try again."}
 finally{busy=false;form.querySelector('button[type="submit"]').disabled=false}
});
document.addEventListener("v30-food-diary-totals",event=>{if(event.detail?.macros){lastFoodLog=event.detail;renderProgress(lastFoodLog)}});
window.addEventListener("v30-nutrition-targets-ready",loadSaved);
if(window.v30NutritionTargetApi)loadSaved();
