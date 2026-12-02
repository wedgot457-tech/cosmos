const { readJSON } = require("./_lib/store");
const { pubId } = require("./_lib/auth");
const { safeMediaUrl: okUrl } = require("./_lib/media-url");

// Public member directory. Exposes ONLY a one-way public id (pid), never the
// secret user id, and never banned accounts.
module.exports = async (req, res) => {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  const q = String(req.query.q || "").trim().toLowerCase().slice(0, 40);
  const index = await readJSON("users/index.json", []);
  const picked = index
    .filter((u) => !q || String(u.username).toLowerCase().includes(q))
    .slice(-60)
    .reverse()
    .slice(0, 40);

  const users = await Promise.all(
    picked.map(async (u) => {
      const full = await readJSON(`users/${u.id}.json`, null);
      if (!full || full.isBanned) return null;
      const pub = full.prefs?.pub !== false;
      return {
        pid: pubId(full.id),
        username: full.username,
        avatarUrl: okUrl(full.avatarUrl),
        bannerUrl: okUrl(full.bannerUrl),
        createdAt: full.createdAt,
        titles: pub ? (full.library || []).length : null,
      };
    })
  );
  res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=60");
  res.status(200).json(users.filter(Boolean));
};
