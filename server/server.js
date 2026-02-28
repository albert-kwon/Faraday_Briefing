import express from "express";
import cors from "cors";
import fetch from "node-fetch";
import { XMLParser } from "fast-xml-parser";

// Create an Express app instance.
const app = express();

// Allow frontend clients from other origins to call this API.
app.use(cors());

// Parse JSON request bodies (useful for future POST/PUT endpoints).
app.use(express.json());

// XML parser to convert RSS XML into JavaScript objects.
const parser = new XMLParser({ ignoreAttributes: false });

// RSS feed sources grouped by country key.
// If country is missing or unknown, we fallback to `kr`.
//한겨례, 조선, sbs, 연합, 중앙, 동아, jtbc, mbc
const FEEDS = {
  kr: [
    { name: "Hankyoreh", url: "https://www.hani.co.kr/rss/" },
    { name: "Chosun", url: "https://rssplus.chosun.com/site/data/rss/rss.xml" },
    { name: "SBS", url: "https://news.sbs.co.kr/news/rss.do" },
    { name: "YonhapNewsTV", url: "https://www.yonhapnewstv.co.kr/add/rss" },
    { name: "JoongAng", url: "https://rss.joins.com/joins_news_list.xml" },
    { name: "DongA", url: "https://rss.donga.com/total.xml" },
    { name: "JTBC", url: "https://fs.jtbc.co.kr/RSS/newsflash.xml" },
    { name: "MBC", url: "https://imnews.imbc.com/rss/news.xml" },
  ]
};

/**
 * Download one RSS feed and normalize all items into a common article format.
 *
 * Why this exists:
 * - Every news site structures RSS a little differently.
 * - The frontend needs one stable shape regardless of source.
 */
async function loadRss(feed) {
  const res = await fetch(feed.url, { redirect: "follow" });
  if (!res.ok) {
    throw new Error(`${feed.name} RSS request failed: ${res.status}`);
  }

  const text = await res.text();
  const json = parser.parse(text);

  // Standard RSS structure: rss.channel.item
  // Some feeds return a single object instead of an array.
  const items = json?.rss?.channel?.item;
  const normalizedItems = Array.isArray(items) ? items : items ? [items] : [];

  // Keep at most 30 items per feed to control API size and processing time.
  return normalizedItems.slice(0, 30).map((it) => ({
    sourceName: feed.name,
    title: pickText(it.title),
    link: pickText(it.link),
    pubDate: pickText(it.pubDate) || pickText(it["dc:date"]) || "",
    description: pickText(it.description) || ""
  }));
}

/**
 * Convert different RSS value types into plain text.
 * RSS fields can be string/object/null depending on the feed.
 */
function pickText(v) {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "object" && "#text" in v) return v["#text"];
  return String(v);
}

/**
 * Build a simple grouping key from a title.
 *
 * MVP rule:
 * - lowercase
 * - remove punctuation
 * - normalize spaces
 * - keep first 6 words
 *
 * Articles with similar first words often describe the same event.
 */
function makeKey(title) {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 6)
    .join(" ");
}

/**
 * Convert publication date to relative text for UI.
 * Example: "3 minutes ago"
 */
function minutesAgoFromDate(pubDateStr) {
  const t = Date.parse(pubDateStr);
  if (!Number.isFinite(t)) return "just now";
  const diffMin = Math.max(1, Math.round((Date.now() - t) / 60000));
  return `${diffMin} minutes ago`;
}

/**
 * Core logic: group many articles into issue cards.
 *
 * Pipeline:
 * 1) Bucket articles by title key
 * 2) Pick newest article in each bucket as representative
 * 3) Build sources list (up to 6)
 * 4) Sort issues by recency, then by number of sources
 * 5) Return top 20 issues
 */
function groupToIssues(allArticles, countryKey) {
  const buckets = new Map();

  // 1) Build buckets by key.
  for (const a of allArticles) {
    if (!a.title) continue;
    const k = makeKey(a.title);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(a);
  }

  const issues = [];
  let idx = 0;

  // 2) Convert each bucket into one issue object.
  for (const [, arr] of buckets.entries()) {
    // Newest first.
    arr.sort((x, y) => (Date.parse(y.pubDate) || 0) - (Date.parse(x.pubDate) || 0));

    const top = arr[0];
    const topTs = Date.parse(top.pubDate) || 0;

    // 3) Include only a few source links for cleaner output.
    const sources = arr
      .slice(0, 6)
      .map((x) => ({ name: x.sourceName, url: x.link }))
      .filter((x) => x.url);

    // Summary is currently a trimmed RSS description (MVP).
    const summary = stripHtml(top.description).slice(0, 140) || "Summary is being prepared.";

    issues.push({
      id: `issue_${countryKey}_${idx++}`,
      country: countryKey,
      title: top.title,
      imageUrl: "", // Intentionally empty for now (frontend can use fallback visuals)
      summary,
      tags: [], // Reserved for future auto-tagging
      impactScore: 50, // Placeholder score for MVP
      updatedAt: minutesAgoFromDate(top.pubDate),
      updatedAtTs: topTs, // Internal numeric timestamp for sorting
      sources
    });
  }

  // 4) Sort by latest updated issue first.
  issues.sort((a, b) => b.updatedAtTs - a.updatedAtTs);

  // Then prioritize issues supported by more sources.
  issues.sort((a, b) => b.sources.length - a.sources.length);

  // Remove internal sort-only field before sending to clients.
  return issues.slice(0, 20).map(({ updatedAtTs, ...issue }) => issue);
}

// Strip HTML tags and normalize spaces into plain text.
function stripHtml(s) {
  return String(s).replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

/**
 * Public API endpoint consumed by frontend.
 *
 * Example requests:
 * - /api/issues
 * - /api/issues?country=kr
 */
app.get("/api/issues", async (req, res) => {
  const country = (req.query.country || "kr").toString();
  const feeds = FEEDS[country] || FEEDS.kr;

  try {
    // allSettled = partial success handling.
    // If one feed fails, successful feeds still return data.
    const results = await Promise.allSettled(feeds.map(loadRss));
    const all = results.filter((r) => r.status === "fulfilled").flatMap((r) => r.value);

    const issues = groupToIssues(all, country);
    res.json({ issues });
  } catch (e) {
    res.status(500).json({ error: "RSS collection failed", detail: String(e) });
  }
});

// Start server on port 3000.
app.listen(3000, () => console.log("RSS server on http://localhost:3000"));
