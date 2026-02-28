// Faraday Brief MVP (no external libs)
// ------------------------------------------------------------
// What this file does:
// 1) Render country chips
// 2) Render issue feed per tab/category
// 3) Handle card actions (save / feedback)
// 4) Open/close impact modal
//
// Note:
// - Data is currently local mock data (`issues`).
// - In a later phase this can be replaced with API responses.
// ------------------------------------------------------------

// Country filter options displayed as chips.
// `key` is an internal identifier and `label` is what users see.
const CATEGORIES = [
  { key: "kr", label: "한국" },
  { key: "us", label: "미국" },
  { key: "jp", label: "일본" },
  { key: "cn", label: "중국" },
  { key: "ru", label: "러시아" }
];

// Mock issues for MVP UI testing.
// Expected object shape:
// {
//   id, country, title, imageUrl, summary,
//   tags[], impactScore, updatedAt,
//   sources[],
//   impacts: { life, jobs, realestate, economy, diplomacy }
// }
const issues = [
  {
    id: "issue_001",
    country: "kr",
    title: "국민의 힘 당명개정, 지방선거 이후 재논의",
    imageUrl:
      "https://stqnq5ux4599.edge.naverncp.com/data2/content/image/2026/02/22/.cache/512/20260222500609.jpg",
    summary:
      "국민의힘이 당명 개정을 6·3 지방선거 이후에 재논의하기로 결정했다. ",
    tags: ["지방선거", "당명변경"],
    impactScore: 72,
    updatedAt: minutesAgo(35),
    sources: [
      { name: "연합뉴스", url: "https://www.yna.co.kr/" },
      { name: "KBS", url: "https://news.kbs.co.kr/" },
      { name: "한겨레", url: "https://www.hani.co.kr/" },
      { name: "조선일보", url: "https://www.chosun.com/" }
    ],
    impacts: {
      life: "정책 결정이 지연될 수 있습니다.",
      jobs: "고용 관련 정책 추진이 잠시 늦춰질 수 있습니다.",
      realestate: "주거 정책 기대가 유동적으로 변할 수 있습니다.",
      economy: "정책 불확실성이 심리에 영향을 줄 수 있습니다.",
      diplomacy: "대외 메시지가 일시적으로 약화될 수 있습니다."
    }
  },
  {
    id: "issue_002",
    country: "kr",
    title: "민생·경제 지원 패키지 초안 검토",
    imageUrl:
      "https://img7.yna.co.kr/etc/graphic/YH/2020/03/19/GYH2020031900230004400_P4.jpg",
    summary:
      "정부가 물가 부담 완화와 소상공인 지원을 중심으로 한 패키지를 준비 중입니다. " +
      "규모와 범위는 재정 점검 및 국회 일정에 따라 확정될 전망입니다.",
    tags: ["정책", "민생", "예산"],
    impactScore: 63,
    updatedAt: minutesAgo(80),
    sources: [
      { name: "MBC", url: "https://imnews.imbc.com/" },
      { name: "SBS", url: "https://news.sbs.co.kr/" },
      { name: "중앙일보", url: "https://www.joongang.co.kr/" }
    ],
    impacts: {
      life: "물가 부담이 일부 완화될 수 있습니다.",
      jobs: "소상공인 지원이 고용 심리에 긍정적일 수 있습니다.",
      realestate: "주거 대책은 불명확해 시장 영향은 제한적일 수 있습니다.",
      economy: "적시 집행 시 심리 안정 효과가 기대됩니다.",
      diplomacy: "직접 영향은 작지만 내수 안정이 대외 메시지에 도움될 수 있습니다."
    }
  },
  {
    id: "issue_003",
    country: "us",
    title: "미국, 동맹 공조 강화 신호",
    imageUrl:
      "https://www.chosun.com/resizer/v2/AB7FY5DQHBBIPLVR2SL3A4P2HE.png?auth=eeb2520dddc229d186126c72ba6163402d40520a93fa8939bd40a7ef7f225f05&width=616",
    summary:
      "미국이 통상·안보 분야에서 주요 파트너와의 공조를 강조하고 있습니다. " +
      "지역 안정과 공급망 회복력을 강화하려는 메시지입니다.",
    tags: ["미국", "외교", "통상"],
    impactScore: 58,
    updatedAt: minutesAgo(140),
    sources: [
      { name: "AP", url: "https://apnews.com/" },
      { name: "로이터", url: "https://www.reuters.com/" }
    ],
    impacts: {
      life: "통상 안정과 물가를 통해 간접 영향이 있을 수 있습니다.",
      jobs: "수출 중심 산업에 긍정적일 수 있습니다.",
      realestate: "금리 변동이 없다면 직접 영향은 제한적입니다.",
      economy: "통상 정책 안정이 변동성을 낮출 수 있습니다.",
      diplomacy: "동맹 공조 메시지가 강화됩니다."
    }
  },
  {
    id: "issue_004",
    country: "jp",
    title: "일본, 물가 대응 추가 대책 검토",
    imageUrl:
      "https://images.unsplash.com/photo-1741106471312-c83d80f5dc7a?auto=format&fit=crop&w=1600&q=80",
    summary:
      "일본 정부가 생활물가 부담 완화를 위한 추가 대책을 검토 중입니다. " +
      "에너지 가격과 환율 변동에 대한 대응이 핵심입니다.",
    tags: ["일본", "물가", "재정"],
    impactScore: 55,
    updatedAt: minutesAgo(110),
    sources: [
      { name: "NHK", url: "https://www3.nhk.or.jp/" },
      { name: "니혼게이자이신문", url: "https://www.nikkei.com/" }
    ],
    impacts: {
      life: "생활물가 안정 대책이 체감에 영향을 줄 수 있습니다.",
      jobs: "내수 부양 시 고용 심리 개선이 기대됩니다.",
      realestate: "금리·환율 변화가 부동산 심리에 영향을 줄 수 있습니다.",
      economy: "재정 확대가 성장 기대를 자극할 수 있습니다.",
      diplomacy: "직접 영향은 제한적입니다."
    }
  },
  {
    id: "issue_005",
    country: "cn",
    title: "중국, 공급망 안정화 메시지 강화",
    imageUrl:
      "https://images.unsplash.com/photo-1758610766156-b030f603c49a?auto=format&fit=crop&w=1600&q=80",
    summary:
      "중국이 주요 산업 공급망 안정화를 위한 정책 메시지를 강화하고 있습니다. " +
      "제조업 투자 확대와 내수 촉진이 강조됐습니다.",
    tags: ["중국", "공급망", "산업"],
    impactScore: 61,
    updatedAt: minutesAgo(95),
    sources: [
      { name: "신화사", url: "https://www.xinhuanet.com/" },
      { name: "CCTV", url: "https://www.cctv.com/" }
    ],
    impacts: {
      life: "직접 영향은 제한적이지만 물가에 간접 영향이 있을 수 있습니다.",
      jobs: "제조업 투자 확대가 고용에 영향을 줄 수 있습니다.",
      realestate: "정책 방향에 따라 부동산 심리도 변동 가능합니다.",
      economy: "내수 촉진이 성장률 기대를 높일 수 있습니다.",
      diplomacy: "대외 경제 메시지에 변화가 있을 수 있습니다."
    }
  },
  {
    id: "issue_006",
    country: "ru",
    title: "러시아, 에너지 수출 전략 조정 움직임",
    imageUrl:
      "https://images.unsplash.com/photo-1753811604729-bc3d467e7f06?auto=format&fit=crop&w=1600&q=80",
    summary:
      "러시아가 에너지 수출 전략을 조정하려는 움직임이 관측됩니다. " +
      "국제 가격 변동과 수요 변화가 배경입니다.",
    tags: ["러시아", "에너지", "수출"],
    impactScore: 60,
    updatedAt: minutesAgo(120),
    sources: [
      { name: "타스", url: "https://tass.com/" },
      { name: "RIA", url: "https://ria.ru/" }
    ],
    impacts: {
      life: "에너지 가격 변동이 생활물가에 영향을 줄 수 있습니다.",
      jobs: "에너지 관련 산업 심리에 영향을 줄 수 있습니다.",
      realestate: "물가·금리 경로에 따라 간접 영향이 있습니다.",
      economy: "에너지 가격 변동이 경기 흐름에 영향을 줄 수 있습니다.",
      diplomacy: "에너지 수출 전략은 대외 관계에도 영향을 줍니다."
    }
  }
];

