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
    {
      name: "SBS",
      urls: [
        "https://news.sbs.co.kr/news/rss.do?cooper=SBSNEWS&plink=RSS",
        "https://news.sbs.co.kr/news/rss.do?cooper=SBSNEWS&plink=MENU",
        "https://news.sbs.co.kr/news/rss.do"
      ]
    },
    { name: "YonhapNewsTV", url: "https://www.yonhapnewstv.co.kr/add/rss" },
    { name: "JoongAng", url: "https://rss.joins.com/joins_news_list.xml" },
    { name: "DongA", url: "https://rss.donga.com/total.xml" },
    { name: "JTBC", url: "https://fs.jtbc.co.kr/RSS/newsflash.xml" },
    { name: "MBC", url: "https://imnews.imbc.com/rss/news.xml" },
  ]
};
const oneTimeIssuesCache = new Map();
const articleImageCache = new Map();
const REQUEST_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
  Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.9, */*;q=0.8",
  "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.7,en;q=0.6"
};

function normalizeSourceName(source) {
  return String(source || "").trim().toLowerCase();
}

function selectFeeds(country, source) {
  const feeds = FEEDS[country] || FEEDS.kr;
  if (!source) return feeds;

  const wanted = normalizeSourceName(source);
  return feeds.filter((f) => normalizeSourceName(f.name) === wanted);
}

/**
 * Download one RSS feed and normalize all items into a common article format.
 *
 * Why this exists:
 * - Every news site structures RSS a little differently.
 * - The frontend needs one stable shape regardless of source.
 */
async function loadRss(feed) {
  const urls = Array.isArray(feed.urls) ? feed.urls : [feed.url];
  let lastErr = null;

  for (const url of urls) {
    try {
      const res = await fetch(url, {
        redirect: "follow",
        headers: REQUEST_HEADERS
      });
      if (!res.ok) {
        throw new Error(`${feed.name} RSS request failed (${url}): ${res.status}`);
      }

      const text = await res.text();
      const directItems = parseFeedItems(text);
      if (directItems.length > 0) {
        return normalizeItems(directItems, feed.name);
      }

      // Some endpoints return an HTML guide page. Crawl page links and retry with discovered feed URLs.
      const discoveredUrls = discoverFeedUrls(url, text);
      for (const feedUrl of discoveredUrls.slice(0, 8)) {
        try {
          const feedRes = await fetch(feedUrl, {
            redirect: "follow",
            headers: REQUEST_HEADERS
          });
          if (!feedRes.ok) continue;
          const feedText = await feedRes.text();
          const discoveredItems = parseFeedItems(feedText);
          if (discoveredItems.length > 0) {
            return normalizeItems(discoveredItems, feed.name);
          }
        } catch {
          // Try next discovered URL.
        }
      }
    } catch (e) {
      lastErr = e;
    }
  }

  throw lastErr || new Error(`${feed.name} RSS returned no parsable items`);
}

function parseFeedItems(xmlText) {
  try {
    const json = parser.parse(xmlText);
    const rssItems = json?.rss?.channel?.item;
    const atomItems = json?.feed?.entry;
    const items = rssItems ?? atomItems;
    return Array.isArray(items) ? items : items ? [items] : [];
  } catch {
    return [];
  }
}

function normalizeItems(items, sourceName) {
  // Keep at most 30 items per feed to control API size and processing time.
  return items.slice(0, 30).map((it) => ({
    sourceName,
    title: pickText(it.title),
    link: pickLink(it.link),
    pubDate: pickText(it.pubDate) || pickText(it.published) || pickText(it.updated) || pickText(it["dc:date"]) || "",
    description: pickText(it.description) || pickText(it.summary) || "",
    imageUrl: extractImageFromRssItem(it)
  }));
}

