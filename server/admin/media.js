const { getBody } = require("../_lib/body");
const { isAdminRequest } = require("../_lib/auth");
const { readJSON, writeJSON } = require("../_lib/store");

module.exports = async (req, res) => {
  if (req.method === "GET") {
    const media = await readJSON("media.json", []);
    res.status(200).json(media);
    return;
  }

  if (req.method === "PATCH") {
    if (!isAdminRequest(req)) {
      res.status(401).json({ error: "Not authorized" });
      return;
    }
    const { id, ...updates } = await getBody(req);
    const media = await readJSON("media.json", []);
    const idx = media.findIndex((m) => m.id === id);
    if (idx === -1) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    media[idx] = { ...media[idx], ...updates };
    await writeJSON("media.json", media);
    res.status(200).json(media[idx]);
    return;
  }

  res.status(405).json({ error: "Method not allowed" });
};
