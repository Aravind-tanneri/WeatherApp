export function buildUnsplashSearchUrl(query) {
  return `https://api.unsplash.com/search/photos?page=1&query=${encodeURIComponent(
    `${query.trim()} famous landmark architecture tourism`
  )}&orientation=landscape&per_page=1`;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { query } = req.query || {};

  if (!query || typeof query !== "string" || !query.trim()) {
    return res.status(400).json({ error: "Missing 'query' parameter" });
  }

  const unsplashKey = process.env.UNSPLASH_KEY?.trim();
  if (!unsplashKey) {
    return res.status(500).json({ error: "Server is missing UNSPLASH_KEY" });
  }

  const url = buildUnsplashSearchUrl(query);

  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `Client-ID ${unsplashKey}`,
      },
    });
    if (!response.ok) {
      return res
        .status(response.status)
        .json({ error: "Unsplash request failed" });
    }

    const data = await response.json();
    // Use `regular` (1080px wide) instead of `full` to avoid multi-MB background payloads.
    const photo = data.results?.[0];
    const imageUrl = photo?.urls?.regular || photo?.urls?.full || null;

    // Cache on Vercel's edge CDN for 24 hours to preserve API quota.
    res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate");
    return res.status(200).json({ imageUrl });
  } catch (error) {
    console.error("Unsplash proxy error:", error);
    return res
      .status(500)
      .json({ error: "Failed to fetch background image" });
  }
}
