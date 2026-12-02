const { readJSON, writeJSON } = require("./store");

const LOG = "activity/log.json";
const MAX_EVENTS = 500;

// Appends one event to the admin-visible activity feed. Never throws:
// a logging problem must not break the real request.
async function logActivity(user, type, detail = "") {
  try {
    const log = await readJSON(LOG, []);
    log.unshift({
      t: new Date().toISOString(),
      uid: user && user.id ? user.id : null,
      name: user && user.username ? user.username : "(system)",
      type,
      detail: String(detail).slice(0, 200),
    });
    await writeJSON(LOG, log.slice(0, MAX_EVENTS));
  } catch {
    /* ignore */
  }
}

module.exports = { logActivity, LOG };