// Application state kept in memory.
// Refreshing page will reset these values.
let state = {
  category: "kr", // currently selected country chip
  activeTab: "home", // home | saved | me
  saved: new Set(), // bookmarked issue ids
  feedback: {} // issueId -> { useful: boolean|null }
};

// Frequently used root elements.
const elFeed = document.getElementById("feed");
const elChips = document.getElementById("chips");

// Modal-related elements.
const elModal = document.getElementById("modal");
const elModalClose = document.getElementById("modalClose");
const elModalTitle = document.getElementById("modalTitle");
const elModalSummary = document.getElementById("modalSummary");
const elModalImpacts = document.getElementById("modalImpacts");
const elModalSources = document.getElementById("modalSources");

init();

// App bootstrap:
// - render initial UI
// - attach global event listeners
function init() {
  renderChips();
  renderFeed();

  // Modal close actions.
  elModalClose.addEventListener("click", closeModal);
  elModal.addEventListener("click", (e) => {
    // Close only when background overlay is clicked.
    if (e.target === elModal) closeModal();
  });

  // Placeholder top button (future feature).
  document.getElementById("btnDailyBrief").addEventListener("click", () => {});

  // Bottom tab interactions.
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      // Keep only one active tab style.
      document.querySelectorAll(".tab").forEach((x) => x.classList.remove("active"));
      btn.classList.add("active");
      state.activeTab = btn.dataset.tab;
      renderFeed();
    });
  });
}

