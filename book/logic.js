const form = document.getElementById("estimate-form");
const resultCard = document.getElementById("result-card");
const feed = document.getElementById("feed");

const seedPosts = [
  {
    title: "Dune (1965)",
    author: "Frank Herbert",
    price: 470,
    confidence: 86,
    votes: 22,
    note: "First print copies in jackets are still climbing.",
  },
  {
    title: "Beloved (1987)",
    author: "Toni Morrison",
    price: 180,
    confidence: 78,
    votes: 16,
    note: "Signed editions with clean dust jackets move quickly.",
  },
];

function conditionMultiplier(condition) {
  const table = {
    mint: 1.8,
    "very-good": 1.35,
    good: 1,
    fair: 0.72,
    poor: 0.46,i 
  };
  return table[condition] ?? 1;
}

function demandMultiplier(demand) {
  const table = { high: 1.55, medium: 1.1, low: 0.8 };
  return table[demand] ?? 1;
}

function rarityMultiplier(rarity) {
  const table = { common: 1, scarce: 1.45, rare: 2.2, "ultra-rare": 3.4 };
  return table[rarity] ?? 1;
}

function calculateEstimate(data) {
  const year = Number(data.year);
  const age = Math.max(0, 2026 - year);
  const ageBoost = 1 + Math.min(age / 100, 1.4);
  const signatureBoost = data.signed ? 1.5 : 1;
  const editionBoost = data.firstEdition ? 1.8 : 1;

  const base = 18;
  const score =
    base *
    ageBoost *
    conditionMultiplier(data.condition) *
    demandMultiplier(data.demand) *
    rarityMultiplier(data.rarity) *
    signatureBoost *
    editionBoost;

  const low = Math.max(10, Math.round(score * 0.85));
  const high = Math.round(score * 1.2);
  const confidence = Math.min(
    97,
    Math.round(
      58 +
        (data.rarity === "rare" || data.rarity === "ultra-rare" ? 8 : 0) +
        (data.condition === "mint" || data.condition === "very-good" ? 6 : 0) +
        (data.firstEdition ? 8 : 0)
    )
  );

  const tags = [];
  if (age > 60) tags.push("Vintage age premium");
  if (data.firstEdition) tags.push("First edition boost");
  if (data.signed) tags.push("Signed copy bonus");
  if (data.rarity === "rare" || data.rarity === "ultra-rare") tags.push("Scarcity-driven");
  if (data.demand === "high") tags.push("High collector demand");
  if (tags.length === 0) tags.push("Stable market baseline");

  return { low, high, confidence, tags };
}

function renderResult(data, estimate) {
  resultCard.innerHTML = `
    <p><strong>${data.title}</strong> by ${data.author}</p>
    <p class="estimate-price">$${estimate.low} - $${estimate.high}</p>
    <p class="meta">Confidence ${estimate.confidence}% based on your details</p>
    <div class="estimate-tags">
      ${estimate.tags.map((tag) => `<span>${tag}</span>`).join("")}
    </div>
  `;
}

function renderFeedItem(post) {
  const node = document.createElement("article");
  node.className = "feed-item";
  node.innerHTML = `
    <h3>${post.title}</h3>
    <p class="meta">by ${post.author} | Estimate: $${post.price} | Confidence ${post.confidence}%</p>
    <p>${post.note}</p>
    <div class="feed-actions">
      <button type="button" data-role="vote">Upvote (${post.votes})</button>
      <button type="button">Comment</button>
    </div>
  `;

  const voteButton = node.querySelector('[data-role="vote"]');
  voteButton.addEventListener("click", () => {
    post.votes += 1;
    voteButton.textContent = `Upvote (${post.votes})`;
  });
  return node;
}

function renderFeed() {
  feed.innerHTML = "";
  seedPosts.forEach((post) => feed.appendChild(renderFeedItem(post)));
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(form);
  const data = {
    title: formData.get("title")?.toString().trim(),
    author: formData.get("author")?.toString().trim(),
    year: formData.get("year")?.toString().trim(),
    condition: formData.get("condition")?.toString(),
    demand: formData.get("demand")?.toString(),
    rarity: formData.get("rarity")?.toString(),
    signed: formData.get("signed") === "on",
    firstEdition: formData.get("firstEdition") === "on",
  };

  const estimate = calculateEstimate(data);
  renderResult(data, estimate);

  seedPosts.unshift({
    title: `${data.title} (${data.year})`,
    author: data.author,
    price: estimate.high,
    confidence: estimate.confidence,
    votes: 0,
    note: `New appraisal shared by community member. Price band: $${estimate.low}-$${estimate.high}.`,
  });
  seedPosts.splice(7);
  renderFeed();
});

renderFeed();
