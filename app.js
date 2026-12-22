const STORAGE_KEY = "project-snorlax-v1";
const ROADMAP_KEY = "project-snorlax-roadmap-checks";
const CATALOG_KEY = "project-snorlax-catalog-owned";
const CATALOG_CACHE_KEY = "project-snorlax-catalog-cache";
let state = { cards: [], cameos: [] };
let roadmapChecks = {};
let scanImageUrl = null;
let catalogCards = [];
let catalogOwned = {};

const $ = (selector) => document.querySelector(selector);
const money = (value) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value) || 0);

try {
  roadmapChecks = JSON.parse(localStorage.getItem(ROADMAP_KEY) || "{}");
} catch (_) {}
try { catalogOwned = JSON.parse(localStorage.getItem(CATALOG_KEY) || "{}"); } catch (_) {}
try { catalogCards = JSON.parse(localStorage.getItem(CATALOG_CACHE_KEY) || "[]"); } catch (_) {}

// Supplemental verified card: keep this available even when the live card API
// is unavailable or an older catalog is already cached on the device.
const verifiedSupplemental = {
  id: "mcd26-014-en",
  name: "Snorlax",
  localId: "014/015",
  setId: "mcd26",
  setName: "McDonald's Collection 2026",
  image: "",
  variants: [{ key: "standard", label: "Standard · Non-holo" }]
};
if (!catalogCards.some(c => c.id === verifiedSupplemental.id)) {
  catalogCards.push(verifiedSupplemental);
  try { localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(catalogCards)); } catch (_) {}
}
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  state.cards = Array.isArray(saved.cards) ? saved.cards : [];
  state.cameos = Array.isArray(saved.cameos) ? saved.cameos : [];
} catch (_) {}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}

function showView(name) {
  document.querySelectorAll(".view").forEach((view) => {
    view.classList.toggle("active", view.id === "view-" + name);
  });
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === name);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openModal(kind = "primary") {
  const form = $("#card-form");
  form.reset();
  form.elements.namedItem("kind").value = kind;
  $("#modal-title").textContent = kind === "cameo" ? "Add a Snorlax cameo" : "Add a Snorlax card";
  const dialog = $("#card-dialog");
  if (!dialog.open) dialog.showModal();
}

function cardMarkup(card) {
  return `<article class="owned-card">
    <h3>${escapeHtml(card.name)}</h3>
    <p>${escapeHtml([card.set, card.number].filter(Boolean).join(" · ") || "Set details not entered")}</p>
    <div class="meta"><span>${escapeHtml(card.condition || "Condition n/a")}</span><b>${money(card.price)}</b></div>
    <div class="meta"><span>${escapeHtml(card.language || "English")} · ${escapeHtml(card.variant || "Standard")}</span><span>${escapeHtml(card.date || "No date")}</span></div>
  </article>`;
}


