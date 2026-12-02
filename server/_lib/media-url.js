function safeMediaUrl(value) {
  if (typeof value !== "string" || value.length >= 500) return null;
  if (/^https:\/\/[^\s"'<>()[\]]+$/.test(value)) return value;
  const prefix = "/api/blob?pathname=";
  if (!value.startsWith(prefix)) return null;
  try {
    const pathname = decodeURIComponent(value.slice(prefix.length));
    if (!/^[A-Za-z0-9._/-]+$/.test(pathname) || pathname.split("/").includes("..")) return null;
    return value;
  } catch {
    return null;
  }
}

module.exports = { safeMediaUrl };
