const { handleUpload } = require("@vercel/blob/client");
const { parseCookies, UID_COOKIE, denied } = require("./_lib/auth");
const { readJSON } = require("./_lib/store");

module.exports = async (req, res) => {
  if (req.method !== "POST") { res.status(405).json({ error: "Method not allowed" }); return; }
  return handleUpload({
    body: req.body,
    request: req,
    onBeforeGenerateToken: async (pathname, clientPayload) => {
      let payload;
      try { payload = JSON.parse(clientPayload || "{}"); } catch { throw new Error("Invalid upload request"); }
      const { kind, userId } = payload;
      if (typeof payload.deviceId === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.deviceId)) {
        req.headers["x-cosmos-device"] = payload.deviceId;
      }
      const nameOk = /^[A-Za-z0-9._-]{1,140}$/.test(pathname.split("/").pop() || "");
      if (!nameOk) throw new Error("Invalid file name");
      if (kind === "avatar" || kind === "banner") {
        // Profile page boot already issued this cookie. Read only that profile
        // here; getOrCreateCurrentUser can perform several Blob index writes
        // on first/device-mismatch requests and makes upload-token issuance stall.
        const cookieId = parseCookies(req)[UID_COOKIE] || "";
        if (!/^[0-9a-f-]{36}$/i.test(cookieId) || cookieId !== userId) throw new Error("Your profile session expired. Refresh the page and try again.");
        const user = await readJSON(`users/${cookieId}.json`, null);
        if (!user || user.id !== cookieId || denied(user, res, { interactive: true }) || !pathname.startsWith(`${kind}s/${user.id}-`)) throw new Error("Not authorized");
        return { allowedContentTypes: ["image/png", "image/jpeg", "image/webp", "image/gif"], maximumSizeInBytes: 100 * 1024 * 1024, addRandomSuffix: true, tokenPayload: JSON.stringify({ kind, userId: user.id }) };
      }
      // Hero videos must use /api/video-upload-token, which is explicitly
      // backed by the public Blob store. Never mint private-store tokens here.
      throw new Error("Not authorized");
    },
  });
};
