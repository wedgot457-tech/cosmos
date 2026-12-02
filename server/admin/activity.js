const { isAdminRequest } = require("../_lib/auth");
const { readJSON } = require("../_lib/store");
const { LOG } = require("../_lib/activity");

// Admin-only: what members have been doing (newest first).
module.exports = async (req, res) => {
  if (!isAdminRequest(req)) {
    res.status(401).json({ error: "Not authorized" });
    return;
  }
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  const limit = Math.min(300, Math.max(1, Number(req.query.limit) || 100));
  const { userId, type } = req.query;
  let log = await readJSON(LOG, []);
  if (userId) log = log.filter((e) => e.uid === userId);
  if (type) log = log.filter((e) => e.type === type);
  res.status(200).json(log.slice(0, limit));
};
