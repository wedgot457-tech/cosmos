// Shared across every page: applies live theme colors, loads the current
// anonymous user, and renders the navbar + floating user dock.
function deviceId() {
  try {
    let id = localStorage.getItem("cosmos_device_id");
    if (!id) { id = crypto.randomUUID(); localStorage.setItem("cosmos_device_id", id); }
    return id;
  } catch { return ""; }
}

async function applyTheme() {
  try {
    const theme = await (await fetch("/api/admin/theme")).json();
    const root = document.documentElement;
    root.style.setProperty("--color-base", theme.colorBase);
    root.style.setProperty("--color-surface", theme.colorSurface);
    root.style.setProperty("--accent-primary", theme.colorAccentPrimary);
    root.style.setProperty("--accent-secondary", theme.colorAccentSecondary);
    root.style.setProperty("--accent-tertiary", theme.colorAccentTertiary);
    const family = String(theme.fontFamily || "").replace(/["\\;]/g, "");
    const url = String(theme.fontUrl || "").replace(/["<>]/g, "");
    let fontLink = document.getElementById("cosmos-font-stylesheet");
    if (/\.css(?:[?#]|$)/i.test(url)) { if (!fontLink) { fontLink = document.createElement("link"); fontLink.id = "cosmos-font-stylesheet"; fontLink.rel = "stylesheet"; document.head.append(fontLink); } fontLink.href = url; } else if (fontLink) fontLink.remove();
    const format = /\.woff2(?:[?#]|$)/i.test(url) ? "woff2" : /\.woff(?:[?#]|$)/i.test(url) ? "woff" : /\.ttf(?:[?#]|$)/i.test(url) ? "truetype" : "opentype";
    let custom = document.getElementById("cosmos-custom-font");
    if (!custom) { custom = document.createElement("style"); custom.id = "cosmos-custom-font"; document.head.append(custom); }
    const fileFont = url && !/\.css(?:[?#]|$)/i.test(url);
    custom.textContent = (fileFont ? `@font-face{font-family:COSMOSCustom;src:url("${url}") format("${format}")}` : "") + `body{font-family:${fileFont ? "COSMOSCustom," : ""}${family ? `"${family}",` : ""}system-ui,sans-serif}`;
    return theme;
  } catch {
    return null;
  }
}

async function fetchMe() {
  const res = await fetch("/api/me", { headers: { "X-Cosmos-Device": deviceId() } });
  return res.json();
}

function renderNavbar(activePage) {
  const el = document.getElementById("navbar");
  if (!el) return;
  el.innerHTML = `
    <div class="navbar-inner">
      <div class="brand">
        <div class="logo glow-border">⚙️</div>
        <span class="brand-name">COS<span class="gradient-text">MOS</span></span>
        <span class="version-badge">V1.0 CYBERVAULT</span>
      </div>
      <div class="nav-pills">
        <a class="nav-pill ${activePage === "home" ? "active glow-border" : ""}" href="/index.html">Home Portal</a>
        <a class="nav-pill ${activePage === "hub" ? "active glow-border" : ""}" href="/rating-hub.html">Rating Hub</a>
      </div>
      <a class="btn-gradient btn-add" href="/rating-hub.html?add=1">+ Add Entry</a>
    </div>
  `;
}

function renderUserDock(user, activeCount, completedCount) {
  const el = document.getElementById("user-dock");
  if (!el || !user) return;
  el.innerHTML = `
    <div class="user-dock glow-border">
      <div class="dock-left">
        <div class="dock-avatar">
          ${user.avatarUrl ? `<img src="${user.avatarUrl}" alt="">` : ""}
          <span class="dock-status"></span>
        </div>
        <div>
          <div class="dock-name">${escapeHtml(user.username)} <span class="dock-level">LVL ${user.level}</span></div>
          <p class="dock-sub">${activeCount} Active | ${completedCount} Completed</p>
        </div>
      </div>
      <div class="dock-right">
        <a class="dock-icon" href="/index.html" title="Home Portal">🏠</a>
        <a class="dock-icon" href="/rating-hub.html" title="Rating Hub">⭐</a>
        <a class="dock-icon active" href="/profile.html" title="Profile">⚙️</a>
      </div>
    </div>
  `;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

function timeAgo(iso) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const hours = Math.round(diffMs / 3_600_000);
  if (hours < 1) return "Just now";
  if (hours < 24) return `${hours} HOUR${hours === 1 ? "" : "S"} AGO`;
  const days = Math.round(hours / 24);
  return `${days} DAY${days === 1 ? "" : "S"} AGO`;
}

function titleCase(s) {
  return s ? s.charAt(0) + s.slice(1).toLowerCase() : "";
}
