const crypto = require("crypto");
const { readJSON, writeJSON } = require("./store");
const { logActivity } = require("./activity");

const UID_COOKIE = "cosmos_uid";
const ADMIN_COOKIE = "cosmos_admin";
const validDevice = (value) => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const deviceHash = (value) => crypto.createHash("sha256").update(`cosmos-device:${value}`).digest("hex");
function requestDevice(req) {
  const header = req.headers["x-cosmos-device"];
  const value = Array.isArray(header) ? header[0] : header || req.query?.deviceId;
  return validDevice(value) ? deviceHash(value) : null;
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  header.split(";").forEach((pair) => {
    const idx = pair.indexOf("=");
    if (idx > -1) {
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      if (k) out[k] = decodeURIComponent(v);
    }
  });
  return out;
}

function setCookie(res, name, value, opts = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly", "SameSite=Lax"];
  if (process.env.NODE_ENV === "production") parts.push("Secure");
  if (opts.maxAge) parts.push(`Max-Age=${opts.maxAge}`);
  if (opts.maxAge === 0) parts.push("Max-Age=0");
  const existing = res.getHeader("Set-Cookie");
  const cookieStr = parts.join("; ");
  if (existing) {
    res.setHeader("Set-Cookie", Array.isArray(existing) ? [...existing, cookieStr] : [existing, cookieStr]);
  } else {
    res.setHeader("Set-Cookie", cookieStr);
  }
}

function randomUsername() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `AnimeFan_${num}`;
}

// Returns the current visitor's profile, creating both the cookie and the
// matching JSON record on their very first visit. Pass `res` to allow
// setting the cookie; pass null if you only need to read (never creates).
async function getOrCreateCurrentUser(req, res) {
  const cookies = parseCookies(req);
  const device = requestDevice(req);
  let uid = cookies[UID_COOKIE];

  if (uid) {
    const existing = await readJSON(`users/${uid}.json`, null);
    if (existing) {
      if (res && device && !(existing.deviceHashes || []).includes(device)) {
        existing.deviceHashes = [...(existing.deviceHashes || []), device].slice(-20);
        await writeJSON(`users/${uid}.json`, existing);
        await writeJSON(`devices/${device}.json`, { userId: uid });
      }
      return existing;
    }
  }

  if (!res) return null; // read-only callers shouldn't mint new users

  if (device) {
    const saved = await readJSON(`devices/${device}.json`, null);
    if (saved && typeof saved.userId === "string") {
      const existing = await readJSON(`users/${saved.userId}.json`, null);
      if (!existing) throw new Error("This device's saved profile could not be loaded. Please retry in a moment.");
      existing.deviceHashes = [...new Set([...(existing.deviceHashes || []), device])].slice(-20);
      await writeJSON(`users/${existing.id}.json`, existing);
      setCookie(res, UID_COOKIE, existing.id, { maxAge: 60 * 60 * 24 * 365 });
      return existing;
    }
  }

  uid = crypto.randomUUID();
  const user = {
    id: uid,
    username: randomUsername(),
    avatarUrl: null,
    level: 1,
    isAdmin: false,
    isBanned: false,
    isBlocked: false, // blocked = can browse, but cannot comment / rename / upload
    createdAt: new Date().toISOString(),
    library: [],
    deviceHashes: device ? [device] : [],
  };
  await writeJSON(`users/${uid}.json`, user);

  const index = await readJSON("users/index.json", []);
  index.push({ id: uid, username: user.username, createdAt: user.createdAt });
  await writeJSON("users/index.json", index);
  if (device) await writeJSON(`devices/${device}.json`, { userId: uid });

  await logActivity(user, "JOIN", "new visitor");
  setCookie(res, UID_COOKIE, uid, { maxAge: 60 * 60 * 24 * 365 });
  return user;
}

// Admin cookie is now signed (HMAC) and expires. The old version trusted
// the plain value "true", so anyone could type document.cookie =
// "cosmos_admin=true" in their browser and become admin.
function signAdmin(exp) {
  const secret = crypto.createHash("sha256").update("cosmos-admin:" + (process.env.ADMIN_PASSWORD || "")).digest("hex");
  return exp + "." + crypto.createHmac("sha256", secret).update(String(exp)).digest("hex");
}

function isAdminRequest(req) {
  if (!process.env.ADMIN_PASSWORD) return false;
  const v = parseCookies(req)[ADMIN_COOKIE] || "";
  const [exp] = v.split(".");
  if (!exp || Number(exp) < Date.now()) return false;
  const a = Buffer.from(v), b = Buffer.from(signAdmin(exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function setAdminCookie(res) {
  const exp = Date.now() + 8 * 60 * 60 * 1000;
  setCookie(res, ADMIN_COOKIE, signAdmin(exp), { maxAge: 8 * 60 * 60 });
}

function clearAdminCookie(res) {
  setCookie(res, ADMIN_COOKIE, "", { maxAge: 0 });
}

// The cookie value (user.id) is a SECRET: whoever has it IS that user.
// Anything public (profile links, comments feed) must use this separate,
// one-way public id instead.
function pubId(id) {
  const secret = process.env.SITE_SECRET || process.env.ADMIN_PASSWORD || "cosmos";
  return crypto.createHmac("sha256", secret + ":pid").update(String(id)).digest("hex").slice(0, 16);
}

// Returns true (and sends the error) when this user may not perform the action.
function denied(user, res, { interactive = false } = {}) {
  if (user.isBanned) {
    res.status(403).json({ error: "Account is banned" });
    return true;
  }
  if (interactive && user.isBlocked) {
    res.status(403).json({ error: "Your account is blocked from posting." });
    return true;
  }
  return false;
}

module.exports = {
  pubId,
  denied,
  parseCookies,
  setCookie,
  getOrCreateCurrentUser,
  isAdminRequest,
  setAdminCookie,
  clearAdminCookie,
  UID_COOKIE,
  ADMIN_COOKIE,
};
