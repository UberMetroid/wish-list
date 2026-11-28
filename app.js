const THEMES = {
  holly: ["#e5484d", "229, 72, 77", "#ffffff"],
  pine: ["#2ec27e", "46, 194, 126", "#05110a"],
  gold: ["#f0b429", "240, 180, 41", "#120d02"],
  frost: ["#6ad7e1", "106, 215, 225", "#041013"],
};

const STORAGE_KEY = "ubermetroid_wishlist_xmas_accent";
const TAB_NOTES = {
  sizing: "5'11\", 215 lbs — Large (L) tops & Large (L) bottoms (clean no-pocket tees).",
  prefs: "AI-connectable robots/ESP32/Pi, 8BitDo, Mack Weldon, ARCTIC, 2024 WRX TR.",
  cards: "Any amount helps toward Mack Weldon, AI/robot hardware, BBQ, or Steam.",
};

const state = { data: null, tier: "u50", cat: "all", query: "", tab: "sizing" };

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function safeUrl(u) {
  return typeof u === "string" && u.startsWith("https://") ? u : "#";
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

function matchesIdeaFilter(item) {
  if (state.tier === "u50" && item.tier === "stretch") return false;
  if (state.tier !== "u50" && item.tier !== state.tier) return false;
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
  return card;
}

function renderMyPicks() {
  const grid = document.getElementById("mine-grid");
  const count = document.getElementById("mine-count");
  if (!grid || !state.data) return;
  const mine = state.data.items.filter((i) => i.source === "mine");
  grid.replaceChildren(...mine.map(buildGiftCard));
  if (count) count.textContent = `${mine.length} direct picks`;
}

function renderIdeas() {
  const grid = document.getElementById("gift-grid");
  const empty = document.getElementById("empty-state");
  const count = document.getElementById("gift-count");
  if (!grid || !state.data) return;
  const ideas = state.data.items.filter((i) => i.source !== "mine");
  const filtered = ideas.filter(matchesIdeaFilter);
  grid.replaceChildren(...filtered.map(buildGiftCard));
  if (empty) empty.hidden = filtered.length > 0;
  if (count) count.textContent = `${filtered.length} of ${ideas.length} ideas shown`;
}

function renderBigTicket() {
  const grid = document.getElementById("big-ticket-grid");
  const btTitle = document.getElementById("bt-title");
  if (!grid || !state.data) return;
  let total = 0;
  const groups = state.data.bigTicket.map((grp) => {
    total += grp.items.length;
    const card = el("div", "bt-group");
    card.appendChild(el("h3", "", grp.title));
    const ul = el("ul", "bt-list");
    for (const item of grp.items) {
      const li = el("li", "bt-item");
      const left = el("div");
      const a = el("a", "", item.name);
      Object.assign(a, { href: safeUrl(item.url), target: "_blank", rel: "noopener noreferrer" });
      left.append(a, el("span", "bt-note", item.note));
      li.append(left, el("span", "bt-price", item.price));
      ul.appendChild(li);
    }
    card.appendChild(ul);
    return card;
  });
  if (btTitle) btTitle.textContent = `Long-Term / Big-Ticket Wishlist (${total} items)`;
  grid.replaceChildren(...groups);
}

function syncButtonGroup(selector, activeVal, attr) {
  for (const b of document.querySelectorAll(selector)) {
    const match = b.dataset[attr] === activeVal;
    b.classList.toggle("active", match);
    b.setAttribute("aria-pressed", String(match));
  }
}

function wireControls() {
  for (const btn of document.querySelectorAll(".swatch")) btn.addEventListener("click", () => applyTheme(btn.dataset.theme));
  for (const tab of document.querySelectorAll(".term-tab")) tab.addEventListener("click", () => renderProfileTab(tab.dataset.tab));
  const copyProfile = document.getElementById("copy-profile-btn");
  if (copyProfile) {
    copyProfile.addEventListener("click", () => {
      if (!state.data) return;
      copyText((state.data.profile[state.tab] || []).map((r) => `${r.key}: ${r.val}`).join("\n"), copyProfile, "Copy");
    });
  }
  for (const btn of document.querySelectorAll("[data-tier]")) {
    btn.addEventListener("click", () => { state.tier = btn.dataset.tier; syncButtonGroup("[data-tier]", state.tier, "tier"); renderIdeas(); });
  }
  for (const btn of document.querySelectorAll("[data-cat]")) {
    btn.addEventListener("click", () => { state.cat = btn.dataset.cat; syncButtonGroup("[data-cat]", state.cat, "cat"); renderIdeas(); });
  }
  const search = document.getElementById("gift-search");
  if (search) search.addEventListener("input", () => { state.query = search.value.trim().toLowerCase(); renderIdeas(); });
  const reset = document.getElementById("reset-filters-btn");
  if (reset) {
    reset.addEventListener("click", () => {
      state.tier = "u50"; state.cat = "all"; state.query = "";
      if (search) search.value = "";
      syncButtonGroup("[data-tier]", "u50", "tier");
      syncButtonGroup("[data-cat]", "all", "cat");
      renderIdeas();
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  try { applyTheme(localStorage.getItem(STORAGE_KEY) || "holly"); } catch (e) { applyTheme("holly"); }
  wireControls();
  fetch("data/items.json", { cache: "no-cache" })
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then((data) => {
      state.data = data;
      const mine = data.items.filter((i) => i.source === "mine");
      const ideas = data.items.filter((i) => i.source !== "mine");
      const statMine = document.getElementById("stat-mine");
      const statIdeas = document.getElementById("stat-ideas");
      if (statMine) statMine.textContent = String(mine.length);
      if (statIdeas) statIdeas.textContent = String(ideas.length);
      renderProfileTab("sizing");
      renderMyPicks();
      renderIdeas();
      renderBigTicket();
    })
    .catch(() => { const c = document.getElementById("gift-count"); if (c) c.textContent = "Failed to load items.json"; });
});
