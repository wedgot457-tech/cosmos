const { getBody } = require("../_lib/body");
const { getOrCreateCurrentUser } = require("../_lib/auth");
const { readJSON, writeJSON } = require("../_lib/store");
const { logActivity } = require("../_lib/activity");

module.exports = async (req, res) => {
  const user = await getOrCreateCurrentUser(req, res);
  const { mediaId } = req.query;

  const entry = user.library.find((e) => e.mediaId === mediaId);
  if (!entry) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  if (req.method === "PATCH") {
    if (user.isBanned) {
      res.status(403).json({ error: "Account is banned" });
      return;
    }
    const { progress, status, personalScore } = await getBody(req);
    if (progress !== undefined) entry.progress = progress;
    if (status !== undefined) entry.status = status;
    if (personalScore !== undefined) entry.personalScore = personalScore;
    await writeJSON(`users/${user.id}.json`, user);
    const media = await readJSON("media.json", []);
    const title = (media.find((m) => m.id === mediaId) || {}).title || mediaId;
    await logActivity(user, "LIBRARY_UPDATE", `${title} · ${entry.status} · score ${entry.personalScore ?? "-"} · ep ${entry.progress}`);
    res.status(200).json(entry);
    return;
  }

  if (req.method === "DELETE") {
    user.library = user.library.filter((e) => e.mediaId !== mediaId);
    await writeJSON(`users/${user.id}.json`, user);
    res.status(200).json({ ok: true });
    return;
  }

  res.status(405).json({ error: "Method not allowed" });
};
