const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

async function init() {
  await applyTheme();
  const { isAdmin } = await fetch("/api/admin/session").then((r) => r.json());
  if (isAdmin) {
    showDashboard();
  } else {
    showLogin();
  }
}

function showLogin() {
  document.getElementById("login-view").style.display = "block";
  document.getElementById("dashboard-view").style.display = "none";
  document.getElementById("login-view").innerHTML = `
    <div class="admin-login-box glow-border">
      <h1 style="margin:0 0 4px; font-size:1.1rem;">Admin Access</h1>
      <p style="color:rgba(255,255,255,0.5); margin:0 0 18px; font-size:0.9rem;">This panel is private — enter the admin password to continue.</p>
      <label class="form-label">Password</label>
      <input class="form-input" type="password" id="admin-password">
      <p id="login-error" style="color:var(--accent-secondary); font-size:0.85rem;"></p>
      <button class="btn-gradient" id="login-btn" style="width:100%; justify-content:center;">Enter Admin Panel</button>
    </div>`;

  document.getElementById("login-btn").addEventListener("click", async () => {
    const password = document.getElementById("admin-password").value;
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (!res.ok) {
      document.getElementById("login-error").textContent = "Incorrect password.";
      return;
    }
    showDashboard();
  });
}

function showDashboard() {
  document.getElementById("login-view").style.display = "none";
  document.getElementById("dashboard-view").style.display = "block";
  renderNavbar("");

  const tabs = document.querySelectorAll("#admin-tabs button");
  tabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabs.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderTab(btn.dataset.tab);
    });
  });
  renderTab("theme");
}

function renderTab(tab) {
  const el = document.getElementById("tab-content");
  if (tab === "theme") renderThemeTab(el);
  if (tab === "users") renderUsersTab(el);
  if (tab === "content") renderContentTab(el);
  if (tab === "media") renderMediaTab(el);
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// --- Theme tab ---
async function renderThemeTab(el) {
  const theme = await fetch("/api/admin/theme").then((r) => r.json());
  const fields = [
    ["colorAccentPrimary", "Primary accent (cyan)"],
    ["colorAccentSecondary", "Secondary accent (pink)"],
    ["colorAccentTertiary", "Tertiary accent (purple)"],
    ["colorBase", "Background"],
    ["colorSurface", "Card / surface background"],
  ];
  el.innerHTML = `
    ${fields
      .map(
        ([key, label]) => `
      <div class="color-row">
        <span>${label}</span>
        <div style="display:flex; align-items:center; gap:10px;">
          <input type="color" data-key="${key}" value="${theme[key]}">
          <span style="font-family:monospace; font-size:12px; color:rgba(255,255,255,0.5);">${theme[key]}</span>
        </div>
      </div>`
      )
      .join("")}
    <div class="admin-card" style="margin-bottom:16px;">
      <label class="form-label">Hero background video</label>
      <input class="form-input" id="hero-video-url" value="${theme.heroVideoUrl || ""}" placeholder="https://…/your-clip.mp4">
      <label class="plain-btn" style="cursor:pointer; display:inline-block;">
        <span id="video-upload-label">Upload video file</span>
        <input type="file" accept="video/*" id="video-upload-input" style="display:none;">
      </label>
      <p style="font-size:12px; color:rgba(255,255,255,0.4); margin-top:8px;">Choose an MP4 or WebM video from your device (up to 2 GB). Uploads go directly to the public media CDN.</p>
    </div>
    <button class="btn-gradient" id="save-theme" style="width:100%; justify-content:center;">Save Theme</button>
    <p id="theme-saved" style="text-align:center; color:#34d399; font-size:0.9rem; margin-top:8px; display:none;">Saved!</p>
  `;

  document.getElementById("video-upload-input").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    document.getElementById("video-upload-label").textContent = "Uploading…";
    try {
      const ext = String(file.name || "").match(/\.(mp4|webm)$/i)?.[1]?.toLowerCase();
      if (!ext || file.size > 2 * 1024 ** 3) throw new Error("Choose an MP4 or WebM video under 2 GB.");
      document.getElementById("video-upload-label").textContent = "Uploading… 0%";
      const data = await window.cosmosBlobUpload(file, "hero-video", null, (n) => { document.getElementById("video-upload-label").textContent = `Uploading… ${n}%`; });
      document.getElementById("hero-video-url").value = data.url;
    } catch (error) { alert(error.message || "Upload failed"); }
    document.getElementById("video-upload-label").textContent = "Upload video file";
  });

  document.getElementById("save-theme").addEventListener("click", async () => {
    const updates = { heroVideoUrl: document.getElementById("hero-video-url").value || null };
    el.querySelectorAll('input[type="color"]').forEach((input) => {
      updates[input.dataset.key] = input.value;
    });
    await fetch("/api/admin/theme", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    document.getElementById("theme-saved").style.display = "block";
    applyTheme();
  });
}

