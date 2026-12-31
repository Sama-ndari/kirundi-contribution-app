/* Ranks: contributions confirmed by the server on this browser → rank, next rank, progress.
   Each rank adds one bar to the voice of the logo; the last one makes it whole. */
/* exported updateGamification */
"use strict";

const RANKS = Object.freeze([
  { min: 0, key: "rankInyuka" },
  { min: 10, key: "rankUmukozi" },
  { min: 50, key: "rankUmumenyi" },
  { min: 100, key: "rankInararibonye" },
  { min: 500, key: "rankIntwari" },
  { min: 1000, key: "rankIntare" },
]);

/** "Umukozi (Travailleur)" → ["Umukozi", "Travailleur"]. */
function splitRankName(key) {
  const [name, meaning = ""] = t(key).split(" (");
  return [name, meaning.replace(")", "")];
}

/** Where `total` stands: rank index, share of the way to the next rank, contributions left. */
function rankProgress(total) {
  const index = RANKS.reduce((found, rank, i) => (total >= rank.min ? i : found), 0);
  const next = RANKS[index + 1];
  if (!next) return { index, share: 1, left: 0 };
  const start = RANKS[index].min;
  return { index, share: (total - start) / (next.min - start), left: next.min - total };
}

function rankStep(rank, index, current) {
  const step = document.getElementById("rank-step-template").content.firstElementChild.cloneNode(true);
  const [name, meaning] = splitRankName(rank.key);
  step.classList.toggle("is-reached", index <= current);
  if (index === current) step.setAttribute("aria-current", "step");
  step.querySelector(".voice-mark").dataset.bars = index;
  step.querySelector(".rank-name").textContent = name;
  step.querySelector(".rank-meaning").textContent = `${meaning}, ${rank.min}`;
  return step;
}

/** Redraw the rank from the confirmed contribution counts. */
function updateGamification() {
  const total = getSubmittedKirundi().length + getSubmittedFrench().length;
  const { index, share, left } = rankProgress(total);
  const [name] = splitRankName(RANKS[index].key);
  setI18n(document.getElementById("rank-chip-text"), "rankChip", { rank: name, count: total });
  document.getElementById("rank-chip-mark").dataset.bars = index;
  setI18n(document.getElementById("rank-title"), "rankTitle", { rank: name });

  const next = RANKS[index + 1];
  const key = !next ? "rankMax" : left === 1 ? "rankLeftOne" : "rankLeftMany";
  setI18n(document.getElementById("rank-left"), key, next && { count: left, rank: splitRankName(next.key)[0] });

  const bar = document.getElementById("rank-bar");
  bar.style.setProperty("--along-ranks", next ? (index + share) / RANKS.length : 1);
  bar.style.setProperty("--to-next", share);
  document.getElementById("rank-steps").replaceChildren(...RANKS.map((rank, i) => rankStep(rank, i, index)));
}
