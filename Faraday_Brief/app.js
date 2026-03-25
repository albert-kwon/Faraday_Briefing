
const CATEGORIES = [
  { key: "headline", label: "헤드라인", feed: "https://www.mk.co.kr/rss/30000001/" },
  { key: "economy", label: "경제", feed: "https://www.mk.co.kr/rss/30100041/" },
  { key: "world", label: "국제", feed: "https://www.mk.co.kr/rss/30300018/" },
  { key: "stock", label: "증권", feed: "https://www.mk.co.kr/rss/50200011/" },
  { key: "estate", label: "부동산", feed: "https://www.mk.co.kr/rss/50300009/" }
];
const DEFAULT_CATEGORY = CATEGORIES[0].key;

let issues = [];
const issuesCache = new Map();
const inFlightRequests = new Map();
let refreshToken = 0;

async function fetchIssuesByCategory(category, { force = false } = {}) {
  if (!force && issuesCache.has(category)) {
    return issuesCache.get(category);
  }
  if (inFlightRequests.has(category)) {
    return inFlightRequests.get(category);
  }

  const req = (async () => {
    try {
      const feed = getFeedByCategory(category);
      const apiUrl = buildRss2JsonUrl(feed);
      const res = await fetch(apiUrl, { cache: "no-store" });
      const data = await res.json();
      const items = Array.isArray(data.items) ? data.items : [];
      const nextIssues = items.map((item) => mapRssItemToIssue(item, category));
      issuesCache.set(category, nextIssues);
      return nextIssues;
    } catch (err) {
      console.error("Failed to load issues from API:", err);
      issuesCache.set(category, []);
      return [];
    } finally {
      inFlightRequests.delete(category);
    }
  })();

  inFlightRequests.set(category, req);
  return req;
}

async function refreshIssues({ force = false } = {}) {
  const category = state.category;
  const currentToken = ++refreshToken;
  const nextIssues = await fetchIssuesByCategory(category, { force });

  // Ignore stale response if user switched category while request was in flight.
  if (currentToken !== refreshToken || category !== state.category) {
    return;
  }

  issues = nextIssues;
  renderFeed();
}

let state = {
  category: DEFAULT_CATEGORY,
  activeTab: "home",
  saved: new Set(),
  feedback: {} // issueId -> { useful: boolean|null }
};

const elFeed = document.getElementById("feed");
const elChips = document.getElementById("chips");

// Modal
const elModal = document.getElementById("modal");
const elModalClose = document.getElementById("modalClose");
const elModalTitle = document.getElementById("modalTitle");
const elModalSummary = document.getElementById("modalSummary");
const elModalImpacts = document.getElementById("modalImpacts");
const elModalSources = document.getElementById("modalSources");

init();

function init() {
  renderChips();
  renderFeed();
  refreshIssues({ force: true });

  // modal events
  elModalClose.addEventListener("click", closeModal);
  elModal.addEventListener("click", (e) => {
    if (e.target === elModal) closeModal();
  });

  // top action: placeholder (briefing UI removed)
  document.getElementById("btnDailyBrief").addEventListener("click", () => {});

  // tabbar
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((x) => x.classList.remove("active"));
      btn.classList.add("active");
      state.activeTab = btn.dataset.tab;
      if (state.activeTab !== "me") {
        refreshIssues();
      }
      renderFeed();
    });
  });
}

function renderChips() {
  elChips.innerHTML = "";
  CATEGORIES.forEach((c) => {
    const b = document.createElement("button");
    b.className = "chip" + (state.category === c.key ? " active" : "");
    b.textContent = c.label;
    b.addEventListener("click", () => {
      state.category = c.key;
      issues = issuesCache.get(c.key) || [];
      renderChips();
      renderFeed();
      refreshIssues();
    });
    elChips.appendChild(b);
  });
}

function getFilteredIssues() {
  if (state.activeTab === "saved") {
    return getAllCachedIssues().filter((i) => state.saved.has(i.id));
  }
  return issues.filter((i) => i.country === state.category);
}

function renderFeed() {
  // hide chips in saved tab
  elChips.classList.toggle("hidden", state.activeTab === "saved");

  if (state.activeTab === "me") {
    renderAccountView();
    return;
  }

  const data = getFilteredIssues();
  elFeed.innerHTML = "";
  data.forEach((issue) => {
    elFeed.appendChild(renderCard(issue));
  });

  if (data.length === 0) {
    const empty = document.createElement("div");
    empty.className = "p";
    empty.textContent =
      state.activeTab === "saved"
        ? "저장된 이슈가 없습니다."
        : "이 카테고리의 이슈가 없습니다.";
    elFeed.appendChild(empty);
  }
}

