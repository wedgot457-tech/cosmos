const { handleUpload } = require("@vercel/blob/client");
const { isAdminRequest } = require("./_lib/auth");

module.exports = async (req, res) => {
  if (req.method !== "POST") { res.status(405).json({ error: "Method not allowed" }); return; }
  const token = process.env.BLOB_PUBLIC_READ_WRITE_TOKEN;
  if (!token) { res.status(503).json({ error: "Public media storage is not connected. Deploy after connecting the public Blob store." }); return; }
  if (!isAdminRequest(req)) { res.status(401).json({ error: "Not authorized" }); return; }
  return handleUpload({
    token,
    body: req.body,
    request: req,
    onBeforeGenerateToken: async (pathname) => {
      if (!/^hero-video\/admin-[A-Za-z0-9._-]{1,160}$/.test(pathname)) throw new Error("Invalid video path");
      return {
        allowedContentTypes: ["video/mp4", "video/webm"],
        maximumSizeInBytes: 2 * 1024 * 1024 * 1024,
        addRandomSuffix: true,
      };
    },
  });
};
