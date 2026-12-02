const { put } = require("@vercel/blob");
const { getBody } = require("./_lib/body");
const { getOrCreateCurrentUser, isAdminRequest, denied } = require("./_lib/auth");
const { writeJSON } = require("./_lib/store");
const { logActivity } = require("./_lib/activity");
const { updateCommunityProfile } = require("./_lib/community");
const { pubId } = require("./_lib/auth");

// Files are sent as base64 JSON rather than multipart/form-data — much
// simpler and more reliable than parsing multipart by hand. Keep uploads
// (especially the hero video) small and compressed: this endpoint rejects
// anything whose base64 text is over ~6MB (roughly 4.5MB of real file).
const MAX_BASE64_CHARS = 6_000_000;
const assetUrl = (pathname) => `/api/blob?pathname=${encodeURIComponent(pathname)}`;

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const { kind, filename, contentType, dataBase64 } = await getBody(req);

  if (!kind || !filename || !dataBase64) {
    res.status(400).json({ error: "Missing file data" });
    return;
  }
  if (dataBase64.length > MAX_BASE64_CHARS) {
    res.status(413).json({
      error: "File is too large. Please compress it (aim for under ~4MB) and try again.",
    });
    return;
  }

  const safeName = filename.replace(/[^a-zA-Z0-9.\-_]/g, "_");
  const buffer = Buffer.from(dataBase64, "base64");

  if (kind === "avatar" || kind === "banner") {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(contentType || "")) {
      res.status(400).json({ error: "Only PNG, JPEG, WebP or GIF images are allowed." });
      return;
    }
    const user = await getOrCreateCurrentUser(req, res);
    if (denied(user, res, { interactive: true })) return;
    const publicToken = process.env.BLOB_PUBLIC_READ_WRITE_TOKEN;
    if (!publicToken) { res.status(503).json({ error: "Public image storage is not connected. Add BLOB_PUBLIC_READ_WRITE_TOKEN from a public Vercel Blob store." }); return; }
    const blob = await put(`${kind}s/${pubId(user.id)}-${Date.now()}-${safeName}`, buffer, {
      access: "public",
      token: publicToken,
      contentType,
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    const url = blob.url;
    user[kind === "banner" ? "bannerUrl" : "avatarUrl"] = url;
    await writeJSON(`users/${user.id}.json`, user);
    await updateCommunityProfile(user);
    await logActivity(user, kind === "banner" ? "BANNER" : "AVATAR", "changed picture");
    res.status(200).json({ url });
    return;
  }

  if (kind === "poster" || kind === "hero-video") {
    if (!isAdminRequest(req)) {
      res.status(401).json({ error: "Not authorized" });
      return;
    }
    const okType = kind === "poster" ? /^image\/(png|jpeg|webp|gif)$/ : /^video\/(mp4|webm)$/;
    if (!okType.test(contentType || "")) {
      res.status(400).json({ error: kind === "poster" ? "Posters must be images." : "The front-page video must be MP4 or WebM." });
      return;
    }
    const folder = kind === "poster" ? "posters" : "hero-video";
    const publicVideo = kind === "hero-video";
    const publicToken = publicVideo ? process.env.BLOB_PUBLIC_READ_WRITE_TOKEN : undefined;
    if (publicVideo && !publicToken) { res.status(503).json({ error: "Public media storage is not connected. Deploy after connecting the public Blob store." }); return; }
    const blob = await put(`${folder}/${Date.now()}-${safeName}`, buffer, {
      access: publicVideo ? "public" : "private",
      ...(publicToken ? { token: publicToken } : {}),
      contentType,
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    await logActivity({ username: "(admin)" }, "ADMIN_UPLOAD", `${kind}: ${safeName}`);
    res.status(200).json({ url: publicVideo ? blob.url : assetUrl(blob.pathname) });
    return;
  }

  res.status(400).json({ error: "Unknown kind" });
};
