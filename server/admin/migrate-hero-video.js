const { get, put, del } = require("@vercel/blob");
const { isAdminRequest } = require("../_lib/auth");
const { readJSON, writeJSON } = require("../_lib/store");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!isAdminRequest(req)) return res.status(401).json({ error: "Not authorized" });

  const publicToken = process.env.BLOB_PUBLIC_READ_WRITE_TOKEN;
  const privateToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (!publicToken || !privateToken) return res.status(503).json({ error: "Connect both the existing private Blob store and the public Blob store before migrating this video." });

  try {
    const theme = await readJSON("site/theme.json", {});
    if (!theme.heroVideoUrl) return res.status(400).json({ error: "No hero video is configured." });
    const current = new URL(theme.heroVideoUrl, `https://${req.headers.host}`);
    const pathname = current.pathname === "/api/blob" ? current.searchParams.get("pathname") : decodeURIComponent(current.pathname.replace(/^\//, ""));
    if (!pathname || !/^hero-video\/[A-Za-z0-9._-]+$/.test(pathname)) return res.status(400).json({ error: "The configured video is not a COSMOS Blob video that can be migrated." });

    const source = await get(pathname, { access: "private", token: privateToken });
    if (!source || source.statusCode !== 200) return res.status(404).json({ error: "The current private video could not be found." });
    const result = await put(pathname, source.stream, {
      access: "public", token: publicToken, contentType: source.blob.contentType || "video/mp4",
      addRandomSuffix: true, multipart: true,
    });
    theme.heroVideoUrl = result.url;
    await writeJSON("site/theme.json", theme);
    // Remove the old private object only after the public copy is complete
    // and the site is already pointing at it.
    let privateRemoved = true;
    try { await del(pathname, { token: privateToken }); }
    catch { privateRemoved = false; }
    res.status(200).json({ url: result.url, migrated: true, privateRemoved });
  } catch (error) {
    res.status(500).json({ error: error?.message || "Could not migrate the hero video." });
  }
};