function renderCatalog() {
 const target=$("#catalog-list"); if(!target)return;
 const q=($("#catalog-search")?.value||"").toLowerCase().trim();
 const rows=catalogCards.filter(c=>[c.name,c.setName,c.localId,c.id].join(" ").toLowerCase().includes(q));
 if(!catalogCards.length){target.innerHTML='<div class="empty-table">Tap “Load / refresh checklist” to retrieve English Snorlax-named cards.</div>';return;}
 target.innerHTML=rows.map(c=>{
  const vs=c.variants&&c.variants.length?c.variants:[{key:"standard",label:"Standard"}];
  const boxes=vs.map(v=>{const k=c.id+"|"+v.key;return '<label><input type="checkbox" data-catalog-owned="'+escapeHtml(k)+'" '+(catalogOwned[k]?"checked":"")+'><span>'+escapeHtml(v.label)+'</span></label>';}).join("");
  const owned=vs.filter(v=>catalogOwned[c.id+"|"+v.key]).length;
  return '<article class="catalog-card"><div class="catalog-card-main">'+(c.image?'<img src="'+escapeHtml(c.image)+'" alt="" loading="lazy">':'<div class="catalog-placeholder">S</div>')+'<div class="catalog-card-info"><h3>'+escapeHtml(c.name)+'</h3><p>'+escapeHtml(c.setName||c.setId||"Set name pending")+' · #'+escapeHtml(c.localId||"?")+'</p><small>'+owned+' / '+vs.length+' variants owned</small></div></div><div class="catalog-variants">'+boxes+'</div></article>';
 }).join("")||'<div class="empty-table">No checklist entries match that search.</div>';
 $("#catalog-status").textContent="Loaded "+catalogCards.length+" English card entries. Check each printing against the physical card.";
}
async function loadCatalog(force) {
 const status=$("#catalog-status"),button=$('[data-action="refresh-catalog"]');
 if(button)button.disabled=true;
 if(!force&&catalogCards.length){renderCatalog();if(status)status.textContent="Showing saved checklist. Refresh to check for updates.";if(button)button.disabled=false;return;}
 if(status)status.textContent="Loading English Snorlax card entries…";
 try{
  const response=await fetch("https://api.tcgdex.net/v2/en/cards?name=Snorlax");
  if(!response.ok)throw new Error("Card database unavailable.");
  const briefs=(await response.json()).filter(c=>/snorlax/i.test(c.name||""));
  const results=[];
  for(let i=0;i<briefs.length;i+=5){
   const batch=await Promise.all(briefs.slice(i,i+5).map(async b=>{
    try{
     const r=await fetch("https://api.tcgdex.net/v2/en/cards/"+encodeURIComponent(b.id));if(!r.ok)throw new Error("No detail");
     const d=await r.json();let vs=Array.isArray(d.variants_detailed)?d.variants_detailed.map((v,n)=>({key:String(v.id||[v.type,v.subType,v.stamp,v.foil].filter(Boolean).join("-")||n),label:[v.type,v.subType,v.stamp,v.foil].filter(Boolean).join(" · ")||("Variant "+(n+1))})):[];
     if(!vs.length)vs=Object.entries(d.variants||{}).filter(x=>x[1]).map(x=>({key:x[0],label:({normal:"Standard",reverse:"Reverse holo",holo:"Holo",firstEdition:"1st Edition",wPromo:"W Promo"})[x[0]]||x[0]}));
     return {id:b.id,name:d.name||b.name,localId:d.localId||b.localId,setId:d.set?.id||b.id.split("-")[0],setName:d.set?.name||"",image:d.image||b.image||"",variants:vs.length?vs:[{key:"standard",label:"Standard"}]};
    }catch(_){return {id:b.id,name:b.name,localId:b.localId,setId:b.id.split("-")[0],setName:"",image:b.image||"",variants:[{key:"standard",label:"Standard"}]};}
   }));
   results.push(...batch);if(status)status.textContent="Checking card details… "+results.length+" of "+briefs.length;
  }
  // Verified supplemental entry: this newer McDonald's set was not present in the
  // TCGdex name search when the catalog was loaded. Keep it in the checklist.
  const supplemental = [{
    id:"mcd26-014-en",name:"Snorlax",localId:"014/015",setId:"mcd26",
    setName:"McDonald's Collection 2026",image:"",
    variants:[{key:"standard",label:"Standard · Non-holo"}]
  }];
  for (const extra of supplemental) {
    const exists = results.some(c =>
      (String(c.localId||"").replace(/\s/g,"") === extra.localId.replace(/\s/g,"") &&
       /mcdonald/i.test(c.setName||""))
    );
    if (!exists) results.push(extra);
  }
  catalogCards=results.sort((a,b)=>(a.setName||"").localeCompare(b.setName||"")||String(a.localId).localeCompare(String(b.localId),undefined,{numeric:true}));
  localStorage.setItem(CATALOG_CACHE_KEY,JSON.stringify(catalogCards));renderCatalog();
 }catch(e){if(status)status.textContent="Could not load checklist: "+e.message+" Try again when connected.";}
 finally{if(button)button.disabled=false;}
}

function getCollectionCards() {
  const manualCards = state.cards.filter(card => !card.catalogKey);
  const catalogEntries = [];
  for (const card of catalogCards) {
    const variants = card.variants?.length ? card.variants : [{key:"standard",label:"Standard"}];
    for (const variant of variants) {
      const catalogKey = card.id + "|" + variant.key;
      if (!catalogOwned[catalogKey]) continue;
      // Avoid duplicate rows if an earlier app version already copied this
      // catalog checkbox into state.cards.
      if (state.cards.some(saved => saved.catalogKey === catalogKey)) continue;
      catalogEntries.push({
        kind:"card", catalogKey, name:card.name||"Snorlax",
        set:card.setName||card.setId||"", number:card.localId||"",
        condition:"Near Mint", language:"English",
        variant:variant.label||"Standard", date:"Added from catalog", price:0
      });
    }
  }
  return [...manualCards, ...state.cards.filter(card => !!card.catalogKey), ...catalogEntries];
}

