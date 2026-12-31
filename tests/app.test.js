/* Logic of the app, run in Node with the same classic scripts the page loads. `npm test`. */
"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");

const ROOT = join(__dirname, "..");
const SCRIPTS = ["config", "messages", "storage", "i18n", "csv", "dataset", "api", "sentences", "session", "gamification"];
const PUBLIC_CSV = [
  "ID,Kirundi_Transcription,French_Translation,Machine_Suggestion",
  "1,Amahoro.,La paix.,",
  ...Array.from({ length: 30 }, (_, i) => `${i + 2},Interuro ya ${i}.,,Phrase ${i}.`),
].join("\n");
const PROMPTS = "Bonjour.\nMerci.\nMerci.\n\nÀ demain.\n";

/** The app without its page. `reply` is what the submission endpoint answers. */
function loadApp({ reply = { status: "success" }, isOffline = false } = {}) {
  const store = new Map();
  const sent = [];
  const fetch = async (url, options) => {
    if (options.method === "POST") {
      sent.push(JSON.parse(options.body));
      return { ok: true, json: async () => reply };
    }
    if (isOffline) throw new Error("offline");
    return { ok: true, text: async () => (url.endsWith(".csv") ? PUBLIC_CSV : PROMPTS) };
  };
  const context = vm.createContext({
    fetch,
    crypto: globalThis.crypto,
    AbortController,
    setTimeout,
    clearTimeout,
    CustomEvent,
    document: { dispatchEvent: () => true },
    logger: { warn: () => undefined, error: () => undefined },
    localStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) },
  });
  context.window = context;
  const source = SCRIPTS.map((name) => readFileSync(join(ROOT, "static/js", `${name}.js`), "utf8")).join("\n");
  const exported = `({ sessions, startBatch, keepTranslation, keepPair, skipItem, sendKept, hasUnsentWork, countKept,
    readOutbox, rankProgress, MESSAGES, translationOrigin })`;
  return { ...vm.runInContext(`${source.replaceAll('"use strict";', "")}\n${exported}`, context), sent };
}

const plain = (value) => JSON.parse(JSON.stringify(value));

test("serves 20 sentences without a French translation", async () => {
  const app = loadApp();
  await app.startBatch("easy");
  assert.equal(app.sessions.easy.items.length, 20);
  assert.ok(app.sessions.easy.items.every((item) => item.text !== "Amahoro."));
});

test("does not serve skipped sentences again, then says nothing is left", async () => {
  const app = loadApp();
  await app.startBatch("easy");
  const first = app.sessions.easy.items.map((item) => item.text);
  await app.startBatch("easy");
  assert.equal(app.sessions.easy.items.length, 10);
  assert.ok(app.sessions.easy.items.every((item) => !first.includes(item.text)));
  await app.startBatch("easy");
  assert.equal(app.sessions.easy.phase, "empty");
});

test("keeps the correction of the Kirundi sentence and where the French comes from", async () => {
  const app = loadApp();
  await app.startBatch("easy");
  const { text, suggestion } = app.sessions.easy.items[0];
  assert.equal(await app.keepTranslation("easy", ` ${suggestion} `, " Interuro nziza. "), null);
  assert.deepEqual(plain(app.sessions.easy.kept[0]), {
    original_kirundi: text,
    corrected_kirundi: "Interuro nziza.",
    french_translation: suggestion,
    origin: "ai_approved",
  });
  assert.equal(app.translationOrigin("Oui.", "Non."), "ai_edited");
  assert.equal(app.translationOrigin("", "Non."), "human");
});

test("refuses empty answers and known Kirundi sentences", async () => {
  const app = loadApp();
  await app.startBatch("medium");
  assert.equal(app.sessions.medium.items.length, 3);
  assert.equal(await app.keepTranslation("medium", "  "), "kirundiRequired");
  assert.equal(await app.keepTranslation("medium", "Amahoro."), "alreadyInDatabase");
  assert.equal(await app.keepTranslation("medium", "Mwaramutse neza."), null);
  assert.equal(await app.keepPair("Mwaramutse neza.", "Bonjour."), "alreadyInDatabase");
  assert.equal(await app.keepPair("Urakoze", ""), "bothFieldsRequired");
});

test("finishes the batch after the last sentence and counts only what is kept", async () => {
  const app = loadApp();
  await app.startBatch("medium");
  await app.keepTranslation("medium", "Mwaramutse neza.");
  app.skipItem("medium");
  app.skipItem("medium");
  assert.equal(app.sessions.medium.phase, "done");
  assert.equal(app.countKept("medium"), 1);
});

test("sends the rows in the format of the Apps Script", async () => {
  const app = loadApp();
  await app.keepPair("Twebwe turakora neza.", "Nous travaillons bien.");
  assert.ok(app.hasUnsentWork());
  assert.equal(await app.sendKept("hard"), "sent");
  assert.ok(!app.hasUnsentWork());
  const { mode, data, batch_id, client_id } = app.sent[0];
  assert.equal(mode, "hard");
  assert.ok(batch_id && client_id);
  assert.deepEqual(data, [{ kirundi: "Twebwe turakora neza.", french: "Nous travaillons bien." }]);
});

test("keeps the rows in the browser when the server is busy", async () => {
  const app = loadApp({ reply: { status: "error", code: "busy" } });
  await app.keepPair("Twebwe turakora neza.", "Nous travaillons bien.");
  assert.equal(await app.sendKept("hard"), "queued");
  assert.equal(app.readOutbox().length, 1);
});

test("shows an error, and can try again, when the sentences cannot load", async () => {
  const app = loadApp({ isOffline: true });
  await app.startBatch("easy");
  assert.equal(app.sessions.easy.phase, "error");
  assert.equal(app.sessions.easy.noticeKey, "easyLoadError");
});

test("ranks follow the thresholds", () => {
  const { rankProgress } = loadApp();
  assert.deepEqual(plain(rankProgress(0)), { index: 0, share: 0, left: 10 });
  assert.deepEqual(plain(rankProgress(30)), { index: 1, share: 0.5, left: 20 });
  assert.deepEqual(plain(rankProgress(5000)), { index: 5, share: 1, left: 0 });
});

test("every text exists in both languages, and the page only uses known keys", () => {
  const { MESSAGES } = loadApp();
  assert.deepEqual(Object.keys(MESSAGES.en).sort(), Object.keys(MESSAGES.fr).sort());
  const page = readFileSync(join(ROOT, "index.html"), "utf8");
  const used = [...page.matchAll(/data-i18n(?:-placeholder|-aria-label)?="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(used.filter((key) => !(key in MESSAGES.fr)), []);
});
