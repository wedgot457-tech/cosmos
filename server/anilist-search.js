const QUERY = `
  query ($search: String, $type: MediaType) {
    Page(perPage: 8) {
      media(search: $search, type: $type) {
        id
        title { romaji english }
        coverImage { large }
        description(asHtml: false)
        episodes
        chapters
        averageScore
      }
    }
  }
`;

module.exports = async (req, res) => {
  const search = req.query.q;
  const type = req.query.type === "ANIME" ? "ANIME" : "MANGA";

  if (!search) {
    res.status(400).json({ error: "Missing ?q=" });
    return;
  }

  const r = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables: { search, type } }),
  });

  if (!r.ok) {
    res.status(502).json({ error: "AniList request failed" });
    return;
  }

  const json = await r.json();
  const results = (json?.data?.Page?.media ?? []).map((m) => ({
    anilistId: m.id,
    title: m.title.english || m.title.romaji,
    posterUrl: m.coverImage?.large ?? null,
    synopsis: m.description,
    totalUnits: m.episodes ?? m.chapters ?? null,
    globalRating: m.averageScore ? m.averageScore / 10 : null,
  }));

  res.status(200).json({ results });
};
