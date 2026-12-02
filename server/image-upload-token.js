const { handleUpload } = require("@vercel/blob/client");
const { parseCookies, UID_COOKIE, denied, pubId } = require("./_lib/auth");
const { readJSON } = require("./_lib/store");

module.exports = async (req, res) => {
  if (req.method !== "POST") { res.status(405).json({ error: "Method not allowed" }); return; }
  const token = process.env.BLOB_PUBLIC_READ_WRITE_TOKEN;
  if (!token) { res.status(503).json({ error: "Public image storage is not connected. Add BLOB_PUBLIC_READ_WRITE_TOKEN from a public Vercel Blob store." }); return; }
  return handleUpload({
    token,
    body: req.body,
    request: req,
    onBeforeGenerateToken: async (pathname, clientPayload) => {
      let payload;
      try { payload = JSON.parse(clientPayload || "{}"); } catch { throw new Error("Invalid upload request"); }
      const { kind, userId } = payload;
      if (kind !== "avatar" && kind !== "banner") throw new Error("Only profile images are accepted here");
      if (typeof payload.deviceId === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.deviceId)) req.headers["x-cosmos-device"] = payload.deviceId;
      const cookieId = parseCookies(req)[UID_COOKIE] || "";
      if (!/^[0-9a-f-]{36}$/i.test(cookieId) || cookieId !== userId) throw new Error("Your profile session expired. Refresh and try again.");
      const user = await readJSON(`users/${cookieId}.json`, null);
      const filename = pathname.split("/").pop() || "";
      if (!user || user.id !== cookieId || denied(user, res, { interactive: true }) || !new RegExp(`^${kind}s/${pubId(user.id)}-[A-Za-z0-9._-]{1,180}$`).test(pathname)) throw new Error("Not authorized");
      if (!/^[A-Za-z0-9._-]{1,180}$/.test(filename)) throw new Error("Invalid file name");
      return { allowedContentTypes: ["image/png", "image/jpeg", "image/webp", "image/gif"], maximumSizeInBytes: 100 * 1024 * 1024, addRandomSuffix: true, tokenPayload: JSON.stringify({ kind, userId: user.id }) };
    },
  });
};
