const TAB_NOTES = {
  sizing: "5'11\", 215 lbs — Large (L) tops & Large (L) bottoms (clean no-pocket tees).",
  prefs: "AI-connectable robots/ESP32/Pi, 8BitDo, Mack Weldon, ARCTIC, 2024 WRX TR.",
  cards: "Any amount helps toward Mack Weldon, AI/robot hardware, BBQ, or Steam.",
};

const state = { data: null, tier: "u50", sort: "random", source: "all", cat: "all", query: "", tab: "sizing", order: new Map() };
window.WISHLIST_STATE = state;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function safeUrl(u) {
  return typeof u === "string" && u.startsWith("https://") ? u : "#";
}

function shuffleOrder(items) {
  const ids = items.map((i) => i.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  state.order = new Map(ids.map((id, idx) => [id, idx]));
}

function priceValue(str) {
  const m = String(str || "").match(/[\d,]+(?:\.\d+)?/);
  return m ? parseFloat(m[0].replace(/,/g, "")) : null;
}

function sortItems(list, mode) {
  if (mode === "random") {
    return list.slice().sort((a, b) => (state.order.get(a.id) ?? 9999) - (state.order.get(b.id) ?? 9999));
  }
  return list.slice().sort((a, b) => {
    const pa = priceValue(a.price), pb = priceValue(b.price);
    if (pa === null && pb === null) return 0;
    if (pa === null) return 1;
    if (pb === null) return -1;
    return mode === "asc" ? pa - pb : pb - pa;
  });
}

function flashCopied(btn, resetLabel) {
  btn.textContent = "Copied ✓";
  setTimeout(() => { btn.textContent = resetLabel; }, 1400);
}

function copyText(text, btn, resetLabel = "Copy") {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => flashCopied(btn, resetLabel)).catch(() => {});
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  Object.assign(ta.style, { position: "fixed", opacity: "0" });
  document.body.appendChild(ta);
  ta.select();
  try { if (document.execCommand("copy")) flashCopied(btn, resetLabel); } finally { document.body.removeChild(ta); }
}