function discoverFeedUrls(baseUrl, htmlText) {
  const out = new Set();
  const add = (raw) => {
    if (!raw) return;
    try {
      const abs = new URL(raw, baseUrl).toString();
      if (!/^https?:\/\//i.test(abs)) return;
      if (!/(rss|feed|xml)/i.test(abs)) return;
      out.add(abs);
    } catch {
      // Ignore invalid URLs.
    }
  };

  // RSS auto-discovery tags.
  const linkTagRegex = /<link[^>]+>/gi;
  const typeRegex = /type=["']([^"']+)["']/i;
  const hrefRegex = /href=["']([^"']+)["']/i;
  for (const tag of htmlText.match(linkTagRegex) || []) {
    const type = typeRegex.exec(tag)?.[1] || "";
    const href = hrefRegex.exec(tag)?.[1] || "";
    if (/rss|atom|xml/i.test(type)) add(href);
  }

  // Generic links that look like feed URLs.
  const aHrefRegex = /href=["']([^"']+)["']/gi;
  let m;
  while ((m = aHrefRegex.exec(htmlText)) !== null) {
    add(m[1]);
  }

  return [...out];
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

function pickLink(v) {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (Array.isArray(v)) {
    const hrefEntry = v.find((x) => x && typeof x === "object" && x["@_href"]);
    if (hrefEntry?.["@_href"]) return String(hrefEntry["@_href"]);
    const textEntry = v.find((x) => typeof x === "string");
    if (textEntry) return textEntry;
    return pickLink(v[0]);
  }
  if (typeof v === "object") {
    if ("#text" in v) return String(v["#text"]);
    if ("@_href" in v) return String(v["@_href"]);
  }
  return String(v);
}

function extractImageFromRssItem(item) {
  const candidates = [
    pickImageLikeUrl(item?.["media:content"]),
    pickImageLikeUrl(item?.["media:thumbnail"]),
    pickImageLikeUrl(item?.enclosure),
    pickImageLikeUrl(item?.image),
    pickImageLikeUrl(item?.thumbnail),
    pickImageLikeUrl(item?.["content:encoded"]),
    pickImageLikeUrl(item?.description),
    pickImageLikeUrl(item?.summary)
  ].filter(Boolean);

  return candidates[0] || "";
}

function pickImageLikeUrl(value) {
  if (!value) return "";
  if (typeof value === "string") {
    return extractImageFromText(value);
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      const found = pickImageLikeUrl(entry);
      if (found) return found;
    }
    return "";
  }
  if (typeof value === "object") {
    const declaredType = String(value.type || value["@_type"] || "").toLowerCase();
    const attrs = [
      value.url,
      value["@_url"],
      value.href,
      value["@_href"],
      value.src,
      value["@_src"],
      value["#text"]
    ];
    for (const raw of attrs) {
      const found = pickImageLikeUrl(raw);
      if (found) return found;
    }
    if (declaredType.startsWith("image/")) {
      const fallbackUrl = normalizeImageUrl(value.url || value["@_url"] || value.href || value["@_href"]);
      if (fallbackUrl) return fallbackUrl;
    }
  }
  return "";
}

function extractImageFromText(text) {
  const raw = String(text || "");
  const decoded = decodeHtmlEntities(raw);
  const imgTagMatch = decoded.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgTagMatch?.[1]) {
    const n = normalizeImageUrl(imgTagMatch[1]);
    if (n) return n;
  }

  const rawUrlMatch = decoded.match(/https?:\/\/[^\s"'<>]+/i);
  if (rawUrlMatch?.[0]) {
    const n = normalizeImageUrl(rawUrlMatch[0]);
    if (n && isLikelyImageUrl(n)) return n;
  }
  return "";
}

function normalizeImageUrl(rawUrl, baseUrl = "") {
  if (!rawUrl) return "";
  try {
    const u = new URL(String(rawUrl), baseUrl || undefined);
    if (!/^https?:$/i.test(u.protocol)) return "";
    return u.toString();
  } catch {
    return "";
  }
}

function decodeHtmlEntities(input) {
  return String(input || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#039;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&#x2F;/gi, "/");
}

function isLikelyImageUrl(url) {
  const u = String(url || "").toLowerCase();
  if (!u) return false;
  if (/\.(jpg|jpeg|png|gif|webp|bmp|svg|avif)(\?|#|$)/i.test(u)) return true;
  if (/(\/image\/|\/images\/|\/img\/|\/photo\/|thumbnail|thumb|_img|img\.)/i.test(u)) return true;
  if (/(format=|fm=)(jpg|jpeg|png|webp|avif)/i.test(u)) return true;
  return false;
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
      imageUrl: arr.find((x) => x.imageUrl)?.imageUrl ?? null,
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

function extractImageFromHtml(pageUrl, html) {
  const decoded = decodeHtmlEntities(html);

  const readAttr = (tag, attrName) => {
    const m =
      tag.match(new RegExp(`${attrName}\\s*=\\s*["']([^"']+)["']`, "i")) ||
      tag.match(new RegExp(`${attrName}\\s*=\\s*([^\\s>]+)`, "i"));
    return m?.[1] || "";
  };

  for (const metaTag of decoded.match(/<meta\b[^>]*>/gi) || []) {
    const key = (readAttr(metaTag, "property") || readAttr(metaTag, "name")).toLowerCase();
    const content = readAttr(metaTag, "content");
    if (!content) continue;
    if (key === "og:image" || key === "og:image:url" || key === "twitter:image" || key === "twitter:image:src") {
      const normalized = normalizeImageUrl(content, pageUrl);
      if (normalized) return normalized;
    }
  }

  for (const linkTag of decoded.match(/<link\b[^>]*>/gi) || []) {
    const rel = readAttr(linkTag, "rel").toLowerCase();
    const href = readAttr(linkTag, "href");
    if (rel === "image_src" || rel === "preload") {
      const normalized = normalizeImageUrl(href, pageUrl);
      if (normalized && isLikelyImageUrl(normalized)) return normalized;
    }
  }

  const jsonLdRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let scriptMatch;
  while ((scriptMatch = jsonLdRegex.exec(decoded)) !== null) {
    const block = scriptMatch[1] || "";
    const imageMatch =
      block.match(/"image"\s*:\s*"([^"]+)"/i) ||
      block.match(/"thumbnailUrl"\s*:\s*"([^"]+)"/i);
    if (imageMatch?.[1]) {
      const normalized = normalizeImageUrl(imageMatch[1], pageUrl);
      if (normalized) return normalized;
    }
  }

  const imgTagRegex = /<img\b[^>]*>/gi;
  let imgTag;
  while ((imgTag = imgTagRegex.exec(decoded)) !== null) {
    const tag = imgTag[0];
    const src = readAttr(tag, "src") || readAttr(tag, "data-src");
    const srcset = readAttr(tag, "srcset");
    const firstSrcset = srcset ? srcset.split(",")[0].trim().split(/\s+/)[0] : "";
    for (const candidate of [src, firstSrcset]) {
      const normalized = normalizeImageUrl(candidate, pageUrl);
      if (normalized && isLikelyImageUrl(normalized)) return normalized;
    }
  }
  return "";
}

async function findIssueImageFromSources(issue) {
  if (issue.imageUrl) return issue.imageUrl;
  const sourceUrls = (issue.sources || []).map((s) => s.url).filter(Boolean).slice(0, 3);
  if (sourceUrls.length === 0) return "";

  for (const sourceUrl of sourceUrls) {
    if (articleImageCache.has(sourceUrl)) {
      const cached = articleImageCache.get(sourceUrl) || "";
      if (cached) return cached;
      continue;
    }

    try {
      const res = await fetch(sourceUrl, {
        redirect: "follow",
        headers: REQUEST_HEADERS
      });
      if (!res.ok) {
        articleImageCache.set(sourceUrl, "");
        continue;
      }

      const html = await res.text();
      const imageUrl = extractImageFromHtml(sourceUrl, html);
      articleImageCache.set(sourceUrl, imageUrl || "");
      if (imageUrl) return imageUrl;
    } catch {
      articleImageCache.set(sourceUrl, "");
    }
  }
  return "";
}

async function enrichIssuesWithImages(issues) {
  const next = issues.map((issue) => ({ ...issue }));
  const jobs = next
    .map((issue, i) => ({ issue, i }))
    .filter(({ issue }) => !issue.imageUrl && issue.sources?.length > 0)
    .slice(0, 25);

  const found = await Promise.all(jobs.map(({ issue }) => findIssueImageFromSources(issue)));
  jobs.forEach(({ i }, idx) => {
    if (found[idx]) next[i].imageUrl = found[idx];
  });
  return next;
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
  const source = (req.query.source || "").toString();
  const once = ["1", "true", "yes"].includes(String(req.query.once || "").toLowerCase());
  const debug = ["1", "true", "yes"].includes(String(req.query.debug || "").toLowerCase());
  const cacheKey = `${country}::${normalizeSourceName(source) || "all"}`;

  if (once && oneTimeIssuesCache.has(cacheKey)) {
    const cachedIssues = oneTimeIssuesCache.get(cacheKey);
    // Reuse one-time cache only when it has usable data.
    if (Array.isArray(cachedIssues) && cachedIssues.length > 0) {
      res.json({ issues: cachedIssues, cached: true });
      return;
    }
  }

  // Optional manual bypass of one-time cache (for troubleshooting).
  const refresh = ["1", "true", "yes"].includes(String(req.query.refresh || "").toLowerCase());
  if (refresh) {
    oneTimeIssuesCache.delete(cacheKey);
  }

  const feeds = selectFeeds(country, source);
  if (feeds.length === 0) {
    res.json({ issues: [], cached: false });
    return;
  }

  try {
    // allSettled = partial success handling.
    // If one feed fails, successful feeds still return data.
    const results = await Promise.allSettled(feeds.map(loadRss));
    const all = results.filter((r) => r.status === "fulfilled").flatMap((r) => r.value);
    const failures = results
      .map((r, i) => ({ result: r, feed: feeds[i] }))
      .filter((x) => x.result.status === "rejected")
      .map((x) => ({
        name: x.feed.name,
        url: x.feed.url || x.feed.urls,
        error: String(x.result.reason)
      }));

    const groupedIssues = groupToIssues(all, country);
    const issues = await enrichIssuesWithImages(groupedIssues);
    if (once && issues.length > 0) {
      oneTimeIssuesCache.set(cacheKey, issues);
    }
    if (debug) {
      res.json({ issues, cached: false, debug: { feedCount: feeds.length, failures } });
      return;
    }
    res.json({ issues, cached: false });
  } catch (e) {
    res.status(500).json({ error: "RSS collection failed", detail: String(e) });
  }
});

// Start server on port 3000.
app.listen(3000, () => console.log("RSS server on http://localhost:3000"));