function renderAccountView() {
  elFeed.innerHTML = "";

  const card = document.createElement("section");
  card.className = "card";

  const body = document.createElement("div");
  body.className = "card-body";

  const h = document.createElement("h2");
  h.className = "h4";
  h.textContent = "내 계정";

  const p = document.createElement("p");
  p.className = "p";
  p.textContent = "아이디와 프로필 정보를 관리할 수 있습니다.";

  const meta = document.createElement("div");
  meta.className = "meta";

  const tag1 = document.createElement("span");
  tag1.className = "tag";
  tag1.textContent = "기본 계정";
  meta.appendChild(tag1);

  const tag2 = document.createElement("span");
  tag2.className = "tag";
  tag2.textContent = "알림 수신";
  meta.appendChild(tag2);

  const form = document.createElement("div");
  form.className = "form-grid";

  form.appendChild(makeField("아이디", "fb_reader_01"));
  form.appendChild(makeField("이메일", "reader@faraday.kr"));
  form.appendChild(makeField("관심국가", "한국, 미국"));
  form.appendChild(makeField("알림 설정", "매일 오전 8시"));

  const actions = document.createElement("div");
  actions.className = "actions";

  const btnEdit = mkBtn("아이디 수정", "btn primary");
  const btnSave = mkBtn("변경 저장", "btn");
  const btnLogout = mkBtn("로그아웃", "btn bad");

  btnEdit.addEventListener("click", () => {
    alert("아이디 수정 화면은 추후 연동됩니다.");
  });
  btnSave.addEventListener("click", () => {
    alert("변경 사항이 저장되었습니다.");
  });
  btnLogout.addEventListener("click", () => {
    alert("로그아웃되었습니다.");
  });

  actions.appendChild(btnEdit);
  actions.appendChild(btnSave);
  actions.appendChild(btnLogout);

  body.appendChild(h);
  body.appendChild(p);
  body.appendChild(meta);
  body.appendChild(form);
  body.appendChild(actions);

  card.appendChild(body);
  elFeed.appendChild(card);
}

function makeField(label, value) {
  const wrap = document.createElement("div");
  wrap.className = "form-field";

  const lab = document.createElement("div");
  lab.className = "field-label";
  lab.textContent = label;

  const val = document.createElement("div");
  val.className = "field-value";
  val.textContent = value;

  wrap.appendChild(lab);
  wrap.appendChild(val);
  return wrap;
}

function renderCard(issue) {
  const card = document.createElement("article");
  card.className = "card";
  card.addEventListener("click", () => openModal(issue));

  const media = document.createElement("div");
  media.className = "card-media";
  if (issue.imageUrl) {
    media.classList.add("has-image");
    const img = document.createElement("img");
    img.src = issue.imageUrl;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.style.width = "100%";
    img.style.height = "100%";
    img.style.objectFit = "cover";
    img.style.display = "block";
    img.style.opacity = "0";
    img.addEventListener("load", () => {
      img.style.opacity = "1";
    });
    img.addEventListener("error", () => {
      img.remove();
    });
    media.appendChild(img);
  }
  

  const body = document.createElement("div");
  body.className = "card-body";

  const h = document.createElement("h2");
  h.className = "h4";
  h.textContent = issue.title;

  const p = document.createElement("p");
  p.className = "p";
  p.textContent = issue.summary;

  const meta = document.createElement("div");
  meta.className = "meta";
  issue.tags.forEach((t) => {
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = t;
    meta.appendChild(tag);
  });

  const time = document.createElement("span");
  time.className = "time";
  time.textContent = issue.updatedAt;
  meta.appendChild(time);

  const actions = document.createElement("div");
  actions.className = "actions";

  const isSaved = state.saved.has(issue.id);
  const btnSave = mkBtn("저장", "btn" + (isSaved ? " saved" : ""));
  btnSave.addEventListener("click", (e) => {
    e.stopPropagation();
    if (state.saved.has(issue.id)) state.saved.delete(issue.id);
    else state.saved.add(issue.id);
    renderFeed();
  });

  const feedback = state.feedback[issue.id];
  const isGood = feedback && feedback.useful === true;
  const isBad = feedback && feedback.useful === false;

  const btnGood = mkBtn("좋음", "btn good" + (isGood ? " selected" : ""));
  btnGood.addEventListener("click", (e) => {
    e.stopPropagation();
    if (isGood) delete state.feedback[issue.id];
    else state.feedback[issue.id] = { useful: true };
    renderFeed();
  });

  const btnBad = mkBtn("별로", "btn bad" + (isBad ? " selected" : ""));
  btnBad.addEventListener("click", (e) => {
    e.stopPropagation();
    if (isBad) delete state.feedback[issue.id];
    else state.feedback[issue.id] = { useful: false };
    renderFeed();
  });

  actions.appendChild(btnSave);
  actions.appendChild(btnGood);
  actions.appendChild(btnBad);

  const sourcesRow = document.createElement("div");
  sourcesRow.className = "sources-row";
  issue.sources.forEach((s) => {
    const a = document.createElement("a");
    a.className = "source-chip";
    a.href = s.url;
    a.target = "_blank";
    a.rel = "noreferrer";
    a.textContent = s.name;
    a.addEventListener("click", (e) => e.stopPropagation());
    sourcesRow.appendChild(a);
  });
  // build card
  body.appendChild(h);
  body.appendChild(p);
  body.appendChild(meta);
  body.appendChild(actions);
  body.appendChild(sourcesRow);

  card.appendChild(media);
  card.appendChild(body);

  return card;
}

