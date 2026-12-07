import {calculatePortion,dailyTotals,nutrients} from "./v30-food-calculations.mjs";
export function mountFoodDiary(sb,user){
const root=document.getElementById("v30FoodDiary");if(!root)return;
const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
const form=el("form"),results=el("div"),status=el("p"),history=el("div"),totals=el("div");status.setAttribute("role","status");
const field=(label,type="text")=>{const l=el("label",label),i=el("input");i.type=type;l.append(i);form.append(l);return i};
const select=(label,options)=>{const l=el("label",label),s=el("select");for(const [v,t] of options){const o=el("option",t);o.value=v;s.append(o)}l.append(s);form.append(l);return s};
const button=(label,fn,parent=form)=>{const b=el("button",label);b.type="button";b.onclick=fn;parent.append(b);return b};
const date=field("Diary date","date"),now=new Date();date.value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
const meal=select("Meal",[["breakfast","Breakfast"],["lunch","Lunch"],["dinner","Dinner"],["snack","Snack"]]);
const provider=select("Food database",[["usda","USDA"],["off_search","Branded products"],["off_barcode","Barcode number"]]);
const query=field("Food name or barcode"),sa=field("South African products only","checkbox");
let selected=null,revision=0,busy=false;
const name=field("Food name"),brand=field("Brand"),unit=select("Confirmed label basis",[["g","Per 100 g"],["ml","Per 100 ml"]]),amount=field("Portion amount","number");amount.min="0.01";amount.max="5000";amount.step="any";amount.value="100";
const values={};for(const k of nutrients){const i=field(k+" per 100 g/ml","number");i.min="0";i.step="any";values[k]=i}
const confirmed=field("I verified the serving basis and nutritional values","checkbox");
const preview=el("p");form.append(preview);
function row(){return {day:date.value,meal:meal.value,source:selected?.source||"custom",source_id:selected?.id||null,food_name:name.value.trim(),brand:brand.value.trim(),unit:unit.value,amount:Number(amount.value),basis_confirmed:confirmed.checked,...Object.fromEntries(nutrients.map(k=>[k+"_per100",values[k].value===""?null:Number(values[k].value)]))}}
function update(){try{const p=calculatePortion(row(),Number(amount.value));preview.textContent=nutrients.map(k=>k+": "+(p[k]===null?"Unknown":p[k].toFixed(1))).join(" · ")}catch{preview.textContent="Enter a valid portion."}}
form.addEventListener("input",e=>{if(e.target!==confirmed&&[name,brand,unit,...Object.values(values)].includes(e.target)){selected=null;confirmed.checked=false}update()});
function pick(f){selected=f;name.value=f.name;brand.value=f.brand||"";unit.value="g";confirmed.checked=false;for(const k of nutrients){const key=["protein","carbs","fat","fiber","sugar"].includes(k)?k+"_g":k;values[k].value=f.nutrients[key]??""}update()}
button("Search food database",async()=>{if(busy)return;const token=++revision;results.replaceChildren();status.textContent="Searching…";try{const {data,error}=await sb.functions.invoke("evolve-food-search",{body:{provider:provider.value,query:query.value,southAfrica:sa.checked}});if(token!==revision)return;if(error||!Array.isArray(data?.foods))throw Error("Food search unavailable. Try custom entry.");for(const f of data.foods)button(f.name+(f.brand?" · "+f.brand:""),()=>pick(f),results);status.textContent=data.foods.length+" results. Verify label before saving."}catch(e){status.textContent=e.message}});
button("New custom food",()=>{selected=null;name.value="";brand.value="";confirmed.checked=false;for(const i of Object.values(values))i.value="";update()});
async function load(){const token=++revision;history.replaceChildren();totals.textContent="Loading diary…";const {data,error}=await sb.from("evolve_food_diary").select("*").eq("user_id",user.id).eq("day",date.value).order("created_at");if(token!==revision)return;if(error){totals.textContent="Diary storage unavailable.";return}const t=dailyTotals(data);totals.textContent=nutrients.map(k=>k+": "+t[k].known.toFixed(1)+(t[k].missing?" (partial; "+t[k].missing+" unknown)":"")).join(" · ");for(const r of data){const line=el("p",r.meal+" · "+r.food_name+" · "+r.amount+" "+r.unit+" ");button("Remove",async()=>{if(!confirm("Remove this food entry?"))return;const {error}=await sb.from("evolve_food_diary").delete().eq("id",r.id).eq("user_id",user.id);if(error)status.textContent="Removal failed.";else await load()},line);history.append(line)}}
button("Save food entry",async()=>{if(busy)return;const r=row();if(!r.food_name||!r.day||!r.basis_confirmed){status.textContent="Enter food, date and confirm label basis.";return}try{calculatePortion(r,r.amount);busy=true;const {error}=await sb.from("evolve_food_diary").insert(r);if(error)throw Error("Unable to save food entry.");status.textContent="Food saved.";await load()}catch(e){status.textContent=e.message}finally{busy=false}});
form.onsubmit=e=>e.preventDefault();date.onchange=load;root.append(el("h3","Private food diary"),el("p","Search terms are sent to external food providers. Do not enter personal information. Missing nutrients are unknown, not zero."),form,results,status,totals,history);load();
}
