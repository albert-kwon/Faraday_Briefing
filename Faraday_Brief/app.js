// Faraday Brief MVP (no external libs)
// ------------------------------------------------------------
// What this file does:
// 1) Render country chips
// 2) Render issue feed per tab/category
// 3) Handle card actions (save / feedback)
// 4) Open/close impact modal
//
// Note:
// - Issues are loaded from the local backend API.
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

// Live issue list loaded from backend API.
let issues = [];

// Load issues for the currently selected country.
// Example endpoint: http://localhost:3000/api/issues?country=kr
async function loadIssues() {
  try {
    const res = await fetch(`http://localhost:3000/api/issues?country=${state.category}`);
    const data = await res.json();
    issues = data.issues || [];
  } catch (err) {
    console.error("Failed to load issues:", err);
    issues = [];
  }
}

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
async function init() {
  renderChips();
  await loadIssues();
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
    btn.addEventListener("click", async () => {
      // Keep only one active tab style.
      document.querySelectorAll(".tab").forEach((x) => x.classList.remove("active"));
      btn.classList.add("active");
      state.activeTab = btn.dataset.tab;
      if (state.activeTab !== "me") {
        await loadIssues();
      }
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
    b.addEventListener("click", async () => {
      state.category = c.key;
      renderChips();
      await loadIssues();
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