function render() {
  const collectionCards = getCollectionCards();
  $("#owned-count").textContent = collectionCards.length;
  const spent = state.cards.reduce((sum, card) => sum + (Number(card.price) || 0), 0);
  $("#spent-value").textContent = money(spent);
  const total=catalogCards.reduce((n,c)=>n+(c.variants?.length||1),0);
  const owned=Object.values(catalogOwned).filter(Boolean).length;
  $("#progress-value").textContent=total?Math.round(owned/total*100)+"%":"—";
  if($("#catalog-progress"))$("#catalog-progress").textContent=total?owned+" of "+total+" print variants marked owned":"Checklist not loaded yet";
  renderCatalog();

  const recent = collectionCards.slice(-3).reverse();
  $("#recent-list").innerHTML = recent.length
    ? recent.map(cardMarkup).join("")
    : `<div class="empty-state"><div class="empty-icon">▤</div><b>Your collection starts here</b><p>Add your first Snorlax card and it'll show up here.</p><button class="outline-btn" data-action="add-card">Add your first card</button></div>`;

  const search = ($("#collection-search")?.value || "").toLowerCase();
  const condition = $("#condition-filter")?.value || "";
  const filtered = collectionCards.filter((card) =>
    (!condition || card.condition === condition) &&
    [card.name, card.set, card.number, card.variant, card.language].join(" ").toLowerCase().includes(search)
  );
  $("#collection-list").innerHTML = filtered.length
    ? filtered.map(cardMarkup).join("")
    : `<div class="content-card empty-table">${collectionCards.length ? "No cards match that search." : "Your collection is empty. Add your first card to get started."}</div>`;

  $("#cameo-list").innerHTML = state.cameos.length
    ? state.cameos.map(cardMarkup).join("")
    : '<div class="content-card empty-table">No cameos added yet. Keep an eye out for Snorlax hiding in other card artwork.</div>';

  $("#purchase-list").innerHTML = state.cards.length
    ? state.cards.slice().reverse().map((card) => `<div class="owned-card"><h3>${escapeHtml(card.name)}</h3><p>${escapeHtml(card.date || "Date not entered")} · ${escapeHtml(card.condition || "Condition n/a")}</p><div class="meta"><span>${escapeHtml(card.set || "Set not entered")} ${escapeHtml(card.number || "")}</span><b>${money(card.price)}</b></div></div>`).join("")
    : '<div class="empty-table">Your purchase history will appear here when you log a card.</div>';
}

document.addEventListener("change",event=>{
  const box=event.target.closest("[data-catalog-owned]");
  if(!box)return;
  const catalogKey=box.dataset.catalogOwned;
  catalogOwned[catalogKey]=box.checked;
  const [cardId,variantKey]=catalogKey.split("|");
  const catalogCard=catalogCards.find(c=>c.id===cardId);
  const variant=catalogCard?.variants?.find(v=>v.key===variantKey);
  if(box.checked && catalogCard){
    // Checking a catalog printing also adds it to the user's personal collection.
    if(!state.cards.some(card=>card.catalogKey===catalogKey)){
      state.cards.push({
        kind:"card",
        catalogKey,
        name:catalogCard.name||"Snorlax",
        set:catalogCard.setName||catalogCard.setId||"",
        number:catalogCard.localId||"",
        condition:"Near Mint",
        language:"English",
        variant:variant?.label||"Standard",
        date:new Date().toISOString().slice(0,10),
        price:0
      });
    }
  }else if(!box.checked){
    // Only remove the collection entry created by this catalog checkbox.
    state.cards=state.cards.filter(card=>card.catalogKey!==catalogKey);
  }
  localStorage.setItem(CATALOG_KEY,JSON.stringify(catalogOwned));
  save();
});
$("#catalog-search")?.addEventListener("input",renderCatalog);
document.addEventListener("click", (event) => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) {
    showView(viewButton.dataset.view);
    return;
  }
  const actionButton = event.target.closest("[data-action]");
  const action = actionButton?.dataset.action;
  if (action === "add-card") openModal("primary");
  if (action === "add-cameo") openModal("cameo");
  if (action === "refresh-catalog") loadCatalog(true);
  if (action === "scan-card") {
    const dialog = $("#scan-dialog");
    if (!dialog.open) dialog.showModal();
  }
});

