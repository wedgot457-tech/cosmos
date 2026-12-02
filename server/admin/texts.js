const { getBody } = require("../_lib/body");
const { isAdminRequest } = require("../_lib/auth");
const { writeJSON } = require("../_lib/store");
const { logActivity } = require("../_lib/activity");
const { cleanRichText } = require("../_lib/rich-text");

// Admin-only: replace the full set of text overrides for the website.
// Body: { texts: { "home.overview": "WELCOME", ... } }  (only edited keys)
module.exports = async (req, res) => {
  if (!isAdminRequest(req)) {
    res.status(401).json({ error: "Not authorized" });
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  const { texts } = await getBody(req);
  if (!texts || typeof texts !== "object" || Array.isArray(texts)) {
    res.status(400).json({ error: "Missing texts" });
    return;
  }
  const clean = {};
  for (const [k, v] of Object.entries(texts)) {
    if (/^[\w.-]{1,60}$/.test(k) && typeof v === "string" && v.length <= 400 && Object.keys(clean).length < 400) clean[k] = cleanRichText(v);
  }
  await writeJSON("site/texts.json", clean);
  await logActivity({ username: "(admin)" }, "ADMIN_TEXTS", `${Object.keys(clean).length} text(s) customised`);
  res.status(200).json(clean);
};
