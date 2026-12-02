const { readJSON } = require("./_lib/store");
const { pubId } = require("./_lib/auth");
const { safeMediaUrl: okUrl } = require("./_lib/media-url");

// Public profile + library of one member, looked up by public id.
module.exports = async (req, res) => {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  const pid = String(req.query.pid || "");
  if (!/^[a-f0-9]{16}$/.test(pid)) {
    res.status(400).json({ error: "Bad profile id" });
    return;
  }
  const index = await readJSON("users/index.json", []);
  const hit = index.find((u) => pubId(u.id) === pid);
  const user = hit ? await readJSON(`users/${hit.id}.json`, null) : null;
  if (!user || user.isBanned) {
    res.status(404).json({ error: "Profile not found" });
    return;
  }

  const pub = user.prefs?.pub !== false;
  let library = null;
  if (pub) {
    const media = await readJSON("media.json", []);
    const byId = new Map(media.map((m) => [m.id, m]));
    library = (user.library || []).map((e) => {
      const m = byId.get(e.mediaId) || {};
      return {
        anilistId: m.anilistId ?? null,
        title: m.title || "Untitled",
        posterUrl: okUrl(m.posterUrl),
        totalUnits: m.totalUnits ?? null,
        status: e.status,
        progress: e.progress,
        personalScore: e.personalScore,
      };
    });
  }
  res.status(200).json({
    pid,
    username: user.username,
    avatarUrl: okUrl(user.avatarUrl),
    bannerUrl: okUrl(user.bannerUrl),
    createdAt: user.createdAt,
    pub,
    library,
  });
};