// --- Users tab ---
async function renderUsersTab(el) {
  const users = await fetch("/api/admin/users").then((r) => r.json());
  el.innerHTML = `<div class="admin-list">${users
    .map(
      (u) => `
      <div class="admin-list-row">
        <div>
          <strong>${escapeHtml(u.username)}</strong>
          ${u.isBanned ? `<span style="color:#f87171; font-size:10px; margin-left:6px;">BANNED</span>` : ""}
          <p style="margin:2px 0 0; font-size:12px; color:rgba(255,255,255,0.4);">${u.libraryCount} library entries</p>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="plain-btn" data-action="ban" data-id="${u.id}" data-banned="${u.isBanned}">${u.isBanned ? "Unban" : "Ban"}</button>
          <button class="danger-btn" data-action="delete" data-id="${u.id}">Delete</button>
        </div>
      </div>`
    )
    .join("")}</div>`;

  el.querySelectorAll('[data-action="ban"]').forEach((btn) => {
    btn.addEventListener("click", async () => {
      await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: btn.dataset.id, isBanned: btn.dataset.banned !== "true" }),
      });
      renderUsersTab(el);
    });
  });
  el.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!confirm("Permanently delete this user? This cannot be undone.")) return;
      await fetch(`/api/admin/users?userId=${btn.dataset.id}`, { method: "DELETE" });
      renderUsersTab(el);
    });
  });
}

// --- Content tab ---
async function renderContentTab(el) {
  el.innerHTML = `
    <div class="tab-toggle" id="content-sub-tabs">
      <button data-sub="news" class="active">News</button>
      <button data-sub="schedule">Schedule</button>
      <button data-sub="trivia">Trivia</button>
    </div>
    <div id="content-sub-panel"></div>`;

  const subTabs = el.querySelectorAll("#content-sub-tabs button");
  subTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      subTabs.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderContentSub(btn.dataset.sub);
    });
  });
  renderContentSub("news");
}

