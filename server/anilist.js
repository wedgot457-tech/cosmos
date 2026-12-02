const { getBody } = require("./_lib/body");

const cache = new Map();
const CACHE_MS = 30_000;
const MAX_QUERY_LENGTH = 18_000;

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Use POST for AniList queries." });
  }

  const { query, variables = {} } = await getBody(req);
  if (typeof query !== "string" || query.length > MAX_QUERY_LENGTH || !variables || typeof variables !== "object" || Array.isArray(variables)) {
    return res.status(400).json({ error: "Invalid AniList query." });
  }

  const key = JSON.stringify([query, variables]);
  const saved = cache.get(key);
  if (saved && saved.expires > Date.now()) {
    res.setHeader("Cache-Control", "public, max-age=20, stale-while-revalidate=60");
    return res.status(saved.status).json(saved.data);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const upstream = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });
    const payload = await upstream.json().catch(() => ({}));
    if (!upstream.ok || payload.errors?.length) {
      const error = payload.errors?.[0]?.message || (upstream.status === 429 ? "AniList is rate-limiting requests. Try again shortly." : `AniList returned HTTP ${upstream.status}.`);
      return res.status(upstream.status === 429 ? 429 : 502).json({ error });
    }

    const result = { data: payload.data };
    cache.set(key, { status: 200, data: result, expires: Date.now() + CACHE_MS });
    if (cache.size > 100) for (const [cacheKey, entry] of cache) if (entry.expires <= Date.now()) cache.delete(cacheKey);
    res.setHeader("Cache-Control", "public, max-age=20, stale-while-revalidate=60");
    return res.status(200).json(result);
  } catch (error) {
    const timedOut = error?.name === "AbortError";
    return res.status(502).json({ error: timedOut ? "AniList took too long to respond. Try again shortly." : "COSMOS could not reach AniList. Check the connection and retry." });
  } finally {
    clearTimeout(timeout);
  }
};
