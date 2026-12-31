/* What the contributor is doing in each mode. Kept in memory per mode, so switching modes never
   loses a translation that is not sent yet. No DOM here: screen.js draws it, main.js drives it. */
/* exported MODES, sessions, startBatch, currentItem, keepTranslation, skipItem, keepPair,
   sendKept, hasUnsentWork, countKept */
"use strict";

/** `kept` and `skipped` mark the bars of the voice wave. */
const MARK = Object.freeze({ kept: "kept", skipped: "skipped" });

const MODES = Object.freeze({
  easy: { load: loadKirundiBatch, loadErrorKey: "easyLoadError", emptyKey: "easyNothingLeft" },
  medium: { load: loadFrenchBatch, loadErrorKey: "mediumLoadError", emptyKey: "mediumNothingLeft" },
  /** The contributor writes both sentences: nothing to load. */
  hard: { load: null },
});

function newSession() {
  return { phase: "idle", items: [], index: 0, marks: [], kept: [], seen: new Set(), noticeKey: null };
}

const sessions = { easy: newSession(), medium: newSession(), hard: newSession() };

/** Load the next batch of `mode`. Ends in phase "work", "empty" or "error"; never throws. */
async function startBatch(mode) {
  const session = sessions[mode];
  const { load, loadErrorKey, emptyKey } = MODES[mode];
  if (!load) {
    session.phase = "work";
    return;
  }
  session.phase = "loading";
  try {
    const items = await load(session.seen);
    items.forEach((item) => session.seen.add(item.text));
    Object.assign(session, { items, index: 0, marks: [], phase: items.length ? "work" : "empty", noticeKey: emptyKey });
  } catch (error) {
    logger.error(`Mode ${mode}: sentences could not be loaded`, error);
    Object.assign(session, { phase: "error", noticeKey: loadErrorKey });
  }
}

function currentItem(mode) {
  return sessions[mode].items[sessions[mode].index];
}

function advance(session, mark) {
  session.marks.push(mark);
  session.index++;
  if (session.index >= session.items.length) session.phase = "done";
}

function skipItem(mode) {
  advance(sessions[mode], MARK.skipped);
}

function compact(text) {
  return text.split(/\s+/).join(" ").trim();
}

/** ai_approved / ai_edited / human: lets reviewers and training tell machine text from human text. */
function translationOrigin(suggestion, french) {
  if (!suggestion) return "human";
  return compact(french) === compact(suggestion) ? "ai_approved" : "ai_edited";
}

function isKnownKirundi(kirundi, known) {
  return known.has(kirundi) || [...sessions.medium.kept, ...sessions.hard.kept].some((row) => row.kirundi === kirundi);
}

/**
 * Keep `answer` for the sentence on screen and move on. Returns null, or the message key of the
 * reason why it was not kept. `correction` is the contributor's version of the Kirundi sentence.
 */
async function keepTranslation(mode, answer, correction = "") {
  const text = answer.trim();
  const item = currentItem(mode);
  if (!text) return mode === "easy" ? "translationRequired" : "kirundiRequired";
  if (mode === "medium") {
    const { known } = await loadKnownKirundi();
    if (isKnownKirundi(text, known)) return "alreadyInDatabase";
    sessions.medium.kept.push({ french: item.text, kirundi: text });
  } else {
    sessions.easy.kept.push({
      original_kirundi: item.text,
      corrected_kirundi: correction.trim() || item.text,
      french_translation: text,
      origin: translationOrigin(item.suggestion, text),
    });
  }
  advance(sessions[mode], MARK.kept);
  return null;
}

/** Keep a pair written by the contributor. Returns null, or the message key of the refusal. */
async function keepPair(kirundiText, frenchText) {
  const kirundi = kirundiText.trim();
  const french = frenchText.trim();
  if (!kirundi || !french) return "bothFieldsRequired";
  const { known } = await loadKnownKirundi();
  if (isKnownKirundi(kirundi, known)) return "alreadyInDatabase";
  sessions.hard.kept.push({ kirundi, french });
  sessions.hard.marks.push(MARK.kept);
  return null;
}

/** Send what is kept in `mode`; resolves to "sent", "queued" or "rejected" (see api.js). */
async function sendKept(mode) {
  const session = sessions[mode];
  const rows = session.kept;
  // From here the outbox holds the rows: nothing is lost if the page closes.
  session.kept = [];
  const status = await submitContribution(mode, mode, rows);
  if (mode === "hard") session.marks = [];
  return status;
}

function countKept(mode) {
  return sessions[mode].marks.filter((mark) => mark === MARK.kept).length;
}

function hasUnsentWork() {
  return Object.values(sessions).some((session) => session.kept.length > 0);
}
