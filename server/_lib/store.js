// A tiny "JSON-document-store" built on top of Vercel Blob. Every piece of
// data (users, media catalog, comments, site content) is stored as one JSON
// file at a fixed path, so it can always be overwritten in place.
const { get, put, del } = require("@vercel/blob");

async function readJSON(pathname, fallback) {
  try {
    const result = await get(pathname, { access: "private" });
    if (!result || result.statusCode !== 200) return fallback;
    return await new Response(result.stream).json();
  } catch {
    return fallback;
  }
}

async function writeJSON(pathname, data) {
  await put(pathname, JSON.stringify(data, null, 2), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

async function deleteBlob(pathname) {
  try {
    await del(pathname);
  } catch {
    // fine if it never existed
  }
}

module.exports = { readJSON, writeJSON, deleteBlob };
