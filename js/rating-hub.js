let allItems = [];
let typeFilter = "ALL";
let statusFilter = "ALL";
let query = "";
let view = "list";

const STATUS_LABEL = {
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  BACKLOG: "Backlog",
  PLAN_TO_WATCH: "Plan to Watch",
};

async function init() {
  renderNavbar("hub");
  await applyTheme();

  const [user, items] = await Promise.all([fetchMe(), fetch("/api/library").then((r) => r.json())]);
  allItems = items;

  renderTypePills();
  renderStatusTabs();
  renderAll();

  document.getElementById("search-input").addEventListener("input", (e) => {
    query = e.target.value;
    renderAll();
  });
  document.querySelectorAll("#view-toggle button").forEach((btn) => {
    btn.addEventListener("click", () => {
      view = btn.dataset.view;
      document.querySelectorAll("#view-toggle button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderAll();
    });
  });

  const activeCount = allItems.filter((i) => i.status === "IN_PROGRESS").length;
  const completedCount = allItems.filter((i) => i.status === "COMPLETED").length;
  renderUserDock(user, activeCount, completedCount);

  if (new URLSearchParams(location.search).get("add") === "1") {
    openAddModal();
  }
}

function renderTypePills() {
  const el = document.getElementById("type-pills");
  const types = ["ALL", "ANIME", "MANGA", "MANHWA"];
  el.innerHTML = types
    .map((t) => `<button class="type-pill ${t === typeFilter ? "active" : ""}" data-type="${t}">${t === "ALL" ? "All Types" : titleCase(t)}</button>`)
    .join("");
  el.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      typeFilter = btn.dataset.type;
      renderTypePills();
      renderAll();
    });
  });
}

function renderStatusTabs() {
  const el = document.getElementById("status-tabs");
  const statuses = ["ALL", "IN_PROGRESS", "COMPLETED", "BACKLOG"];
  el.innerHTML = statuses
    .map((s) => `<button class="status-tab ${s === statusFilter ? "active" : ""}" data-status="${s}">${s === "ALL" ? "All" : STATUS_LABEL[s]}</button>`)
    .join("");
  el.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      statusFilter = btn.dataset.status;
      renderStatusTabs();
      renderAll();
    });
  });
}

