/* Draws the session of the mode on screen: sentence, answer, voice wave, notices. */
/* exported drawScreen, showAnswerField, toggleCorrection, showFormError, setSending, showResult */
"use strict";

/** Height of each bar of the wave, in % (a voice, not a chart: the heights mean nothing). */
const BAR_HEIGHTS = [30, 52, 74, 44, 88, 62, 38, 80, 100, 58, 70, 94, 48, 84, 60, 36, 72, 54, 40, 28];

const byId = (id) => document.getElementById(id);

function setHidden(id, isHidden) {
  byId(id).hidden = isHidden;
}

function drawModes(mode) {
  document.querySelectorAll("[data-mode]").forEach((tab) => {
    tab.setAttribute("aria-pressed", String(tab.dataset.mode === mode));
  });
  byId("mode-select").value = mode;
}

function drawWave(mode) {
  const { marks, index, phase } = sessions[mode];
  const current = mode === "hard" ? marks.length : index;
  const bars = BAR_HEIGHTS.map((height, i) => {
    const bar = document.createElement("i");
    bar.style.height = `${height}%`;
    bar.className = marks[i] || (i === current && phase === "work" ? "current" : "");
    return bar;
  });
  byId("wave").replaceChildren(...bars);
  byId("wave").classList.toggle("is-loading", phase === "loading");
}

function drawCount(mode) {
  const { items, kept, phase } = sessions[mode];
  const count = countKept(mode);
  setHidden("progress-text", phase === "loading" || phase === "error" || phase === "empty");
  if (mode === "hard") setI18n(byId("progress-count"), count === 1 ? "pairCountOne" : "pairCountMany", { count });
  else setI18n(byId("progress-count"), count > 1 ? "countMany" : "countOne", { count, total: items.length });

  const unit = mode === "hard" ? "Pair" : "Translation";
  setHidden("send-button", kept.length === 0);
  setI18n(byId("send-text"), kept.length === 1 ? `send${unit}One` : `send${unit}Many`, { count: kept.length });
}

function restartAnimation(element) {
  element.classList.remove("is-entering");
  // Reading the layout between the two makes the browser play the animation again.
  void element.offsetWidth;
  element.classList.add("is-entering");
}

function drawSentence(mode) {
  const { text, suggestion } = currentItem(mode);
  const source = byId("source-text");
  source.textContent = text;
  source.lang = mode === "easy" ? "rn" : "fr";
  source.dataset.size = lengthBucket(text, CONFIG.textSizeLimits);
  restartAnimation(source);

  byId("suggestion-text").textContent = suggestion;
  byId("suggestion-text").dataset.size = lengthBucket(suggestion, CONFIG.textSizeLimits);
  const field = byId("answer-input");
  field.value = "";
  field.lang = mode === "easy" ? "fr" : "rn";
  setI18n(byId("answer-label"), mode === "easy" ? "frenchTranslation" : "kirundiTranslation");
  field.dataset.i18nPlaceholder = mode === "easy" ? "easyPlaceholder" : "mediumPlaceholder";
  field.placeholder = t(field.dataset.i18nPlaceholder);

  setHidden("report-button", mode !== "easy");
  toggleCorrection(false);
  toggleAnswerField(!suggestion);
}

function toggleAnswerField(isWriting) {
  setHidden("suggestion-panel", isWriting);
  setHidden("answer-panel", !isWriting);
  setHidden("edit-button", isWriting);
  setHidden("approve-button", isWriting);
  setHidden("keep-button", !isWriting);
  showFormError("answer-error", null);
}

/** Replace the AI suggestion by a field that starts from it. */
function showAnswerField(startText) {
  toggleAnswerField(true);
  byId("answer-input").value = startText;
  byId("answer-input").focus();
}

/** Open or close the field that corrects the Kirundi sentence itself. */
function toggleCorrection(isOpen) {
  setHidden("correction-panel", !isOpen);
  byId("report-button").setAttribute("aria-expanded", String(isOpen));
  setI18n(byId("report-text"), isOpen ? "cancelCorrection" : "reportProblem");
  byId("correction-input").value = isOpen ? byId("source-text").textContent : "";
  if (isOpen) byId("correction-input").focus();
}

/** Show message `key` under a form, or clear it with null. */
function showFormError(id, key) {
  setHidden(id, !key);
  if (key) setI18n(byId(id), key);
}

/** Title, text and button of the notice, for each phase that has no sentence to show. */
function noticeFor(session) {
  const { phase, kept, noticeKey } = session;
  if (phase === "loading") return { title: "loadingTitle", text: "loadingText" };
  if (phase === "error") return { title: "loadErrorTitle", text: noticeKey, button: "retry" };
  if (phase === "empty") return { title: "nothingLeftTitle", text: noticeKey };
  if (kept.length) return { title: "batchDoneTitle", text: "batchDoneText" };
  return { title: "batchDoneTitle", text: "batchNextText", button: "nextBatch" };
}

function drawNotice(session) {
  const { title, text, button } = noticeFor(session);
  setI18n(byId("notice-title"), title);
  setI18n(byId("notice-text"), text);
  setHidden("notice-button", !button);
  if (button) setI18n(byId("notice-button"), button);
}

/** Redraw everything for `mode`. */
function drawScreen(mode) {
  const session = sessions[mode];
  const isWorking = session.phase === "work";
  drawModes(mode);
  setHidden("translate-panel", !isWorking || mode === "hard");
  setHidden("pair-panel", !isWorking || mode !== "hard");
  setHidden("notice", isWorking);
  if (!isWorking) drawNotice(session);
  else if (mode !== "hard") drawSentence(mode);
  drawWave(mode);
  drawCount(mode);
}

/** Lock the page while a batch is being sent. */
function setSending(isSending) {
  byId("stage").inert = isSending;
  byId("stage").setAttribute("aria-busy", String(isSending));
  if (!isSending) return;
  setHidden("send-button", false);
  setI18n(byId("send-text"), "submitting");
}

/** Dialog after a submission: "sent" thanks, "queued" reassures, "rejected" explains. */
function showResult(status) {
  const [title, message] = {
    sent: ["thanksTitle", "sentMessage"],
    queued: ["queuedTitle", "queuedMessage"],
    rejected: ["rejectedTitle", "rejectedMessage"],
  }[status];
  setI18n(byId("result-title"), title);
  setI18n(byId("result-message"), message);
  byId("result-dialog").dataset.status = status;
  byId("result-dialog").showModal();
}
