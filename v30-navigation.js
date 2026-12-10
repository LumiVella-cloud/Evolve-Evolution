const portal=document.getElementById("portal"),nav=portal?.querySelector("nav.nav");
if(nav){
const groups=[["Move",["fitness","assignedTraining","bookings","myBookings","onlineGroupSessions"]],["Nourish",["nutrition"]],["Restore",["lifestyle"]],["Evolve",["progress","meCoaching"]],["Explore",["memberLibrary","privateSessions"]],["Profile",["profile","membership","contactPreferences","privacyControls","v30Support"]]];
const originals=new Map([...nav.querySelectorAll('a[href^="#"]')].map(a=>[a.hash.slice(1),a.textContent.replace(/^\d+\s*/,"")]));
originals.set("myBookings","My Bookings");
originals.set("meCoaching","M.E Coaching");
originals.set("v30Support","Help & Support");
const link=(id,label)=>{const a=document.createElement("a");a.href="#"+id;a.textContent=label;return a};
nav.replaceChildren(link("overview","Today"),link("planner","Planner"),link("sanctuary","Sanctuary"));
const more=document.createElement("button");
more.type="button";
more.className="evolve-more";
more.textContent="More";
more.setAttribute("aria-expanded","false");
more.setAttribute("aria-controls","evolve-centre-menu");
const menu=document.createElement("div");
menu.className="evolve-centre-menu";
menu.id="evolve-centre-menu";
nav.append(more,menu);
function closeMenu(){more.setAttribute("aria-expanded","false");for(const group of menu.querySelectorAll("details"))group.open=false}
more.addEventListener("click",()=>{if(more.getAttribute("aria-expanded")==="true")closeMenu();else more.setAttribute("aria-expanded","true")});
nav.addEventListener("click",event=>{if(event.target.closest("a"))closeMenu()});
document.addEventListener("pointerdown",event=>{if(!nav.contains(event.target))closeMenu()});
nav.addEventListener("keydown",event=>{if(event.key==="Escape"){closeMenu();if(more.getClientRects().length)more.focus()}});
for(const [name,ids] of groups){const d=document.createElement("details");d.className="v30-nav-group";const summary=document.createElement("summary");summary.textContent=name;d.append(summary);for(const id of ids)d.append(link(id,originals.get(id)||id));menu.append(d);d.addEventListener("toggle",()=>{if(d.open)for(const other of nav.querySelectorAll("details"))if(other!==d)other.open=false})}
const hub=portal.querySelector(".v30-hub");const banner=document.createElement("div");banner.className="v30-centre-banner";const eyebrow=document.createElement("small"),heading=document.createElement("h2"),description=document.createElement("p");banner.append(eyebrow,heading,description);nav.after(banner);const centres={onlineGroupSessions:["ONLINE TRAINING","Group sessions","Find upcoming classes and manage your bookings."],sanctuary:["YOUR LIVING WORLD","Living Evolution Sanctuary","See what your daily care has helped grow."],meCoaching:["EMPOWER YOURSELF","M.E Coaching","Confidence, mindset and personal growth."],overview:["YOUR DAILY SPACE","My evolution","Small steps, meaningful progress."],planner:["DESIGN YOUR DAYS","Life planner","Make room for what matters."],fitness:["MOVE WITH PURPOSE","Fitness studio","Build strength at your own pace."],nutrition:["NOURISH YOURSELF","Nutrition centre","Discover balanced nourishment."],lifestyle:["RESTORE YOUR ENERGY","Wellness centre","Rest, reflect and reconnect."],progress:["OWN YOUR EVOLUTION","Personal growth","Celebrate your journey."],profile:["YOUR ACCOUNT","My profile","Manage your personal preferences."]};const ids=["overview","planner","sanctuary",...groups.flatMap(g=>g[1])];
function route(scroll=false){const requested=location.hash.slice(1)||"overview";const id=requested==="privacyControls"&&document.getElementById(requested)?.closest("#profile")?"profile":ids.includes(requested)?requested:"overview";const active=document.getElementById(id);const copy=centres[id]||["YOUR EVOLUTION",originals.get(id)||"Member centre","Explore your personal wellness tools."];eyebrow.textContent=copy[0];heading.textContent=copy[1];description.textContent=copy[2];banner.dataset.centre=id;if(hub)hub.classList.toggle("v30-module-inactive",id!=="overview");const focused=ids.includes(id)&&active&&!active.hidden;for(const key of ids){const section=document.getElementById(key);if(section && !(key==="privacyControls" && portal.classList.contains("v30-onboarding-pending")))section.classList.toggle("v30-module-inactive",!!focused&&key!==id)}for(const a of nav.querySelectorAll("a")){if(a.hash==="#"+(requested==="privacyControls"&&id==="profile"?requested:id))a.setAttribute("aria-current","location");else a.removeAttribute("aria-current")}for(const d of nav.querySelectorAll("details")){const current=d.querySelector("a[aria-current]");d.classList.toggle("v30-current-group",!!current);if(scroll===true)d.open=false;}if(requested==="privacyControls"&&id!=="profile"){const privacy=document.getElementById("privacyControls");if(scroll===true&&privacy&&!privacy.closest("[hidden]"))privacy.scrollIntoView({block:"start"});return}if(scroll===true&&focused&&!active.closest("[hidden]")&&active.getClientRects().length>0&&location.hash){const title=id==="overview"?document.getElementById("welcome"):heading;title.tabIndex=-1;title.focus({preventScroll:true});title.scrollIntoView({block:"start"})}}
window.addEventListener("hashchange",()=>route(true));new MutationObserver(records=>{if(records.some(record=>record.target===portal||ids.includes(record.target.id)))route(false)}).observe(portal,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden"]});route(false);
}

// Studio shortcuts preserve existing route and consent visibility.
for(const button of document.querySelectorAll("[data-studio-target]"))button.addEventListener("click",()=>{const target=document.getElementById(button.dataset.studioTarget);if(!target||target.closest("[hidden],.v30-module-inactive"))return;for(let parent=target.parentElement;parent;parent=parent.parentElement)if(parent.tagName==="DETAILS")parent.open=true;target.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});if(target.matches("input,select,textarea,button"))target.focus({preventScroll:true});});
