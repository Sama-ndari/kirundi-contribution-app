/* Kirundi Contribution App: endpoints, limits and storage keys shared by every module. */
"use strict";

const CONFIG = Object.freeze({
  /** Google Apps Script web app that stores contributions (contract: README, "Submission endpoint"). */
  submitUrl:
    "https://script.google.com/macros/s/AKfycbznLwjbFfbf0UXxino2uA_i34YU629FgkY7CBsvgY9agJJbgzA3-8kbnEpTk52d9a-V/exec",
  publicMetadataUrl:
    "https://huggingface.co/datasets/Ijwi-ry-Ikirundi-AI/Kirundi_Open_Speech_Dataset/raw/main/metadata.csv",
  /** Relative, so a local run reads the local file instead of the live site. */
  frenchPromptsUrl: "french_prompts.txt",
  /** Sentences served at once; the voice wave draws one bar for each. */
  batchSize: 20,
  /** Easy mode serves sentences of ≤ 40 characters first, then ≤ 80, ≤ 120, then the rest. */
  easyLengthBuckets: Object.freeze([40, 80, 120]),
  /** Longer sentences are set in smaller type (static/stage.css, data-size). */
  textSizeLimits: Object.freeze([40, 90, 180]),
  /** Mirrors the Apps Script limits, so a valid batch is never refused. */
  maxRowsPerRequest: 50,
  requestTimeoutMs: 20000,
  outboxRetryMs: 60000,
  storageKeys: Object.freeze({
    submittedKirundi: "mySubmittedPhrases",
    submittedFrench: "submittedFrenchPhrases",
    outbox: "pendingSubmissions",
    clientId: "clientId",
    darkMode: "darkMode",
    language: "language",
  }),
});
