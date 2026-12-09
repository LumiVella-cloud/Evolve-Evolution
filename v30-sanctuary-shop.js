import {shopExpansion,collections} from "./v43-sanctuary-catalog.js";
import {decorateCollectible,placeCollectible} from "./v34-sanctuary-collectibles.js?v=43";
const catalog=[["butterfly","Butterfly decoration",50,4],["flower","Golden flower",75,5],["bench","Garden bench",150,6],["bed","Companion bed",200,7],["fountain","Garden fountain",350,8],["cottage","Companion cottage",750,9],["tree","Enchanted golden tree",1000,10],["windchime","Bamboo wind chime",60],["pond","Lotus pond",125],["greenhouse","Garden greenhouse",275],["gazebo","Moonlit gazebo",500],["waterfall","Crystal waterfall",900], ...shopExpansion.map(([id,name,cost,,collection])=>[id,name,cost,null,collection])].sort((a,b)=>a[2]-b[2]);
const artPositions=["0% 0%","33.333% 0%","66.667% 0%","100% 0%","0% 50%","33.333% 50%","66.667% 50%","100% 50%","0% 100%","33.333% 100%","66.667% 100%","100% 100%"];
export function mountSanctuaryShop(sb,user,root){const panel=document.createElement("section");panel.className="v30-companion-care";const h=document.createElement("h4");h.textContent="Evolution shop";const note=document.createElement("p");note.textContent="Use earned virtual coins to decorate your garden. Your wishlist is saved on this device.";const status=document.createElement("p");status.className="v30-sanctuary-status";status.setAttribute("role","status");const list=document.createElement("div");list.className="v30-sanctuary-collectibles v30-sanctuary-shop-grid";const filter=document.createElement("select");
filter.setAttribute("aria-label","Shop collection");
for(const [value,label] of [["all","All items"],["owned","Owned items"],["wish","Wishlist"]])filter.add(new Option(label,value));
const wishKey="evolve-sanctuary-wishlist:"+user.id;
let wishlist=new Set();
try{wishlist=new Set(JSON.parse(localStorage.getItem(wishKey)||"[]"))}catch{}
const series=document.createElement("select");
series.setAttribute("aria-label","Filter by garden collection");
for(const [value,label] of [["all","All collections"],["original","Original collection"],...Object.entries(collections)])series.add(new Option(label,value));
for(const control of [series,filter])control.onchange=()=>{void load()};
const filters=document.createElement("div");
filters.className="v43-catalog-filters";
filters.append(filter,series);
panel.append(h,note,filters,status,list);root.append(panel);let busy=false,revision=0;const visible=new Set();let preferencesReady=false;async function saveLayout(){if(!preferencesReady)return;try{const r=await sb.from("evolve_sanctuary_preferences").upsert({user_id:user.id,visible_items:[...visible]},{onConflict:"user_id"});if(r.error)throw Error()}catch{status.textContent="Garden layout could not be saved; current preview retained."}}const apply=()=>{const scene=root.querySelector(".v30-garden-scene");if(scene)for(const [id,name] of catalog){scene.classList.toggle("v30-show-"+id,visible.has(id));placeCollectible(scene,id,name,visible.has(id))}};async function load(){const version=++revision;apply();const r=await sb.from("evolve_shop_owned").select("item_id").eq("user_id",user.id);if(version!==revision)return;list.replaceChildren();if(r.error){status.textContent="Shop not available yet.";return}const owned=new Set(r.data.map(x=>x.item_id));for(const [id,name,cost,artIndex,collection="original"] of catalog){if(series.value!=="all"&&series.value!==collection)continue;if((filter.value==="owned"&&!owned.has(id))||(filter.value==="wish"&&!wishlist.has(id)))continue;const tile=document.createElement("article");tile.className="v30-sanctuary-item-card";const art=document.createElement("span");art.className="v30-sanctuary-item-art";if(!decorateCollectible(art,id))art.style.setProperty("--collectible-position",artPositions[artIndex]);art.setAttribute("aria-hidden","true");const title=document.createElement("strong");title.textContent=name;const detail=document.createElement("small");detail.textContent=cost+" virtual coins";const b=document.createElement("button");b.type="button";b.textContent=owned.has(id)?(visible.has(id)?"Hide decoration":"Display in garden"):"Buy · "+cost+" coins";b.onclick=async()=>{if(busy)return;if(owned.has(id)){busy=true;b.disabled=true;try{if(visible.has(id))visible.delete(id);else visible.add(id);apply();await saveLayout();b.textContent=visible.has(id)?"Hide decoration":"Display in garden"}finally{busy=false;b.disabled=false}return}if(!confirm("Spend "+cost+" virtual coins on "+name+"?"))return;busy=true;b.disabled=true;try{const result=await sb.rpc("evolve_buy_sanctuary_item",{p_item:id});if(result.error){status.textContent="Purchase unavailable. Check your virtual coin balance.";return}visible.add(id);apply();await saveLayout();status.textContent="Added to your garden. Remaining balance: "+result.data+" coins.";root.dispatchEvent(new CustomEvent("v30-coin-balance",{detail:result.data}));await load()}catch{status.textContent="Purchase unavailable. Refresh to check your collection."}finally{busy=false;b.disabled=false}};const wish=document.createElement("button");
wish.type="button";
wish.className="outline";
const labelWish=()=>{wish.textContent=wishlist.has(id)?"Remove from wishlist":"Add to wishlist";wish.setAttribute("aria-pressed",String(wishlist.has(id)))};
labelWish();
wish.onclick=()=>{if(wishlist.has(id))wishlist.delete(id);else wishlist.add(id);
 try{localStorage.setItem(wishKey,JSON.stringify([...wishlist]))}catch{status.textContent="Wishlist could not be saved on this device."}
 if(filter.value==="wish"&&!wishlist.has(id))tile.remove();else labelWish()};
const preview=document.createElement("button");
preview.type="button";
preview.className="outline";
preview.textContent="Preview in garden";
preview.onclick=()=>{const scene=root.querySelector(".v30-garden-scene");if(!scene)return;
 const shown=preview.getAttribute("aria-pressed")==="true";
 preview.setAttribute("aria-pressed",String(!shown));
 preview.textContent=shown?"Preview in garden":"End garden preview";
 scene.classList.toggle("v30-show-"+id,!shown||visible.has(id));
 placeCollectible(scene,id,name,!shown||visible.has(id));
 if(!shown)scene.scrollIntoView({block:"nearest"})};
tile.append(art,title,detail,b,wish,preview);list.append(tile)}if(!list.children.length)list.textContent="No items match these filters."}(async()=>{try{const [prefs,owned]=await Promise.all([sb.from("evolve_sanctuary_preferences").select("visible_items").eq("user_id",user.id).maybeSingle(),sb.from("evolve_shop_owned").select("item_id").eq("user_id",user.id)]);if(!prefs.error&&!owned.error){const allowed=new Set(owned.data.map(x=>x.item_id));for(const id of prefs.data?.visible_items||[])if(allowed.has(id))visible.add(id);preferencesReady=true;apply()}}catch{}await load()})().catch(()=>{status.textContent="Shop unavailable."})}
