const crypto = require("crypto");
const { getBody } = require("../_lib/body");
const { isAdminRequest } = require("../_lib/auth");
const { readJSON, writeJSON } = require("../_lib/store");

// type is one of "news" | "schedule" | "trivia" — each stored as its own
// JSON array file under site/.
function pathFor(type) {
  if (!["news", "schedule", "trivia"].includes(type)) return null;
  return `site/${type}.json`;
}

module.exports = async (req, res) => {
  const type = req.query.type;
  const path = pathFor(type);
  if (!path) {
    res.status(400).json({ error: "Invalid type" });
    return;
  }

  if (req.method === "GET") {
    const items = await readJSON(path, []);
    res.status(200).json(items);
    return;
  }

  if (!isAdminRequest(req)) {
    res.status(401).json({ error: "Not authorized" });
    return;
  }

  if (req.method === "POST") {
    const body = await getBody(req);
    const items = await readJSON(path, []);
    const item = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...body };
    items.unshift(item);
    await writeJSON(path, items);
    res.status(200).json(item);
    return;
  }

  if (req.method === "DELETE") {
    const id = req.query.id;
    const items = await readJSON(path, []);
    await writeJSON(path, items.filter((i) => i.id !== id));
    res.status(200).json({ ok: true });
    return;
  }

  res.status(405).json({ error: "Method not allowed" });
};
