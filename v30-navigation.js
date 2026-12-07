const portal=document.getElementById("portal"),nav=portal?.querySelector("nav.nav");
if(nav){
const supportLink=document.createElement("a");supportLink.href="#v30Support";supportLink.textContent="Help & Support";nav.append(supportLink);
const links=[...nav.querySelectorAll('a[href^="#"]')];
const sections=links.map(a=>document.getElementById(a.hash.slice(1))).filter(n=>n?.tagName==="SECTION"&&n.id!=="privacyControls");

function route(){const target=document.getElementById(location.hash.slice(1));const active=sections.includes(target)?target:null;for(const section of sections)section.classList.toggle("v30-module-inactive",!!active&&section!==active);for(const a of links){if(a.hash===location.hash)a.setAttribute("aria-current","location");else a.removeAttribute("aria-current")}if(active&&!active.hidden&&active.style.display!=="none")active.scrollIntoView({block:"start"})}
window.addEventListener("hashchange",route);route();
const all=document.createElement("a");all.href="#all-centres";all.textContent="All centres";nav.prepend(all);
}
