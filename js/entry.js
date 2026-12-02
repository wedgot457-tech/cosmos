const mediaId = new URLSearchParams(location.search).get("mediaId");

async function init() {
  renderNavbar("hub");
  await applyTheme();

  const [user, library] = await Promise.all([fetchMe(), fetch("/api/library").then((r) => r.json())]);
  const entry = library.find((e) => e.mediaId === mediaId);

  if (!entry) {
    document.getElementById("entry-header").innerHTML = `<p>Entry not found in your library.</p>`;
    return;
  }

  document.getElementById("entry-header").innerHTML = `
    <div style="width:96px; height:128px; flex-shrink:0; border-radius:8px; overflow:hidden; background:rgba(255,255,255,0.05);">
      ${entry.posterUrl ? `<img src="${entry.posterUrl}" style="width:100%;height:100%;object-fit:cover;">` : ""}
    </div>
    <div>
      <span style="font-family:monospace; font-size:12px; color:var(--accent-primary);">${entry.type}</span>
      <h1 style="margin:2px 0; font-size:1.5rem;">${escapeHtml(entry.title)}</h1>
      ${entry.globalRating != null ? `<p style="color:#facc15; font-size:0.9rem; margin:4px 0;">★ Global Rating: ${entry.globalRating}</p>` : ""}
      <p style="color:rgba(255,255,255,0.6); font-size:0.9rem;">${escapeHtml(entry.synopsis) || "No synopsis provided."}</p>
    </div>`;

  renderEditor(entry);
  renderComments();

  const activeCount = library.filter((i) => i.status === "IN_PROGRESS").length;
  const completedCount = library.filter((i) => i.status === "COMPLETED").length;
  renderUserDock(user, activeCount, completedCount);
}

function renderEditor(entry) {
  const el = document.getElementById("entry-editor");
  el.innerHTML = `
    <div class="form-row">
      <div>
        <label class="form-label">Progress Counter</label>
        <input class="form-input" type="number" id="edit-progress" value="${entry.progress}" min="0" ${entry.totalUnits ? `max="${entry.totalUnits}"` : ""}>
      </div>
      <div>
        <label class="form-label">Status</label>
        <select class="form-select" id="edit-status">
          <option value="PLAN_TO_WATCH" ${entry.status === "PLAN_TO_WATCH" ? "selected" : ""}>Plan to Watch</option>
          <option value="IN_PROGRESS" ${entry.status === "IN_PROGRESS" ? "selected" : ""}>In Progress</option>
          <option value="COMPLETED" ${entry.status === "COMPLETED" ? "selected" : ""}>Completed</option>
          <option value="BACKLOG" ${entry.status === "BACKLOG" ? "selected" : ""}>Backlog</option>
        </select>
      </div>
    </div>
    <label class="form-label">Personal Score: <span id="score-display" style="color:var(--accent-primary);">★ ${(entry.personalScore ?? 5).toFixed(1)}</span></label>
    <input type="range" id="edit-score" min="0" max="10" step="0.1" value="${entry.personalScore ?? 5}" style="width:100%; margin-bottom:16px;">
    <button class="btn-gradient" id="save-progress" style="width:100%; justify-content:center;">Save Progress</button>
    <p id="save-confirm" style="text-align:center; color:#34d399; font-size:0.9rem; margin-top:8px; display:none;">Saved!</p>
  `;

  document.getElementById("edit-score").addEventListener("input", (e) => {
    document.getElementById("score-display").textContent = `★ ${Number(e.target.value).toFixed(1)}`;
  });

  document.getElementById("save-progress").addEventListener("click", async () => {
    const progress = Number(document.getElementById("edit-progress").value);
    const status = document.getElementById("edit-status").value;
    const personalScore = Number(document.getElementById("edit-score").value);
    await fetch(`/api/library/${mediaId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ progress, status, personalScore }),
    });
    document.getElementById("save-confirm").style.display = "block";
  });
}

async function renderComments() {
  const el = document.getElementById("comments-section");
  el.innerHTML = `<h2 style="font-size:1.1rem;">Comments</h2><div id="comments-list"></div>
    <div style="display:flex; gap:8px; margin-top:10px;">
      <input class="form-input" id="comment-input" placeholder="Add a comment…" style="margin-bottom:0;">
      <button class="btn-gradient" id="comment-post" style="padding:9px 16px;">Post</button>
    </div>
    <p id="comment-error" style="color:var(--accent-secondary); font-size:0.85rem; margin-top:8px;"></p>`;

  async function loadComments() {
    const comments = await fetch(`/api/comments?mediaId=${mediaId}`).then((r) => r.json());
    const listEl = document.getElementById("comments-list");
    listEl.innerHTML = comments.length
      ? comments
          .map(
            (c) => `
        <div class="comment-box">
          <div class="comment-head">
            <div class="comment-avatar">${c.avatarUrl ? `<img src="${c.avatarUrl}">` : ""}</div>
            <span class="comment-name">${escapeHtml(c.username)}</span>
            <span class="comment-time">${new Date(c.createdAt).toLocaleString()}</span>
          </div>
          <p style="margin:0; font-size:0.9rem; color:rgba(255,255,255,0.8);">${escapeHtml(c.body)}</p>
        </div>`
          )
          .join("")
      : `<p style="font-size:0.9rem; color:rgba(255,255,255,0.5);">No comments yet — be the first.</p>`;
  }

  await loadComments();

  async function post() {
    const input = document.getElementById("comment-input");
    const body = input.value.trim();
    if (!body) return;
    const res = await fetch("/api/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mediaId, body }),
    });
    if (!res.ok) {
      const data = await res.json();
      document.getElementById("comment-error").textContent = data.error || "Could not post comment";
      return;
    }
    document.getElementById("comment-error").textContent = "";
    input.value = "";
    loadComments();
  }
  document.getElementById("comment-post").addEventListener("click", post);
  document.getElementById("comment-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") post();
  });
}

init();
