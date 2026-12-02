const { readJSON } = require("./_lib/store");

// Public: the admin-edited wording of the website (key -> text).
module.exports = async (req, res) => {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=60");
  res.status(200).json(await readJSON("site/texts.json", {}));
};