function openModal(issue) {
  if (issue.impactsLoading && !issue.impacts) {
    issue.impacts = {
      impacts: [
        { title: "불러오는 중", detail: "잠시만 기다려 주세요." }
      ]
    };
  }

  const impacts = issue.impacts || {
    impacts: [
      { title: "불러오는 중", detail: "잠시만 기다려 주세요." }
    ]
  };

  elModal.classList.add("show");
  elModal.setAttribute("aria-hidden", "false");
  elModalTitle.textContent = issue.title;
  elModalSummary.textContent = issue.summary;

  // impacts list
  const impactItems = Array.isArray(impacts.impacts) ? impacts.impacts : [];
  const impactList =
    impactItems.length === 0
      ? `<li>파급효과를 불러오지 못했습니다.</li>`
      : impactItems
          .map(
            (item) =>
              `<li><strong>${escapeHtml(item.title)}</strong> — ${escapeHtml(item.detail)}</li>`
          )
          .join("");

  elModalImpacts.innerHTML = `<ul class="list">${impactList}</ul>`;

  // sources
  elModalSources.innerHTML = "";
  issue.sources.forEach((s) => {
    const a = document.createElement("a");
    a.className = "source-link";
    a.href = s.url;
    a.target = "_blank";
    a.rel = "noreferrer";
    a.innerHTML = `${escapeHtml(s.name)} <span>기사 보기</span>`;
    elModalSources.appendChild(a);
  });

  if (!issue.impacts) {
    loadImpacts(issue);
  }
}

function closeModal() {
  elModal.classList.remove("show");
  elModal.setAttribute("aria-hidden", "true");
}

async function loadImpacts(issue) {
  if (issue.impactsLoading) return;
  issue.impactsLoading = true;
  try {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutMs = 8000;
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error("timeout")), timeoutMs);
    });

    const fetchPromise = fetch("/api/impact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller ? controller.signal : undefined,
      body: JSON.stringify({
        title: issue.title,
        summary: issue.summary
      })
    });

    const res = await Promise.race([fetchPromise, timeoutPromise]);
    const rawText = await res.text();
    let data = {};
    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error("invalid_json_response");
      }
    } else {
      throw new Error("empty_response");
    }
    if (!res.ok || !data.impacts) {
      const reason =
        data && data.error
          ? data.error
          : `impact_error_http_${res.status || "unknown"}`;
      throw new Error(reason);
    }

    issue.impacts = data.impacts;
    issue.impactsLoading = false;
    if (elModal.classList.contains("show")) {
      openModal(issue);
    }
  } catch (err) {
    if (controller) controller.abort();
    issue.impactsLoading = false;
    issue.impactsError = true;
    issue.impactsErrorMsg = err && err.message ? err.message : "impact_error";
    issue.impacts = {
      impacts: [
        {
          title: "오류",
          detail: `파급효과를 불러오지 못했습니다. (${issue.impactsErrorMsg})`
        }
      ]
    };
    if (elModal.classList.contains("show")) {
      openModal(issue);
    }
  }
}

function getFeedByCategory(category) {
  const found = CATEGORIES.find((c) => c.key === category);
  return found ? found.feed : CATEGORIES[0].feed;
}

function buildRss2JsonUrl(feedUrl) {
  const base = "https://api.rss2json.com/v1/api.json";
  return `${base}?rss_url=${encodeURIComponent(feedUrl)}`;
}

function mapRssItemToIssue(item, category) {
  const title = cleanText(item.title || "제목 없음");
  const summary = cleanText(item.description || item.content || "");
  const updatedAt = formatDate(item.pubDate);
  const imageUrl = extractImage(item);

  return {
    id: item.guid || item.link || `${category}-${title}`,
    country: category,
    title,
    summary: summary || "요약 정보가 없습니다.",
    updatedAt,
    tags: ["매일경제", getCategoryLabel(category)],
    sources: [
      {
        name: "매일경제",
        url: item.link || "#"
      }
    ],
    imageUrl,
    impacts: null
  };
}

function getCategoryLabel(category) {
  const found = CATEGORIES.find((c) => c.key === category);
  return found ? found.label : "뉴스";
}

function getAllCachedIssues() {
  const all = [];
  issuesCache.forEach((list) => {
    if (Array.isArray(list)) all.push(...list);
  });
  if (issuesCache.size === 0 && Array.isArray(issues)) {
    all.push(...issues);
  }
  return all;
}

function extractImage(item) {
  if (item.thumbnail) return item.thumbnail;
  if (item.enclosure && item.enclosure.link) return item.enclosure.link;

  const html = item.content || item.description || "";
  const match = String(html).match(/<img[^>]+src=["']([^"']+)["']/i);
  return match ? match[1] : "";
}

function cleanText(html) {
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function mkBtn(label, cls) {
  const b = document.createElement("button");
  b.className = cls;
  b.type = "button";
  b.textContent = label;
  return b;
}


function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
