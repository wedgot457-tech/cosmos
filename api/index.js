const routes = {
  "admin/activity": require("../server/admin/activity"),
  "admin/content": require("../server/admin/content"),
  "admin/login": require("../server/admin/login"),
  "admin/logout": require("../server/admin/logout"),
  "admin/media": require("../server/admin/media"),
  "admin/migrate-hero-video": require("../server/admin/migrate-hero-video"),
  "admin/session": require("../server/admin/session"),
  "admin/texts": require("../server/admin/texts"),
  "admin/theme": require("../server/admin/theme"),
  "admin/users": require("../server/admin/users"),
  "anilist-search": require("../server/anilist-search"),
  anilist: require("../server/anilist"),
  blob: require("../server/blob"),
  comments: require("../server/comments"),
  library: require("../server/library"),
  me: require("../server/me"),
  profile: require("../server/profile"),
  texts: require("../server/texts"),
  upload: require("../server/upload"),
  "upload-token": require("../server/upload-token"),
  "image-upload-token": require("../server/image-upload-token"),
  "video-upload-token": require("../server/video-upload-token"),
  user: require("../server/user"),
  users: require("../server/users"),
};

module.exports = async (req, res) => {
  const path = String(req.query.path || "").replace(/^\/+|\/+$/g, "");
  let handler = routes[path];

  const libraryMatch = path.match(/^library\/([^/]+)$/);
  if (!handler && libraryMatch) {
    req.query.mediaId = decodeURIComponent(libraryMatch[1]);
    handler = require("../server/library/[mediaId]");
  }

  if (!handler) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  delete req.query.path;
  return handler(req, res);
};
