(() => {
  const isLocal = location.hostname === "127.0.0.1" || location.hostname === "localhost";
  if (!isLocal) return;

  const undoStack = [];

  async function postJson(path, payload) {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  function updateUndoBtn() {
    const btn = document.getElementById("undo-remove-btn");
    if (!btn) return;
    btn.disabled = undoStack.length === 0;
    btn.textContent = undoStack.length ? `Undo Remove (${undoStack.length})` : "Undo Remove";
  }

  function mountCurationBar() {
    const main = document.querySelector("main");
    if (!main || document.getElementById("curation-bar")) return;
    const bar = document.createElement("div");
    bar.id = "curation-bar";
    bar.className = "curation-bar wrap";

    const info = document.createElement("span");
    info.className = "curation-info";
    info.textContent = "LOCAL CURATION MODE · http://127.0.0.1:4444 · Changes save directly to data/items.json";

    const undoBtn = document.createElement("button");
    undoBtn.id = "undo-remove-btn";
    undoBtn.type = "button";
    undoBtn.className = "copy-btn";
    undoBtn.disabled = true;
    undoBtn.textContent = "Undo Remove";
    undoBtn.addEventListener("click", async () => {
      const entry = undoStack.pop();
      if (!entry) return;
      updateUndoBtn();
      try {
        await postJson("/api/restore", entry);
        const st = window.WISHLIST_STATE;
        if (st && st.data) {
          const idx = Math.max(0, Math.min(entry.index, st.data.items.length));
          if (!st.data.items.some((x) => x.id === entry.item.id)) {
            st.data.items.splice(idx, 0, entry.item);
          }
          if (window.WISHLIST_REFRESH) window.WISHLIST_REFRESH();
        }
      } catch (err) {
        undoStack.push(entry);
        updateUndoBtn();
        alert(`Restore failed: ${err.message}`);
      }
    });

    bar.append(info, undoBtn);
    main.prepend(bar);
  }

  function attachControls(card, item, onMutate) {
    const row = document.createElement("div");
    row.className = "local-actions";

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "copy-btn btn-promote";
    toggleBtn.textContent = item.source === "mine" ? "↓ Move to Ideas" : "★ My Pick";
    toggleBtn.addEventListener("click", async () => {
      toggleBtn.disabled = true;
      try {
        const res = await postJson("/api/toggle-source", { id: item.id });
        item.source = res.source;
        onMutate();
      } catch (err) {
        toggleBtn.disabled = false;
        alert(`Update failed: ${err.message}`);
      }
    });

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "copy-btn btn-remove";
    removeBtn.textContent = "✕ Remove";
    removeBtn.addEventListener("click", async () => {
      removeBtn.disabled = true;
      try {
        const res = await postJson("/api/remove", { id: item.id });
        undoStack.push({ item: res.removed, index: res.index });
        updateUndoBtn();
        const st = window.WISHLIST_STATE;
        if (st && st.data) {
          st.data.items = st.data.items.filter((x) => x.id !== item.id);
        }
        onMutate();
      } catch (err) {
        removeBtn.disabled = false;
        alert(`Remove failed: ${err.message}`);
      }
    });

    row.append(toggleBtn, removeBtn);
    card.appendChild(row);
  }

  document.addEventListener("DOMContentLoaded", mountCurationBar);
  window.LOCAL_CURATION = { attachControls };
})();
