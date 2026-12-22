const STORAGE_KEY = "project-snorlax-v1";
let state = { cards: [], cameos: [] };
let roadmapChecks = {};
try { roadmapChecks = JSON.parse(localStorage.getItem("project-snorlax-roadmap-checks") || "{}"); } catch (_) {}
try { const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); state.cards = Array.isArray(saved.cards) ? saved.cards : []; state.cameos = Array.isArray(saved.cameos) ? saved.cameos : []; } catch (_) {}
const $ = (s) => document.querySelector(s);\nlet scanImageUrl = null;\nlet scanText = "";
const money = (n) => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(Number(n)||0);
function save(){ localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); render(); }
function showView(name){
 document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+name));
 document.querySelectorAll("[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
 window.scrollTo({top:0,behavior:"smooth"});
}
function openModal(kind="primary"){
 const form=$("#card-form"); form.reset(); form.elements.kind.value=kind;
 $("#modal-title").textContent=kind==="cameo"?"Add a Snorlax cameo":"Add a Snorlax card";
 const dialog=$("#card-dialog"); if(!dialog.open) dialog.showModal();
}
function cardMarkup(c){
 return `<article class="owned-card"><h3>${escapeHtml(c.name)}</h3><p>${escapeHtml([c.set,c.number].filter(Boolean).join(" · ")||"Set details not entered")}</p><div class="meta"><span>${escapeHtml(c.condition||"Condition n/a")}</span><b>${money(c.price)}</b></div><div class="meta"><span>${escapeHtml(c.language||"English")} · ${escapeHtml(c.variant||"Standard")}</span><span>${escapeHtml(c.date||"No date")}</span></div></article>`;
}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));}
function render(){
 $("#owned-count").textContent=state.cards.length;
 const spent=state.cards.reduce((sum,c)=>sum+(Number(c.price)||0),0);
 $("#spent-value").textContent=money(spent);
 $("#progress-value").textContent="—";
 const recent=[...state.cards].slice(-3).reverse();
 $("#recent-list").innerHTML=recent.length?recent.map(cardMarkup).join(""):`<div class="empty-state"><div class="empty-icon">▤</div><b>Your collection starts here</b><p>Add your first Snorlax card and it'll show up here.</p><button class="outline-btn" data-action="add-card">Add your first card</button></div>`;
 const q=($("#collection-search")?.value||"").toLowerCase();
 const condition=$("#condition-filter")?.value||"";
 const filtered=state.cards.filter(c=>(!condition||c.condition===condition)&&[c.name,c.set,c.number,c.variant,c.language].join(" ").toLowerCase().includes(q));
 $("#collection-list").innerHTML=filtered.length?filtered.map(cardMarkup).join(""):`<div class="content-card empty-table">${state.cards.length?"No cards match that search.":"Your collection is empty. Add your first card to get started."}</div>`;
 $("#cameo-list").innerHTML=state.cameos.length?state.cameos.map(cardMarkup).join(""):`<div class="content-card empty-table">No cameos added yet. Keep an eye out for Snorlax hiding in other card artwork.</div>`;
 $("#purchase-list").innerHTML=state.cards.length?state.cards.slice().reverse().map(c=>`<div class="owned-card"><h3>${escapeHtml(c.name)}</h3><p>${escapeHtml(c.date||"Date not entered")} · ${escapeHtml(c.condition||"Condition n/a")}</p><div class="meta"><span>${escapeHtml(c.set||"Set not entered")} ${escapeHtml(c.number||"")}</span><b>${money(c.price)}</b></div></div>`).join(""):`<div class="empty-table">Your purchase history will appear here when you log a card.</div>`;
}
document.addEventListener("click",e=>{
 const view=e.target.closest("[data-view]"); if(view){showView(view.dataset.view);return;}
 const action=e.target.closest("[data-action]")?.dataset.action;
 if(action==="add-card")openModal("primary");
 if(action==="add-cameo")openModal("cameo");\n if(action==="scan-card"){const d=$("#scan-dialog");if(!d.open)d.showModal();}
});
$("#card-form").addEventListener("submit",e=>{
 e.preventDefault(); const f=new FormData(e.currentTarget); const c=Object.fromEntries(f.entries());
 c.price=Number(c.price)||0;
 (c.kind==="cameo"?state.cameos:state.cards).push(c);
 save(); $("#card-dialog").close(); showView(c.kind==="cameo"?"cameos":"collection");
});
$("#close-modal").addEventListener("click",()=>$("#card-dialog").close());\n$("#close-scan").addEventListener("click",()=>$("#scan-dialog").close());\n$("#scan-file").addEventListener("change",e=>{const file=e.target.files?.[0];if(!file)return;if(scanImageUrl)URL.revokeObjectURL(scanImageUrl);scanImageUrl=URL.createObjectURL(file);$("#scan-preview").src=scanImageUrl;$("#scan-preview").hidden=false;$("#run-scan").disabled=false;$("#scan-result").hidden=true;$("#scan-status").textContent="Photo ready. Tap Read card text to start recognition.";});\nasync function loadOcr(){if(window.Tesseract)return window.Tesseract;$("#scan-status").textContent="Loading the text reader… requires an internet connection the first time.";await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";s.onload=resolve;s.onerror=()=>reject(new Error("Could not load the text reader. Check your internet connection and try again."));document.head.appendChild(s);});return window.Tesseract;}\n$("#run-scan").addEventListener("click",async()=>{if(!scanImageUrl)return;const btn=$("#run-scan");btn.disabled=true;$("#scan-result").hidden=true;try{const t=await loadOcr();$("#scan-status").textContent="Reading the card… this can take a little while.";const result=await t.recognize(scanImageUrl,"eng",{logger:m=>{if(m.status==="recognizing text")$("#scan-status").textContent=`Reading card text… ${Math.round((m.progress||0)*100)}%`;}});scanText=(result.data.text||"").trim();$("#scan-text").value=scanText;$("#scan-result").hidden=false;$("#scan-status").textContent=scanText?"Text found. Check it carefully before adding the card.":"No clear text found. Try a brighter, straighter photo.";}catch(err){$("#scan-status").textContent=err.message||"The card could not be read. Try another photo.";}finally{btn.disabled=false;}});\n$("#use-scan").addEventListener("click",()=>{const text=$("#scan-text").value.trim();const lines=text.split(/\\n/).map(x=>x.trim()).filter(Boolean);const form=$("#card-form");form.reset();form.elements.kind.value="primary";form.elements.name.value=/snorlax/i.test(text)?"Snorlax":(lines[0]||"");const number=text.match(/\\b\\d{1,3}\\s*\\/\\s*\\d{1,3}\\b/);if(number)form.elements.number.value=number[0].replace(/\\s/g,"");form.elements.notes.value="Scanned text (please verify):\\n"+text;$("#modal-title").textContent="Confirm scanned card details";$("#scan-dialog").close();$("#card-dialog").showModal();});
$("#cancel-modal").addEventListener("click",()=>$("#card-dialog").close());
$("#collection-search").addEventListener("input",render);
$("#condition-filter").addEventListener("change",render);
render();
document.querySelectorAll("[data-roadmap-check]").forEach(box=>{box.checked=!!roadmapChecks[box.dataset.roadmapCheck];box.addEventListener("change",()=>{roadmapChecks[box.dataset.roadmapCheck]=box.checked;localStorage.setItem("project-snorlax-roadmap-checks",JSON.stringify(roadmapChecks));});});
if("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(()=>{});
