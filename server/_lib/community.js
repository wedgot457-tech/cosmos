const { readJSON, writeJSON } = require("./store");
const { pubId } = require("./auth");

async function updateCommunityProfile(user) {
  const feed = await readJSON("community/recent.json", []);
  const pid = pubId(user.id);
  let changed = false;
  const next = feed.map((item) => {
    if (item.pid !== pid || (item.bannerUrl === user.bannerUrl && item.avatarUrl === user.avatarUrl)) return item;
    changed = true;
    return { ...item, bannerUrl: user.bannerUrl || null, avatarUrl: user.avatarUrl || null };
  });
  if (changed) await writeJSON("community/recent.json", next);
}

module.exports = { updateCommunityProfile };
