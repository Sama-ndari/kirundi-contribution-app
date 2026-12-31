/* Batches of sentences to translate: which ones, in which order. */
/* exported loadKirundiBatch, loadFrenchBatch */
"use strict";

function shuffle(items) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/** FNV-1a 32-bit hash → [0, 1): a stable pseudo-random rank for `text` under `seed`. */
function seededRank(seed, text) {
  let hash = 0x811c9dc5;
  for (const char of `${seed}|${text}`) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash / 2 ** 32;
}

/** Index of the first limit `text` fits in, or `limits.length` when it is longer than all. */
function lengthBucket(text, limits) {
  const index = limits.findIndex((limit) => text.length <= limit);
  return index === -1 ? limits.length : index;
}

/**
 * The whole list, shorter sentences first (by length bucket), in an order of its own for each
 * device and day: contributors start at different places, so they rarely translate the same
 * sentences.
 */
function orderForThisDevice(rows) {
  const seed = `${getClientId()}|${new Date().toISOString().slice(0, 10)}`;
  return rows
    .map((row) => ({
      row,
      bucket: lengthBucket(row.kirundi, CONFIG.easyLengthBuckets),
      rank: seededRank(seed, row.kirundi),
    }))
    .sort((a, b) => a.bucket - b.bucket || a.rank - b.rank)
    .map((item) => item.row);
}

/** Next Kirundi sentences without a French translation, as { text, suggestion }; `seen` are left out. */
async function loadKirundiBatch(seen) {
  const done = new Set([...getSubmittedKirundi(), ...pendingItems("easy", "original_kirundi"), ...seen]);
  const available = (await loadPublicRows()).filter((row) => !row.french && !done.has(row.kirundi));
  return orderForThisDevice(available)
    .slice(0, CONFIG.batchSize)
    .map((row) => ({ text: row.kirundi, suggestion: row.suggestion }));
}

/** Next French prompts to translate, as { text, suggestion: "" }; `seen` are left out. */
async function loadFrenchBatch(seen) {
  const done = new Set([...getSubmittedFrench(), ...pendingItems("medium", "french"), ...seen]);
  const prompts = (await fetchText(CONFIG.frenchPromptsUrl))
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !done.has(line));
  return shuffle([...new Set(prompts)])
    .slice(0, CONFIG.batchSize)
    .map((text) => ({ text, suggestion: "" }));
}
