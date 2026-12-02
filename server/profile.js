const { getBody } = require("./_lib/body");
const { getOrCreateCurrentUser } = require("./_lib/auth");
const { readJSON, writeJSON } = require("./_lib/store");
const { logActivity } = require("./_lib/activity");
const { safeMediaUrl } = require("./_lib/media-url");
const { updateCommunityProfile } = require("./_lib/community");
const { pubId } = require("./_lib/auth");

const hex = (c) => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c);

// Personal look-and-feel (accent colour, mesh gradient, sub/dub, browse layout).
// Stored on the user's own record, so it only ever affects that user.
function cleanPrefs(p) {
  if (!p || typeof p !== "object") return null;
  const out = {};
  if (hex(p.acc)) out.acc = p.acc;
  if (p.mesh && Array.isArray(p.mesh.c) && p.mesh.c.length === 4 && p.mesh.c.every(hex)) {
    out.mesh = {
      c: p.mesh.c,
      i: Math.min(100, Math.max(0, Number(p.mesh.i) || 0)),
      mo: p.mesh.mo ? 1 : 0,
    };
  }
  if (p.sub === "SUB" || p.sub === "DUB") out.sub = p.sub;
  if (p.lay === "g" || p.lay === "s") out.lay = p.lay;
  if (typeof p.pub === "boolean") out.pub = p.pub; // is my library visible to other members?
  return Object.keys(out).length ? out : null;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const user = await getOrCreateCurrentUser(req, res);
  if (user.isBanned) {
    res.status(403).json({ error: "Account is banned" });
    return;
  }

  const { username, prefs, avatarUrl, bannerUrl } = await getBody(req);

  if (avatarUrl !== undefined || bannerUrl !== undefined) {
    if (user.isBlocked) { res.status(403).json({ error: "Your account is blocked from uploading pictures." }); return; }
    for (const [field, kind] of [["avatarUrl", "avatar"], ["bannerUrl", "banner"]]) {
      const value = field === "avatarUrl" ? avatarUrl : bannerUrl;
      if (value === undefined) continue;
      if (value === null) { user[field] = null; continue; }
      const safe = safeMediaUrl(value);
      const prefix = "/api/blob?pathname=";
      let pathname = "";
      let publicPath = "";
      try {
        if (safe && safe.startsWith(prefix)) pathname = decodeURIComponent(safe.slice(prefix.length));
        else if (safe) {
          const url = new URL(safe);
          if (url.protocol === "https:" && url.hostname.endsWith(".public.blob.vercel-storage.com")) publicPath = decodeURIComponent(url.pathname).replace(/^\//, "");
        }
      } catch {}
      if (!safe || !(pathname.startsWith(`${kind}s/${user.id}-`) || publicPath.startsWith(`${kind}s/${pubId(user.id)}-`))) {
        res.status(400).json({ error: "That uploaded image does not belong to this profile." }); return;
      }
      user[field] = safe;
    }
    await writeJSON(`users/${user.id}.json`, user);
    const communitySync = updateCommunityProfile(user);
    const activitySync = logActivity(user, avatarUrl !== undefined ? "AVATAR" : "BANNER", "changed picture");
    await Promise.allSettled([communitySync, activitySync]);
    if (username === undefined && prefs === undefined) { res.status(200).json(user); return; }
  }

  if (prefs !== undefined) {
    const clean = cleanPrefs(prefs);
    if (!clean) {
      res.status(400).json({ error: "Invalid preferences" });
      return;
    }
    user.prefs = { ...(user.prefs || {}), ...clean };
    await writeJSON(`users/${user.id}.json`, user);
    if (username === undefined) {
      res.status(200).json(user);
      return;
    }
  }

  if (user.isBlocked) {
    res.status(403).json({ error: "Your account is blocked from changing its name." });
    return;
  }
  const name = (username || "").trim().slice(0, 24);
  if (name.length < 2) {
    res.status(400).json({ error: "Username too short" });
    return;
  }

  const index = await readJSON("users/index.json", []);
  if (index.find((u) => u.username === name && u.id !== user.id)) {
    res.status(409).json({ error: "That username is taken" });
    return;
  }

  const before = user.username;
  user.username = name;
  await writeJSON(`users/${user.id}.json`, user);
  await writeJSON("users/index.json", index.map((u) => (u.id === user.id ? { ...u, username: name } : u)));
  await logActivity(user, "RENAME", `${before} → ${name}`);
  res.status(200).json(user);
};
