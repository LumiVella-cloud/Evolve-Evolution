const portal=document.getElementById("portal"),nav=portal?.querySelector("nav.nav");
if(nav){
const groups=[["Move",["fitness","assignedTraining","bookings"]],["Nourish",["nutrition"]],["Restore",["lifestyle"]],["Evolve",["progress"]],["Explore",["memberLibrary","privateSessions"]],["Profile",["profile","membership","contactPreferences","privacyControls","v30Support"]]];
const originals=new Map([...nav.querySelectorAll('a[href^="#"]')].map(a=>[a.hash.slice(1),a.textContent.replace(/^\d+\s*/,"")]));
originals.set("v30Support","Help & Support");
const link=(id,label)=>{const a=document.createElement("a");a.href="#"+id;a.textContent=label;return a};
nav.replaceChildren(link("overview","Home"),link("planner","Planner"));
for(const [name,ids] of groups){const d=document.createElement("details");d.className="v30-nav-group";const summary=document.createElement("summary");summary.textContent=name;d.append(summary);for(const id of ids)d.append(link(id,originals.get(id)||id));nav.append(d);d.addEventListener("toggle",()=>{if(d.open)for(const other of nav.querySelectorAll("details"))if(other!==d)other.open=false})}
const ids=["overview","planner",...groups.flatMap(g=>g[1])].filter(id=>id!=="privacyControls");
function route(scroll=false){const requested=location.hash.slice(1)||"overview";const id=requested==="privacyControls"&&document.getElementById(requested)?.closest("#profile")?"profile":ids.includes(requested)?requested:"overview";const active=document.getElementById(id);const focused=ids.includes(id)&&active;for(const key of ids){const section=document.getElementById(key);if(section)section.classList.toggle("v30-module-inactive",!!focused&&key!==id)}for(const a of nav.querySelectorAll("a")){if(a.hash==="#"+requested)a.setAttribute("aria-current","location");else a.removeAttribute("aria-current")}for(const d of nav.querySelectorAll("details"))d.open=false;if(scroll===true&&focused&&!active.hidden&&active.style.display!=="none"&&location.hash)active.scrollIntoView({block:"start"})}
window.addEventListener("hashchange",()=>route(true));new MutationObserver(()=>route(false)).observe(portal,{childList:true});route(false);
}