function renderProfileTab(tabKey) {
  state.tab = tabKey;
  const list = document.getElementById("spec-list");
  const note = document.getElementById("spec-note");
  if (!list || !state.data) return;
  list.replaceChildren();
  for (const row of state.data.profile[tabKey] || []) {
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

function matchesTier(item, tier) {
  if (tier === "all") return true;
  if (tier === "u50") return item.tier !== "stretch";
  return item.tier === tier;
}

function matchesFilter(item) {
  if (!matchesTier(item, state.tier)) return false;
  if (state.source !== "all" && item.source !== state.source) return false;
  if (state.cat !== "all" && item.category !== state.cat) return false;
  if (!state.query) return true;
  const haystack = [item.name, item.note, item.categoryLabel, item.price, ...item.specs.map((s) => `${s.label} ${s.value}`)].join(" ").toLowerCase();
  return haystack.includes(state.query);
}

function buildGiftCard(item) {
  const card = el("article", "gift-card");
  const top = el("div", "card-top");
  const badges = el("div", "card-badges");
  badges.append(
    item.source === "mine" ? el("span", "pick-badge", "★ MY PICK") : el("span", "idea-badge", "IDEA"),
    el("span", "cat-tag", item.categoryLabel),
  );
  top.append(badges, el("span", `price-tag tier-${item.tier}`, item.price));

  const box = el("div", "option-box");
  for (const spec of item.specs) {
    const row = el("div", "opt-row");
    row.append(el("span", "opt-label", `${spec.label}:`), el("span", "opt-val", spec.value));
    box.appendChild(row);
  }

  const actions = el("div", "card-actions");
  const link = el("a", "card-link", "View Item ↗");
  Object.assign(link, { href: safeUrl(item.url), target: "_blank", rel: "noopener noreferrer" });
  const copyBtn = el("button", "copy-btn", "Copy Spec");
  copyBtn.type = "button";
  const summary = `${item.name} (${item.price}) — ${item.specs.map((s) => `${s.label}: ${s.value}`).join(" | ")}`;
  copyBtn.addEventListener("click", () => copyText(summary, copyBtn, "Copy Spec"));

  actions.append(link, copyBtn);
  const imgUrl = safeUrl(item.image);
  if (imgUrl !== "#") {
    const media = el("a", "card-media");
    Object.assign(media, { href: safeUrl(item.url), target: "_blank", rel: "noopener noreferrer" });
    const img = el("img", "card-img");
    Object.assign(img, { src: imgUrl, alt: item.name, loading: "lazy", decoding: "async", referrerPolicy: "no-referrer" });
    img.addEventListener("error", () => media.remove());
    media.appendChild(img);
    card.appendChild(media);
  }
  card.append(top, el("h3", "card-title", item.name), el("p", "card-note", item.note), box, actions);
  if (window.LOCAL_CURATION) window.LOCAL_CURATION.attachControls(card, item, refreshAll);
  return card;
}

function refreshAll() {
  if (!state.data) return;
  const items = state.data.items;
  for (const it of items) {
    if (!state.order.has(it.id)) state.order.set(it.id, state.order.size);
  }
  const statU50 = document.getElementById("stat-u50");
  const statTotal = document.getElementById("stat-total");
  if (statU50) statU50.textContent = String(items.filter((i) => i.tier !== "stretch").length);
  if (statTotal) statTotal.textContent = String(items.length);
  renderList();
}
window.WISHLIST_REFRESH = refreshAll;

function renderList() {
  const grid = document.getElementById("gift-grid");
  const empty = document.getElementById("empty-state");
  const count = document.getElementById("gift-count");
  if (!grid || !state.data) return;
  const items = state.data.items;
  const filtered = sortItems(items.filter(matchesFilter), state.sort);
  grid.replaceChildren(...filtered.map(buildGiftCard));
  if (empty) empty.hidden = filtered.length > 0;
  if (count) count.textContent = `${filtered.length} of ${items.length} items shown`;
}

function syncButtonGroup(selector, activeVal, attr) {
  for (const b of document.querySelectorAll(selector)) {
    const match = b.dataset[attr] === activeVal;
    b.classList.toggle("active", match);
    b.setAttribute("aria-pressed", String(match));
  }
}

function wireControls() {
  for (const tab of document.querySelectorAll(".term-tab")) tab.addEventListener("click", () => renderProfileTab(tab.dataset.tab));
  const copyProfile = document.getElementById("copy-profile-btn");
  if (copyProfile) {
    copyProfile.addEventListener("click", () => {
      if (!state.data) return;
      copyText((state.data.profile[state.tab] || []).map((r) => `${r.key}: ${r.val}`).join("\n"), copyProfile, "Copy");
    });
  }
  for (const btn of document.querySelectorAll("[data-tier]")) {
    btn.addEventListener("click", () => { state.tier = btn.dataset.tier; syncButtonGroup("[data-tier]", state.tier, "tier"); renderList(); });
  }
  for (const btn of document.querySelectorAll("[data-sort]")) {
    btn.addEventListener("click", () => {
      state.sort = btn.dataset.sort;
      if (state.sort === "random" && state.data) shuffleOrder(state.data.items);
      syncButtonGroup("[data-sort]", state.sort, "sort");
      renderList();
    });
  }
  for (const btn of document.querySelectorAll("[data-source]")) {
    btn.addEventListener("click", () => { state.source = btn.dataset.source; syncButtonGroup("[data-source]", state.source, "source"); renderList(); });
  }
  for (const btn of document.querySelectorAll("[data-cat]")) {
    btn.addEventListener("click", () => { state.cat = btn.dataset.cat; syncButtonGroup("[data-cat]", state.cat, "cat"); renderList(); });
  }
  const search = document.getElementById("gift-search");
  if (search) search.addEventListener("input", () => { state.query = search.value.trim().toLowerCase(); renderList(); });
  const reset = document.getElementById("reset-filters-btn");
  if (reset) {
    reset.addEventListener("click", () => {
      state.tier = "u50"; state.sort = "random"; state.source = "all"; state.cat = "all"; state.query = "";
      if (search) search.value = "";
      if (state.data) shuffleOrder(state.data.items);
      syncButtonGroup("[data-tier]", "u50", "tier");
      syncButtonGroup("[data-sort]", "random", "sort");
      syncButtonGroup("[data-source]", "all", "source");
      syncButtonGroup("[data-cat]", "all", "cat");
      renderList();
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  wireControls();
  fetch("data/items.json", { cache: "no-cache" })
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then((data) => {
      state.data = data;
      shuffleOrder(data.items);
      renderProfileTab("sizing");
      refreshAll();
    })
    .catch(() => { const c = document.getElementById("gift-count"); if (c) c.textContent = "Failed to load items.json"; });
});
