const crypto = require("crypto");
const { getBody } = require("./_lib/body");
const { getOrCreateCurrentUser, isAdminRequest, pubId, denied } = require("./_lib/auth");
const { readJSON, writeJSON } = require("./_lib/store");
const { logActivity } = require("./_lib/activity");
const { safeMediaUrl: okUrl } = require("./_lib/media-url");

const COOLDOWN_MS = 10_000;
const FEED = "community/recent.json"; // newest comments across all titles (shown on the home page)
const okId = (s) => typeof s === "string" && /^[\w-]{1,64}$/.test(s);
// Comments are public, so never send the stored userId (it is the owner's secret
// login cookie). Send a one-way public id instead.
const publicComment = (c) => ({
  id: c.id,
  mediaId: c.mediaId,
  pid: c.userId ? pubId(c.userId) : null,
  username: c.username,
  avatarUrl: c.avatarUrl,
  bannerUrl: okUrl(c.bannerUrl),
  body: c.body,
  createdAt: c.createdAt,
});
module.exports = async (req, res) => {
  if (req.method === "GET") {
    if (req.query.recent) {
      const feed = await readJSON(FEED, []);
      res.status(200).json(feed.slice(0, 12));
      return;
    }
    const mediaId = req.query.mediaId;
    if (!okId(mediaId)) {
      res.status(400).json({ error: "Missing or invalid mediaId" });
      return;
    }
    const all = await readJSON(`comments/${mediaId}.json`, []);
    res.status(200).json(all.map(publicComment));
    return;
  }

  if (req.method === "POST") {
    const user = await getOrCreateCurrentUser(req, res);
    if (denied(user, res, { interactive: true })) return;
    const { mediaId, body, title, posterUrl } = await getBody(req);
    if (!okId(mediaId) || !body || !String(body).trim()) {
      res.status(400).json({ error: "Missing or invalid fields" });
      return;
    }

    const comments = await readJSON(`comments/${mediaId}.json`, []);
    const last = comments[comments.length - 1];
    if (last && last.userId === user.id && Date.now() - new Date(last.createdAt).getTime() < COOLDOWN_MS) {
      res.status(429).json({ error: "You're commenting too fast — wait a few seconds." });
      return;
    }

    const comment = {
      id: crypto.randomUUID(),
      mediaId,
      userId: user.id,
      username: user.username,
      avatarUrl: user.avatarUrl,
      bannerUrl: user.bannerUrl,
      body: String(body).trim().slice(0, 1000),
      createdAt: new Date().toISOString(),
    };
    comments.push(comment);
    await writeJSON(`comments/${mediaId}.json`, comments);

    const feed = await readJSON(FEED, []);
    feed.unshift({
      id: comment.id,
      mediaId,
      pid: pubId(user.id),
      username: comment.username,
      avatarUrl: okUrl(comment.avatarUrl),
      bannerUrl: okUrl(user.bannerUrl), // commenter's profile banner, shown behind their card on the home page
      body: comment.body.slice(0, 300),
      title: String(title || "").slice(0, 120),
      posterUrl: okUrl(posterUrl),
      createdAt: comment.createdAt,
    });
    await writeJSON(FEED, feed.slice(0, 30));
    await logActivity(user, "COMMENT", `${String(title || mediaId).slice(0, 60)}: ${comment.body.slice(0, 80)}`);

    res.status(200).json(comment);
    return;
  }

  if (req.method === "DELETE") {
    if (!isAdminRequest(req)) {
      res.status(401).json({ error: "Not authorized" });
      return;
    }
    const { mediaId, id } = req.query;
    if (!okId(mediaId) || !id) {
      res.status(400).json({ error: "Missing fields" });
      return;
    }
    const comments = await readJSON(`comments/${mediaId}.json`, []);
    await writeJSON(`comments/${mediaId}.json`, comments.filter((c) => c.id !== id));
    const feed = await readJSON(FEED, []);
    await writeJSON(FEED, feed.filter((c) => c.id !== id));
    res.status(200).json({ ok: true });
    return;
  }

  res.status(405).json({ error: "Method not allowed" });
};
