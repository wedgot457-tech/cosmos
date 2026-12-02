const crypto = require("crypto");
const { getBody } = require("./_lib/body");
const { getOrCreateCurrentUser } = require("./_lib/auth");
const { readJSON, writeJSON } = require("./_lib/store");
const { logActivity } = require("./_lib/activity");

module.exports = async (req, res) => {
  const user = await getOrCreateCurrentUser(req, res);

  if (req.method === "GET") {
    const media = await readJSON("media.json", []);
    const items = user.library.map((entry) => {
      const info = media.find((m) => m.id === entry.mediaId) || {};
      return { ...entry, ...info, mediaId: entry.mediaId };
    });
    res.status(200).json(items);
    return;
  }

  if (req.method === "POST") {
    if (user.isBanned) {
      res.status(403).json({ error: "Account is banned" });
      return;
    }

    const {
      anilistId,
      title,
      type,
      posterUrl,
      synopsis,
      totalUnits,
      globalRating,
    } = await getBody(req);

    if (!title || !type) {
      res.status(400).json({ error: "Missing title or type" });
      return;
    }

    const media = await readJSON("media.json", []);
    let mediaEntry = anilistId ? media.find((m) => m.anilistId === anilistId) : null;

    if (!mediaEntry) {
      mediaEntry = {
        id: crypto.randomUUID(),
        anilistId: anilistId ?? null,
        title,
        type,
        posterUrl: posterUrl ?? null,
        synopsis: synopsis ?? null,
        totalUnits: totalUnits ?? null,
        globalRating: globalRating ?? null,
      };
      media.push(mediaEntry);
      await writeJSON("media.json", media);
    }

    const already = user.library.find((e) => e.mediaId === mediaEntry.id);
    if (!already) {
      user.library.push({
        mediaId: mediaEntry.id,
        progress: 0,
        status: "PLAN_TO_WATCH",
        personalScore: null,
        addedAt: new Date().toISOString(),
      });
      await writeJSON(`users/${user.id}.json`, user);
      await logActivity(user, "LIBRARY_ADD", mediaEntry.title);
    }

    res.status(200).json({ ...mediaEntry, ...(already || user.library[user.library.length - 1]) });
    return;
  }

  res.status(405).json({ error: "Method not allowed" });
};
