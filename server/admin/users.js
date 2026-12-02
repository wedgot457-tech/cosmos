const { getBody } = require("../_lib/body");
const { isAdminRequest, pubId } = require("../_lib/auth");
const { readJSON, writeJSON, deleteBlob } = require("../_lib/store");
const { logActivity } = require("../_lib/activity");

// Admin-only user management.
//   ban/unban     : account is fully locked (cannot change anything)
//   block/unblock : account can still browse and keep its list, but cannot
//                   comment, rename or upload pictures
//   delete        : removes the account record (the person gets a fresh
//                   account on their next visit)
module.exports = async (req, res) => {
  if (!isAdminRequest(req)) {
    res.status(401).json({ error: "Not authorized" });
    return;
  }

  if (req.method === "GET") {
    const index = await readJSON("users/index.json", []);
    const users = await Promise.all(
      index.map(async (u) => {
        const f = await readJSON(`users/${u.id}.json`, null);
        return f
          ? {
              id: f.id,
              pid: pubId(f.id),
              username: f.username,
              avatarUrl: f.avatarUrl || null,
              bannerUrl: f.bannerUrl || null,
              isBanned: !!f.isBanned,
              isBlocked: !!f.isBlocked,
              createdAt: f.createdAt,
              libraryCount: f.library?.length ?? 0,
              publicLibrary: f.prefs?.pub !== false,
            }
          : null;
      })
    );
    res.status(200).json(users.filter(Boolean).reverse());
    return;
  }

  if (req.method === "PATCH") {
    const { userId, isBanned, isBlocked } = await getBody(req);
    const user = await readJSON(`users/${userId}.json`, null);
    if (!user) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    if (typeof isBanned === "boolean") {
      user.isBanned = isBanned;
      await logActivity(user, isBanned ? "ADMIN_BAN" : "ADMIN_UNBAN", "by admin");
    }
    if (typeof isBlocked === "boolean") {
      user.isBlocked = isBlocked;
      await logActivity(user, isBlocked ? "ADMIN_BLOCK" : "ADMIN_UNBLOCK", "by admin");
    }
    await writeJSON(`users/${userId}.json`, user);
    res.status(200).json({ ok: true, isBanned: !!user.isBanned, isBlocked: !!user.isBlocked });
    return;
  }

  if (req.method === "DELETE") {
    const userId = req.query.userId;
    if (!userId) {
      res.status(400).json({ error: "Missing userId" });
      return;
    }
    const user = await readJSON(`users/${userId}.json`, null);
    await deleteBlob(`users/${userId}.json`);
    await Promise.all((user?.deviceHashes || []).map((hash) => deleteBlob(`devices/${hash}.json`)));
    const index = await readJSON("users/index.json", []);
    await writeJSON("users/index.json", index.filter((u) => u.id !== userId));
    await logActivity(user || { id: userId, username: "(unknown)" }, "ADMIN_DELETE", "account deleted by admin");
    res.status(200).json({ ok: true });
    return;
  }

  res.status(405).json({ error: "Method not allowed" });
};