function getFiltered() {
  return allItems.filter((item) => {
    if (typeFilter !== "ALL" && item.type !== typeFilter) return false;
    if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
    if (query && !item.title.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });
}

function renderAll() {
  const filtered = getFiltered();
  document.getElementById("entry-count").textContent = `(${filtered.length} entries)`;
  const container = document.getElementById("library-container");

  if (!filtered.length) {
    container.innerHTML = `<div class="empty-state">No entries found matching your query.</div>`;
    return;
  }

  container.innerHTML = view === "list" ? renderListView(filtered) : renderGridView(filtered);
  attachStepperHandlers();
}

function renderListView(items) {
  return `<div class="list-view">${items
    .map(
      (item) => `
      <div class="list-row">
        <div class="list-poster">${item.posterUrl ? `<img src="${item.posterUrl}" alt="">` : ""}</div>
        <a class="list-info" href="/entry.html?mediaId=${item.mediaId}">
          <div class="list-title-row">
            <span class="list-title">${escapeHtml(item.title)}</span>
            <span class="type-badge">${titleCase(item.type)}</span>
          </div>
          <p class="list-sub">${item.globalRating != null ? `★ ${item.globalRating} · ` : ""}${STATUS_LABEL[item.status]}</p>
        </a>
        ${stepperHtml(item)}
      </div>`
    )
    .join("")}</div>`;
}

function renderGridView(items) {
  return `<div class="grid-view">${items
    .map(
      (item) => `
      <div class="grid-card">
        <a class="grid-poster" href="/entry.html?mediaId=${item.mediaId}">
          ${item.posterUrl ? `<img src="${item.posterUrl}" alt="">` : ""}
          ${item.globalRating != null ? `<span class="grid-rating">★ ${item.globalRating}</span>` : ""}
          <span class="grid-type">${titleCase(item.type)}</span>
        </a>
        <div class="grid-body">
          <p class="grid-title">${escapeHtml(item.title)}</p>
          ${stepperHtml(item)}
        </div>
      </div>`
    )
    .join("")}</div>`;
}

function stepperHtml(item) {
  return `
    <div class="progress-stepper" data-media-id="${item.mediaId}">
      <span class="progress-count">${item.progress} / ${item.totalUnits ?? "?"}</span>
      <div class="stepper-btns">
        <button class="step-minus" data-delta="-1">−</button>
        <button class="step-plus" data-delta="1">+</button>
      </div>
    </div>`;
}

function attachStepperHandlers() {
  document.querySelectorAll(".progress-stepper button").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.preventDefault();
      const wrapper = btn.closest(".progress-stepper");
      const mediaId = wrapper.dataset.mediaId;
      const delta = Number(btn.dataset.delta);
      const item = allItems.find((i) => i.mediaId === mediaId);
      if (!item) return;
      const max = item.totalUnits ?? Infinity;
      const next = Math.max(0, Math.min(max, item.progress + delta));
      if (next === item.progress) return;
      item.progress = next;
      renderAll();
      await fetch(`/api/library/${mediaId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ progress: next }),
      });
    });
  });
}

// --- Add Media Modal ---
function openAddModal() {
  const root = document.getElementById("modal-root");
  root.innerHTML = `
    <div class="modal-overlay" id="modal-overlay">
      <div class="modal-box glow-border">
        <div class="modal-header">
          <h2>Add Custom Media</h2>
          <button class="close-btn" id="close-modal">✕</button>
        </div>
        <div class="type-select-grid" id="add-type-select">
          <button data-type="ANIME" class="active">Anime</button>
          <button data-type="MANGA">Manga</button>
          <button data-type="MANHWA">Manhwa</button>
        </div>
        <div class="tab-toggle">
          <button id="tab-search" class="active">Search AniList</button>
          <span>|</span>
          <button id="tab-manual">Enter manually</button>
        </div>
        <div id="search-pane">
          <div style="display:flex; gap:8px; margin-bottom: 10px;">
            <input class="form-input" id="anilist-query" placeholder="Search a title…" style="margin-bottom:0;">
            <button class="btn-gradient" id="run-search" style="padding:9px 16px;">Search</button>
          </div>
          <div id="search-results"></div>
        </div>
        <div id="manual-pane" style="display:none;">
          <input class="form-input" id="manual-title" placeholder="Title *">
          <div class="form-row">
            <input class="form-input" id="manual-total" placeholder="Total Ep / Chapters">
            <input class="form-input" id="manual-rating" placeholder="Global Rating (1-10)">
          </div>
          <textarea class="form-textarea" id="manual-synopsis" rows="3" placeholder="Brief summary…"></textarea>
          <button class="btn-gradient" id="manual-add" style="width:100%; justify-content:center;">Add To Library</button>
        </div>
      </div>
    </div>`;

  let addType = "ANIME";
  document.querySelectorAll("#add-type-select button").forEach((btn) => {
    btn.addEventListener("click", () => {
      addType = btn.dataset.type;
      document.querySelectorAll("#add-type-select button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
    });
  });

  document.getElementById("close-modal").addEventListener("click", closeAddModal);
  document.getElementById("modal-overlay").addEventListener("click", (e) => {
    if (e.target.id === "modal-overlay") closeAddModal();
  });

  document.getElementById("tab-search").addEventListener("click", () => {
    document.getElementById("search-pane").style.display = "block";
    document.getElementById("manual-pane").style.display = "none";
    document.getElementById("tab-search").classList.add("active");
    document.getElementById("tab-manual").classList.remove("active");
  });
  document.getElementById("tab-manual").addEventListener("click", () => {
    document.getElementById("search-pane").style.display = "none";
    document.getElementById("manual-pane").style.display = "block";
    document.getElementById("tab-manual").classList.add("active");
    document.getElementById("tab-search").classList.remove("active");
  });

  async function runSearch() {
    const q = document.getElementById("anilist-query").value.trim();
    if (!q) return;
    const anilistType = addType === "ANIME" ? "ANIME" : "MANGA";
    const data = await fetch(`/api/anilist-search?q=${encodeURIComponent(q)}&type=${anilistType}`).then((r) => r.json());
    const resultsEl = document.getElementById("search-results");
    resultsEl.innerHTML = (data.results || [])
      .map(
        (r, i) => `
        <button class="search-result-row" data-idx="${i}">
          <div class="search-result-poster">${r.posterUrl ? `<img src="${r.posterUrl}" alt="">` : ""}</div>
          <div style="min-width:0;">
            <p style="margin:0; font-weight:600; font-size:0.9rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(r.title)}</p>
            <p style="margin:2px 0 0; font-size:12px; color:rgba(255,255,255,0.5);">${r.totalUnits ? r.totalUnits + " units" : "Ongoing"}${r.globalRating ? " · ★ " + r.globalRating : ""}</p>
          </div>
        </button>`
      )
      .join("");
    resultsEl.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const result = data.results[Number(btn.dataset.idx)];
        await fetch("/api/library", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...result, type: addType }),
        });
        closeAddModal();
        location.reload();
      });
    });
  }
  document.getElementById("run-search").addEventListener("click", runSearch);
  document.getElementById("anilist-query").addEventListener("keydown", (e) => {
    if (e.key === "Enter") runSearch();
  });

  document.getElementById("manual-add").addEventListener("click", async () => {
    const title = document.getElementById("manual-title").value.trim();
    if (!title) return;
    const totalUnits = document.getElementById("manual-total").value;
    const globalRating = document.getElementById("manual-rating").value;
    const synopsis = document.getElementById("manual-synopsis").value;
    await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        type: addType,
        totalUnits: totalUnits ? Number(totalUnits) : null,
        globalRating: globalRating ? Number(globalRating) : null,
        synopsis: synopsis || null,
      }),
    });
    closeAddModal();
    location.reload();
  });
}

function closeAddModal() {
  document.getElementById("modal-root").innerHTML = "";
  history.replaceState(null, "", "/rating-hub.html");
}

init();