$("#card-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const card = Object.fromEntries(new FormData(form).entries());
  card.price = Number(card.price) || 0;
  (card.kind === "cameo" ? state.cameos : state.cards).push(card);
  save();
  $("#card-dialog").close();
  showView(card.kind === "cameo" ? "cameos" : "collection");
});

$("#close-modal").addEventListener("click", () => $("#card-dialog").close());
$("#cancel-modal").addEventListener("click", () => $("#card-dialog").close());
$("#close-scan").addEventListener("click", () => $("#scan-dialog").close());
$("#collection-search").addEventListener("input", render);
$("#condition-filter").addEventListener("change", render);

$("#scan-file").addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (scanImageUrl) URL.revokeObjectURL(scanImageUrl);
  scanImageUrl = URL.createObjectURL(file);
  $("#scan-preview").src = scanImageUrl;
  $("#scan-preview").hidden = false;
  $("#run-scan").disabled = false;
  $("#scan-result").hidden = true;
  $("#scan-status").textContent = "Photo ready. Tap Read card text to start recognition.";
});

async function loadOcr() {
  if (window.Tesseract) return window.Tesseract;
  $("#scan-status").textContent = "Loading the text reader… an internet connection is needed the first time.";
  await new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load the text reader. Check your internet connection and try again."));
    document.head.appendChild(script);
  });
  return window.Tesseract;
}


async function preprocessCardImage(source){
 const image=new Image();image.src=source;await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;});
 const scale=Math.min(2.2,2200/Math.max(image.naturalWidth,image.naturalHeight)),canvas=document.createElement("canvas");
 canvas.width=Math.round(image.naturalWidth*scale);canvas.height=Math.round(image.naturalHeight*scale);
 const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
 const p=ctx.getImageData(0,0,canvas.width,canvas.height);for(let i=0;i<p.data.length;i+=4){const g=p.data[i]*.299+p.data[i+1]*.587+p.data[i+2]*.114,v=Math.max(0,Math.min(255,(g-128)*1.35+128));p.data[i]=p.data[i+1]=p.data[i+2]=v;}ctx.putImageData(p,0,0);return canvas;
}

$("#run-scan").addEventListener("click", async () => {
  if (!scanImageUrl) return;
  const button = $("#run-scan");
  button.disabled = true;
  $("#scan-result").hidden = true;
  try {
    const tesseract = await loadOcr();
    $("#scan-status").textContent = "Reading the card… this can take a little while.";
    const preparedImage=await preprocessCardImage(scanImageUrl);
    const result = await tesseract.recognize(preparedImage, "eng", {
      logger: (message) => {
        if (message.status === "recognizing text") {
          $("#scan-status").textContent = `Reading card text… ${Math.round((message.progress || 0) * 100)}%`;
        }
      }
    });
    const detectedText = (result.data.text || "").trim();
    $("#scan-text").value = detectedText;
    $("#scan-result").hidden = false;
    $("#scan-status").textContent = detectedText
      ? "Text found. Check it carefully before adding the card."
      : "No clear text found. Try a brighter, straighter photo.";
  } catch (error) {
    $("#scan-status").textContent = error.message || "The card could not be read. Try another photo.";
  } finally {
    button.disabled = false;
  }
});

$("#use-scan").addEventListener("click", () => {
  const detectedText = $("#scan-text").value.trim();
  const form = $("#card-form");
  const hasSnorlax = /\bsnorlax\b/i.test(detectedText);
  form.reset();
  form.elements.namedItem("kind").value = "primary";
  form.elements.namedItem("name").value = hasSnorlax ? "Snorlax" : "";
  // OCR frequently confuses the tiny set/collector number. Never copy it into
  // the card record unless a person verifies it in the catalog.
  form.elements.namedItem("notes").value =
    "Scanner text only — set and card number have NOT been identified. Please find the exact card in Card Catalog and enter its details after checking the printed number and set symbol.\n\nOCR text:\n" + detectedText;
  $("#modal-title").textContent = "Review scan — verify card details";
  $("#scan-dialog").close();
  $("#card-dialog").showModal();
});

document.querySelectorAll("[data-roadmap-check]").forEach((checkbox) => {
  checkbox.checked = !!roadmapChecks[checkbox.dataset.roadmapCheck];
  checkbox.addEventListener("change", () => {
    roadmapChecks[checkbox.dataset.roadmapCheck] = checkbox.checked;
    localStorage.setItem(ROADMAP_KEY, JSON.stringify(roadmapChecks));
  });
});

render();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