async function renderContentSub(type) {
  const el = document.getElementById("content-sub-panel");
  const items = await fetch(`/api/admin/content?type=${type}`).then((r) => r.json());

  let formHtml = "";
  if (type === "news") {
    formHtml = `
      <div class="form-row">
        <select class="form-select" id="news-tag"><option>ANNOUNCEMENT</option><option>BREAKING</option><option>BOX OFFICE</option></select>
        <input class="form-input" id="news-image" placeholder="Image URL (optional)">
      </div>
      <input class="form-input" id="news-headline" placeholder="Headline">
      <button class="btn-gradient" id="news-add" style="width:100%; justify-content:center;">Add News Post</button>`;
  } else if (type === "schedule") {
    formHtml = `
      <div class="form-row" style="grid-template-columns: 1fr 1fr 1fr;">
        <select class="form-select" id="sched-day">${DAYS.map((d, i) => `<option value="${i}">${d}</option>`).join("")}</select>
        <input class="form-input" id="sched-episode" placeholder="Episode #">
        <input class="form-input" id="sched-time" placeholder="22:30 JST">
      </div>
      <input class="form-input" id="sched-title" placeholder="Title">
      <button class="btn-gradient" id="sched-add" style="width:100%; justify-content:center;">Add Schedule Entry</button>`;
  } else {
    formHtml = `
      <input class="form-input" id="trivia-tag" placeholder="Tag (e.g. a show or category name)">
      <textarea class="form-textarea" id="trivia-fact" rows="3" placeholder="The trivia fact, written in your own words"></textarea>
      <button class="btn-gradient" id="trivia-add" style="width:100%; justify-content:center;">Add Trivia Fact</button>`;
  }

  el.innerHTML = `
    <div class="admin-card" style="margin-bottom:16px;">${formHtml}</div>
    <div class="admin-list">${items
      .map((item) => {
        let label = "";
        if (type === "news") label = `<span class="type-badge">${item.tag}</span> ${escapeHtml(item.headline)}`;
        if (type === "schedule") label = `${DAYS[item.dayOfWeek]} · ${escapeHtml(item.title)} · Ep ${item.episode} · ${escapeHtml(item.airTime)}`;
        if (type === "trivia") label = `<span class="type-badge">${escapeHtml(item.tag)}</span><br>${escapeHtml(item.fact)}`;
        return `<div class="admin-list-row"><span style="font-size:0.9rem;">${label}</span><button class="danger-btn" data-id="${item.id}">Delete</button></div>`;
      })
      .join("")}</div>`;

  el.querySelectorAll(".danger-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await fetch(`/api/admin/content?type=${type}&id=${btn.dataset.id}`, { method: "DELETE" });
      renderContentSub(type);
    });
  });

  if (type === "news") {
    document.getElementById("news-add").addEventListener("click", async () => {
      const headline = document.getElementById("news-headline").value.trim();
      if (!headline) return;
      await fetch("/api/admin/content?type=news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tag: document.getElementById("news-tag").value, headline, imageUrl: document.getElementById("news-image").value || null }),
      });
      renderContentSub("news");
    });
  } else if (type === "schedule") {
    document.getElementById("sched-add").addEventListener("click", async () => {
      const title = document.getElementById("sched-title").value.trim();
      const episode = document.getElementById("sched-episode").value;
      const airTime = document.getElementById("sched-time").value.trim();
      if (!title || !episode || !airTime) return;
      await fetch("/api/admin/content?type=schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayOfWeek: Number(document.getElementById("sched-day").value), title, episode: Number(episode), airTime }),
      });
      renderContentSub("schedule");
    });
  } else {
    document.getElementById("trivia-add").addEventListener("click", async () => {
      const tag = document.getElementById("trivia-tag").value.trim();
      const fact = document.getElementById("trivia-fact").value.trim();
      if (!tag || !fact) return;
      await fetch("/api/admin/content?type=trivia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tag, fact }),
      });
      renderContentSub("trivia");
    });
  }
}

// --- Media tab ---
async function renderMediaTab(el) {
  const media = await fetch("/api/admin/media").then((r) => r.json());
  el.innerHTML = `<p style="color:rgba(255,255,255,0.5); font-size:0.85rem;">Posters here are shared — changing one updates it for every user who has this title in their library.</p>
    <div class="admin-list">${media
      .map(
        (m) => `
      <div class="admin-list-row">
        <div style="display:flex; align-items:center; gap:12px;">
          <div style="width:44px; height:60px; border-radius:6px; overflow:hidden; background:rgba(255,255,255,0.05); flex-shrink:0;">
            ${m.posterUrl ? `<img src="${m.posterUrl}" style="width:100%;height:100%;object-fit:cover;">` : ""}
          </div>
          <div>
            <strong style="font-size:0.9rem;">${escapeHtml(m.title)}</strong>
            <p style="margin:2px 0 0; font-size:12px; color:rgba(255,255,255,0.4);">${m.type}</p>
          </div>
        </div>
        <label class="plain-btn" style="cursor:pointer;">
          <span data-label-for="${m.id}">Upload Poster</span>
          <input type="file" accept="image/*" data-media-id="${m.id}" class="poster-input" style="display:none;">
        </label>
      </div>`
      )
      .join("")}</div>`;

  el.querySelectorAll(".poster-input").forEach((input) => {
    input.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const label = el.querySelector(`[data-label-for="${input.dataset.mediaId}"]`);
      label.textContent = "Uploading…";
      const dataBase64 = await fileToBase64(file);
      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "poster", filename: file.name, contentType: file.type, dataBase64 }),
      });
      if (uploadRes.ok) {
        const { url } = await uploadRes.json();
        await fetch("/api/admin/media", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: input.dataset.mediaId, posterUrl: url }),
        });
        renderMediaTab(el);
      } else {
        label.textContent = "Upload Poster";
        alert("Upload failed");
      }
    });
  });
}

init();