// Draw country chips from CATEGORIES.
// Re-render on selection change so active style stays in sync.
function renderChips() {
  elChips.innerHTML = "";
  CATEGORIES.forEach((c) => {
    const b = document.createElement("button");
    b.className = "chip" + (state.category === c.key ? " active" : "");
    b.textContent = c.label;
    b.addEventListener("click", () => {
      state.category = c.key;
      renderChips();
      renderFeed();
    });
    elChips.appendChild(b);
  });
}

// Choose which issues to show depending on selected tab.
function getFilteredIssues() {
  if (state.activeTab === "saved") {
    return issues.filter((i) => state.saved.has(i.id));
  }
  return issues.filter((i) => i.country === state.category);
}

// Main screen renderer.
// - hides chips in saved tab
// - switches to account view in "me" tab
// - renders cards or empty state message
function renderFeed() {
  // Hide chips in saved tab.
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

  // Empty-state guidance.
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

// "내 계정" tab content renderer.
// This is currently static placeholder UI.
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

  // Placeholder actions for MVP.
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

// Helper: create one label/value field row used in account view.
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

// Render a single issue card.
// Card click opens modal. Inner control clicks stop propagation
// so they do not accidentally open the modal.
function renderCard(issue) {
  const card = document.createElement("article");
  card.className = "card";
  card.addEventListener("click", () => openModal(issue));

  const media = document.createElement("div");
  media.className = "card-media";
  if (issue.imageUrl) {
    // Add gradient overlay on image so text style remains consistent.
    media.style.backgroundImage = `linear-gradient(135deg, rgba(90,160,255,.25), rgba(92,242,165,.10)), url("${issue.imageUrl}")`;
    media.style.backgroundSize = "cover";
    media.style.backgroundPosition = "top center";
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

  // Save toggle button.
  const isSaved = state.saved.has(issue.id);
  const btnSave = mkBtn("저장", "btn" + (isSaved ? " saved" : ""));
  btnSave.addEventListener("click", (e) => {
    e.stopPropagation();
    if (state.saved.has(issue.id)) state.saved.delete(issue.id);
    else state.saved.add(issue.id);
    renderFeed();
  });

  // Feedback toggle states.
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

  // Source links row.
  const sourcesRow = document.createElement("div");
  sourcesRow.className = "sources-row";
  issue.sources.forEach((s) => {
    const a = document.createElement("a");
    a.className = "source-chip";
    a.href = s.url;
    a.target = "_blank";
    a.rel = "noreferrer";
    a.textContent = s.name;
    // Clicking source should open link only, not modal.
    a.addEventListener("click", (e) => e.stopPropagation());
    sourcesRow.appendChild(a);
  });

  // Build card structure.
  body.appendChild(h);
  body.appendChild(p);
  body.appendChild(meta);
  body.appendChild(actions);
  body.appendChild(sourcesRow);

  card.appendChild(media);
  card.appendChild(body);

  return card;
}

// Open modal and render detailed impact + sources for one issue.
function openModal(issue) {
  elModal.classList.add("show");
  elModal.setAttribute("aria-hidden", "false");
  elModalTitle.textContent = "파급효과 · " + issue.title;
  elModalSummary.textContent = issue.summary;

  // Impacts list (escaped for safe HTML insertion).
  elModalImpacts.innerHTML = `
    <ul class="list">
      <li>일상: ${escapeHtml(issue.impacts.life)}</li>
      <li>일자리: ${escapeHtml(issue.impacts.jobs)}</li>
      <li>부동산: ${escapeHtml(issue.impacts.realestate)}</li>
      <li>경제: ${escapeHtml(issue.impacts.economy)}</li>
      <li>외교: ${escapeHtml(issue.impacts.diplomacy)}</li>
    </ul>
  `;

  // Source links in modal.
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
}

// Close modal and mark as hidden for accessibility.
function closeModal() {
  elModal.classList.remove("show");
  elModal.setAttribute("aria-hidden", "true");
}

// Helper: create a button element with shared style pattern.
function mkBtn(label, cls) {
  const b = document.createElement("button");
  b.className = cls;
  b.type = "button";
  b.textContent = label;
  return b;
}

// Helper used only for static mock data labels.
function minutesAgo(min) {
  return `${min}분 전`;
}

// Escape text to prevent HTML injection when using template strings.
function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
