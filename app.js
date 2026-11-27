const THEMES = {
  holly: ["#e5484d", "229, 72, 77", "#ffffff"],
  pine: ["#2ec27e", "46, 194, 126", "#05110a"],
  gold: ["#f0b429", "240, 180, 41", "#120d02"],
  frost: ["#6ad7e1", "106, 215, 225", "#041013"],
};

const STORAGE_KEY = "ubermetroid_wishlist_xmas_accent";
const TAB_NOTES = {
  sizing: "5'11\", 215 lbs — Large waist / bottoms; XL standard tops.",
  prefs: "ARCTIC fans (not Noctua), SilverStone, Razer, 2024 WRX TR, USB-C.",
  cards: "Any amount helps toward homelab, tools, BBQ, or open hardware.",
};

const state = { data: null, tier: "u50", cat: "all", query: "", tab: "sizing" };

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function applyTheme(name) {
  const key = THEMES[name] ? name : "holly";
  const [hex, rgb, ink] = THEMES[key];
  document.documentElement.style.setProperty("--primary", hex);
  document.documentElement.style.setProperty("--primary-rgb", rgb);
  document.documentElement.style.setProperty("--primary-ink", ink);
  for (const btn of document.querySelectorAll(".swatch")) {
    const active = btn.dataset.theme === key;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  }
  try { localStorage.setItem(STORAGE_KEY, key); } catch (e) { void e; }
}

function copyText(text, btn, resetLabel = "Copy") {
  if (!navigator.clipboard) return;
  navigator.clipboard.writeText(text).then(() => {
    btn.textContent = "Copied ✓";
    setTimeout(() => { btn.textContent = resetLabel; }, 1400);
  }).catch(() => {});
}

function renderProfileTab(tabKey) {
  state.tab = tabKey;
  const list = document.getElementById("spec-list");
  const note = document.getElementById("spec-note");
  if (!list || !state.data) return;
  list.replaceChildren();
  const rows = state.data.profile[tabKey] || [];
  for (const row of rows) {
    const kv = el("div", "spec-kv");
    kv.append(el("span", "spec-k", row.key), el("span", "spec-v", row.val));
    list.appendChild(kv);
  }
  if (note) note.textContent = TAB_NOTES[tabKey] || "";
  for (const tab of document.querySelectorAll(".term-tab")) {
    const active = tab.dataset.tab === tabKey;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-pressed", String(active));
  }
}

function matchesFilter(item) {
  if (state.tier === "u50" && item.tier === "stretch") return false;
  if (state.tier !== "u50" && state.tier !== "all" && item.tier !== state.tier) return false;
  if (state.cat !== "all" && item.category !== state.cat) return false;
  if (!state.query) return true;
  const haystack = [
    item.name, item.note, item.categoryLabel, item.price,
    ...item.specs.map((s) => `${s.label} ${s.value}`),
  ].join(" ").toLowerCase();
  return haystack.includes(state.query);
}

function buildGiftCard(item) {
  const card = el("article", "gift-card");
  const top = el("div", "card-top");
  top.append(
    el("span", "cat-tag", item.categoryLabel),
    el("span", `price-tag tier-${item.tier}`, item.price),
  );

  const title = el("h3", "card-title", item.name);
  const note = el("p", "card-note", item.note);

  const box = el("div", "option-box");
  for (const spec of item.specs) {
    const row = el("div", "opt-row");
    row.append(el("span", "opt-label", `${spec.label}:`), el("span", "opt-val", spec.value));
    box.appendChild(row);
  }

  const actions = el("div", "card-actions");
  const link = el("a", "card-link", "View Item ↗");
  link.href = item.url;
  link.target = "_blank";
  link.rel = "noopener";

  const copyBtn = el("button", "copy-btn", "Copy Spec");
  copyBtn.type = "button";
  const summary = `${item.name} (${item.price}) — ${item.specs.map((s) => `${s.label}: ${s.value}`).join(" | ")}`;
  copyBtn.addEventListener("click", () => copyText(summary, copyBtn, "Copy Spec"));

  actions.append(link, copyBtn);
  card.append(top, title, note, box, actions);
  return card;
}

function renderGifts() {
  const grid = document.getElementById("gift-grid");
  const empty = document.getElementById("empty-state");
  const count = document.getElementById("gift-count");
  if (!grid || !state.data) return;

  const filtered = state.data.items.filter(matchesFilter);
  grid.replaceChildren(...filtered.map(buildGiftCard));
  if (empty) empty.hidden = filtered.length > 0;
  if (count) count.textContent = `${filtered.length} of ${state.data.items.length} items shown`;
}

function renderBigTicket() {
  const grid = document.getElementById("big-ticket-grid");
  if (!grid || !state.data) return;
  const groups = state.data.bigTicket.map((grp) => {
    const card = el("div", "bt-group");
    card.appendChild(el("h3", "", grp.title));
    const ul = el("ul", "bt-list");
    for (const item of grp.items) {
      const li = el("li", "bt-item");
      const left = el("div");
      const a = el("a", "", item.name);
      a.href = item.url;
      a.target = "_blank";
      a.rel = "noopener";
      left.append(a, el("span", "bt-note", item.note));
      li.append(left, el("span", "bt-price", item.price));
      ul.appendChild(li);
    }
    card.appendChild(ul);
    return card;
  });
  grid.replaceChildren(...groups);
}

function wireControls() {
  for (const btn of document.querySelectorAll(".swatch")) {
    btn.addEventListener("click", () => applyTheme(btn.dataset.theme));
  }
  for (const tab of document.querySelectorAll(".term-tab")) {
    tab.addEventListener("click", () => renderProfileTab(tab.dataset.tab));
  }
  const copyProfile = document.getElementById("copy-profile-btn");
  if (copyProfile) {
    copyProfile.addEventListener("click", () => {
      if (!state.data) return;
      const lines = (state.data.profile[state.tab] || []).map((r) => `${r.key}: ${r.val}`).join("\n");
      copyText(lines, copyProfile, "Copy");
    });
  }
  for (const btn of document.querySelectorAll("[data-tier]")) {
    btn.addEventListener("click", () => {
      state.tier = btn.dataset.tier;
      for (const b of document.querySelectorAll("[data-tier]")) b.classList.toggle("active", b === btn);
      renderGifts();
    });
  }
  for (const btn of document.querySelectorAll("[data-cat]")) {
    btn.addEventListener("click", () => {
      state.cat = btn.dataset.cat;
      for (const b of document.querySelectorAll("[data-cat]")) b.classList.toggle("active", b === btn);
      renderGifts();
    });
  }
  const search = document.getElementById("gift-search");
  if (search) {
    search.addEventListener("input", () => {
      state.query = search.value.trim().toLowerCase();
      renderGifts();
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  try { applyTheme(localStorage.getItem(STORAGE_KEY) || "holly"); } catch (e) { applyTheme("holly"); }
  wireControls();
  fetch("data/items.json")
    .then((r) => r.json())
    .then((data) => {
      state.data = data;
      const statU50 = document.getElementById("stat-u50");
      if (statU50) statU50.textContent = String(data.items.filter((i) => i.tier !== "stretch").length);
      renderProfileTab("sizing");
      renderGifts();
      renderBigTicket();
    })
    .catch(() => {
      const count = document.getElementById("gift-count");
      if (count) count.textContent = "Failed to load items.json";
    });
});
