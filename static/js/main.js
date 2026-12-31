/* Start-up and every action of the page: modes, answers, sending, theme, support, shortcuts. */
"use strict";

const DEFAULT_MODE = "easy";
let activeMode = DEFAULT_MODE;
/** True while an answer is being checked, so a double click cannot keep it twice. */
let isChecking = false;

async function loadBatch(mode) {
  const loading = startBatch(mode);
  if (mode === activeMode) drawScreen(mode);
  await loading;
  if (mode === activeMode) drawScreen(mode);
}

function openMode(mode) {
  activeMode = mode;
  if (sessions[mode].phase === "idle") loadBatch(mode);
  else drawScreen(mode);
  if (mode === "hard") warnIfDuplicateCheckIsOff();
}

async function warnIfDuplicateCheckIsOff() {
  const { isAvailable } = await loadKnownKirundi();
  if (!isAvailable && activeMode === "hard") showFormError("pair-error", "duplicateCheckOff");
}

/** Run `keep` once at a time; on refusal show why in `errorId`, else call `onKept`. */
async function submitForm(keep, errorId, onKept) {
  if (isChecking) return;
  isChecking = true;
  const refusal = await keep();
  isChecking = false;
  if (refusal) showFormError(errorId, refusal);
  else onKept();
}

/** Next sentence, with the keyboard where the contributor needs it. */
function showNextSentence() {
  drawScreen(activeMode);
  const { phase, kept } = sessions[activeMode];
  if (phase !== "work") byId(kept.length ? "send-button" : "notice-button").focus();
  else if (activeMode === "medium") byId("answer-input").focus();
  else byId("source-text").focus();
}

function keepAnswer(answer) {
  const mode = activeMode;
  submitForm(() => keepTranslation(mode, answer, byId("correction-input").value), "answer-error", showNextSentence);
}

function addPair() {
  const kirundi = byId("pair-kirundi");
  const french = byId("pair-french");
  submitForm(
    () => keepPair(kirundi.value, french.value),
    "pair-error",
    () => {
      kirundi.value = "";
      french.value = "";
      showFormError("pair-error", null);
      drawScreen("hard");
      kirundi.focus();
    },
  );
}

function skipSentence() {
  skipItem(activeMode);
  showNextSentence();
}

async function sendContributions() {
  const mode = activeMode;
  setSending(true);
  const status = await sendKept(mode);
  setSending(false);
  drawWave(mode);
  drawCount(mode);
  showResult(status);
}

/** After the dialog: go on with this batch, or load the next one when it is finished. */
function continueAfterResult() {
  if (sessions[activeMode].phase === "done") loadBatch(activeMode);
  else drawCount(activeMode);
}

const ACTIONS = {
  "toggle-theme": () => toggleDarkMode(),
  "toggle-language": () => toggleLanguage(),
  "open-support": () => byId("support-dialog").showModal(),
  "toggle-correction": () => toggleCorrection(byId("correction-panel").hidden),
  approve: () => keepAnswer(currentItem(activeMode).suggestion),
  edit: () => showAnswerField(currentItem(activeMode).suggestion),
  keep: () => keepAnswer(byId("answer-input").value),
  skip: () => skipSentence(),
  "add-pair": () => addPair(),
  send: () => sendContributions(),
  "load-batch": () => loadBatch(activeMode),
};

function bindClicks() {
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action], [data-mode]");
    if (!button) return;
    if (button.dataset.mode) openMode(button.dataset.mode);
    else ACTIONS[button.dataset.action]();
  });
  byId("mode-select").addEventListener("change", (event) => openMode(event.target.value));
  byId("result-dialog").addEventListener("close", continueAfterResult);
  document.querySelectorAll("dialog").forEach((dialog) => {
    // The dialog fills its own box, so a click on the element itself is a click on the backdrop.
    dialog.addEventListener("click", (event) => event.target === dialog && dialog.close());
  });
}

/** Ctrl or Cmd + Enter keeps what is written; Escape skips the sentence. */
function handleShortcut(event) {
  if (document.querySelector("dialog[open]") || byId("stage").inert) return;
  if (sessions[activeMode].phase !== "work") return;
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    if (activeMode === "hard") addPair();
    else if (!byId("answer-panel").hidden) ACTIONS.keep();
  } else if (event.key === "Escape" && activeMode !== "hard") {
    skipSentence();
  }
}

function toggleDarkMode() {
  const isDark = document.documentElement.classList.toggle("dark");
  writeText(CONFIG.storageKeys.darkMode, String(isDark));
}

document.addEventListener("DOMContentLoaded", () => {
  initLanguage();
  document.documentElement.classList.toggle("dark", readText(CONFIG.storageKeys.darkMode) === "true");
  byId("current-year").textContent = new Date().getFullYear();
  updateGamification();
  bindClicks();
  document.addEventListener("keydown", handleShortcut);
  document.addEventListener("languagechange", updateGamification);
  document.addEventListener("contributionsdelivered", updateGamification);
  window.addEventListener("beforeunload", (event) => hasUnsentWork() && event.preventDefault());
  startOutboxRetry();
  openMode(DEFAULT_MODE);
});
