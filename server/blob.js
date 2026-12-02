const { issueSignedToken, presignUrl } = require("@vercel/blob");

const ALLOWED_PATH = /^(?:avatars|banners|posters|hero-video)\/[A-Za-z0-9._-]+$/;

module.exports = async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.status(405).end("Method not allowed");
    return;
  }

  const pathname = typeof req.query.pathname === "string" ? req.query.pathname : "";
  if (!ALLOWED_PATH.test(pathname)) {
    res.status(400).end("Invalid asset path");
    return;
  }

  try {
    const validUntil = Date.now() + 24 * 60 * 60 * 1000;
    const signed = await issueSignedToken({ pathname, operations: ["get", "head"], validUntil });
    const { presignedUrl } = await presignUrl(signed, { operation: req.method === "HEAD" ? "head" : "get", pathname, validUntil, access: "private" });
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.status(307).setHeader("Location", presignedUrl).end();
  } catch {
    res.status(404).end("Not found");
  }
};
