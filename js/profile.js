function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function init() {
  renderNavbar("hub");
  await applyTheme();
  const user = await fetchMe();

  document.getElementById("profile-form").innerHTML = `
    <div style="display:flex; align-items:center; gap:16px; margin-bottom:20px;">
      <div style="width:80px; height:80px; border-radius:999px; overflow:hidden; background:rgba(255,255,255,0.1);" id="avatar-preview">
        ${user.avatarUrl ? `<img src="${user.avatarUrl}" style="width:100%;height:100%;object-fit:cover;">` : ""}
      </div>
      <label class="plain-btn" style="cursor:pointer;">
        <span id="avatar-label">Upload new picture</span>
        <input type="file" accept="image/*" id="avatar-input" style="display:none;">
      </label>
    </div>
    <label class="form-label">Username</label>
    <input class="form-input" id="username-input" value="${escapeHtml(user.username)}">
    <p id="username-error" style="color:var(--accent-secondary); font-size:0.85rem;"></p>
    <div class="admin-card" style="margin-bottom:16px;">
      <span class="dock-level">LVL ${user.level}</span>
    </div>
    <button class="btn-gradient" id="save-profile" style="width:100%; justify-content:center;">Save Profile</button>
    <p id="save-confirm" style="text-align:center; color:#34d399; font-size:0.9rem; margin-top:8px; display:none;">Saved!</p>
  `;

  document.getElementById("avatar-input").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    document.getElementById("avatar-label").textContent = "Uploading…";
    const dataBase64 = await fileToBase64(file);
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "avatar", filename: file.name, contentType: file.type, dataBase64 }),
    });
    document.getElementById("avatar-label").textContent = "Upload new picture";
    if (res.ok) {
      const data = await res.json();
      document.getElementById("avatar-preview").innerHTML = `<img src="${data.url}" style="width:100%;height:100%;object-fit:cover;">`;
    }
  });

  document.getElementById("save-profile").addEventListener("click", async () => {
    const username = document.getElementById("username-input").value;
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username }),
    });
    if (!res.ok) {
      const data = await res.json();
      document.getElementById("username-error").textContent = data.error || "Could not save";
      return;
    }
    document.getElementById("username-error").textContent = "";
    document.getElementById("save-confirm").style.display = "block";
  });

  renderUserDock(user, 0, 0);
}

init();
