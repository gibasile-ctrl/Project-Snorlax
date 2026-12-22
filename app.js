const STORAGE_KEY = "project-snorlax-v1";
const ROADMAP_KEY = "project-snorlax-roadmap-checks";
let state = { cards: [], cameos: [] };
let roadmapChecks = {};
let scanImageUrl = null;

const $ = (selector) => document.querySelector(selector);
const money = (value) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value) || 0);

try {
  roadmapChecks = JSON.parse(localStorage.getItem(ROADMAP_KEY) || "{}");
} catch (_) {}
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

function render() {
  $("#owned-count").textContent = state.cards.length;
  const spent = state.cards.reduce((sum, card) => sum + (Number(card.price) || 0), 0);
  $("#spent-value").textContent = money(spent);
  $("#progress-value").textContent = "—";

  const recent = [...state.cards].slice(-3).reverse();
  $("#recent-list").innerHTML = recent.length
    ? recent.map(cardMarkup).join("")
    : `<div class="empty-state"><div class="empty-icon">▤</div><b>Your collection starts here</b><p>Add your first Snorlax card and it'll show up here.</p><button class="outline-btn" data-action="add-card">Add your first card</button></div>`;

  const search = ($("#collection-search")?.value || "").toLowerCase();
  const condition = $("#condition-filter")?.value || "";
  const filtered = state.cards.filter((card) =>
    (!condition || card.condition === condition) &&
    [card.name, card.set, card.number, card.variant, card.language].join(" ").toLowerCase().includes(search)
  );
  $("#collection-list").innerHTML = filtered.length
    ? filtered.map(cardMarkup).join("")
    : `<div class="content-card empty-table">${state.cards.length ? "No cards match that search." : "Your collection is empty. Add your first card to get started."}</div>`;

  $("#cameo-list").innerHTML = state.cameos.length
    ? state.cameos.map(cardMarkup).join("")
    : '<div class="content-card empty-table">No cameos added yet. Keep an eye out for Snorlax hiding in other card artwork.</div>';

  $("#purchase-list").innerHTML = state.cards.length
    ? state.cards.slice().reverse().map((card) => `<div class="owned-card"><h3>${escapeHtml(card.name)}</h3><p>${escapeHtml(card.date || "Date not entered")} · ${escapeHtml(card.condition || "Condition n/a")}</p><div class="meta"><span>${escapeHtml(card.set || "Set not entered")} ${escapeHtml(card.number || "")}</span><b>${money(card.price)}</b></div></div>`).join("")
    : '<div class="empty-table">Your purchase history will appear here when you log a card.</div>';
}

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

$("#run-scan").addEventListener("click", async () => {
  if (!scanImageUrl) return;
  const button = $("#run-scan");
  button.disabled = true;
  $("#scan-result").hidden = true;
  try {
    const tesseract = await loadOcr();
    $("#scan-status").textContent = "Reading the card… this can take a little while.";
    const result = await tesseract.recognize(scanImageUrl, "eng", {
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
  const lines = detectedText.split("\n").map((line) => line.trim()).filter(Boolean);
  const form = $("#card-form");
  form.reset();
  form.elements.namedItem("kind").value = "primary";
  form.elements.namedItem("name").value = /snorlax/i.test(detectedText) ? "Snorlax" : (lines[0] || "");
  const number = detectedText.match(/\b\d{1,3}\s*\/\s*\d{1,3}\b/);
  if (number) form.elements.namedItem("number").value = number[0].replace(/\s/g, "");
  form.elements.namedItem("notes").value = "Scanned text (please verify):\n" + detectedText;
  $("#modal-title").textContent = "Confirm scanned card details";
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
