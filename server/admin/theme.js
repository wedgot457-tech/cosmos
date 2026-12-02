const { getBody } = require("../_lib/body");
const { isAdminRequest } = require("../_lib/auth");
const { readJSON, writeJSON } = require("../_lib/store");

const DEFAULT_THEME = {
  colorBase: "#05050a",
  colorSurface: "#0d0d16",
  colorAccentPrimary: "#22d3ee",
  colorAccentSecondary: "#ec4899",
  colorAccentTertiary: "#a855f7",
  heroVideoUrl: null,
  fontFamily: "",
  fontUrl: "",
};

module.exports = async (req, res) => {
  if (req.method === "GET") {
    const theme = await readJSON("site/theme.json", DEFAULT_THEME);
    res.status(200).json(theme);
    return;
  }

  if (req.method === "PATCH") {
    if (!isAdminRequest(req)) {
      res.status(401).json({ error: "Not authorized" });
      return;
    }
    const current = await readJSON("site/theme.json", DEFAULT_THEME);
    const updates = await getBody(req);
    if (updates.fontFamily !== undefined) {
      if (typeof updates.fontFamily !== "string" || updates.fontFamily.length > 80 || /[<>;{}\n\r]/.test(updates.fontFamily)) {
        res.status(400).json({ error: "Invalid font family" }); return;
      }
      updates.fontFamily = updates.fontFamily.trim();
    }
    if (updates.fontUrl !== undefined) {
      if (typeof updates.fontUrl !== "string" || (updates.fontUrl && (!/^https:\/\/[^\s"'<>]+$/i.test(updates.fontUrl) || !/\.(woff2?|ttf|otf|css)(?:[?#].*)?$/i.test(updates.fontUrl)))) {
        res.status(400).json({ error: "Use an HTTPS font file URL or stylesheet URL" }); return;
      }
    }
    const merged = { ...current, ...updates };
    await writeJSON("site/theme.json", merged);
    res.status(200).json(merged);
    return;
  }

  res.status(405).json({ error: "Method not allowed" });
};
