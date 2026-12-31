<div align="center">
  <img src="static/icon.svg" alt="Ijwi ry'Ikirundi AI" width="120">
</div>

# Kirundi Contribution App

**Ikirundi cacu, Ijwi ryacu!**  
*Our language, our voice.*

Web app to grow the Kirundi dataset: translations and new sentence pairs.

![Live](https://img.shields.io/badge/Live-Application-green?style=for-the-badge)![HF](https://img.shields.io/badge/Dataset-Hugging_Face-yellow?style=for-the-badge)

---

### About

Part of [Ijwi ry'Ikirundi AI](https://github.com/Ijwi-ry-Ikirundi-AI).  
Submissions go to Google Sheets through a Google Apps Script, then maintainers merge them
into the dataset (via **Dataset-Management**). A submission is saved in the browser first and
only counted once the server confirms it; if the server is unreachable it is retried
automatically, so nothing is lost.

Your contributions enrich the Ijwi ry'Ikirundi AI dataset, whose full version is private.
The public dataset on Hugging Face lists the Kirundi sentences that still need a translation.

### Modes

| Level | Action |
| ----- | ------ |
| **Easy** | Kirundi → French (optional AI suggestions) |
| **Medium** | French → Kirundi |
| **Hard** | Add an original KR + FR pair |

The app opens straight on a sentence. Sentences come in batches of 20 and each one is a bar of the
voice wave: filled when kept, hollow when skipped, red for the current one. Kept translations can be
sent at any time. Each mode keeps its own work, so switching modes loses nothing, and the browser
warns before the page closes with unsent work.

The light theme is pale green with green blocks, the dark theme deep green. Six ranks light up the bars of the logo one by one. French and English, phone and desktop. `Ctrl`/`Cmd` + `Enter` keeps an answer, `Esc` skips the sentence.

### Run locally

```bash
python3 -m http.server 8000
# http://localhost:8000
```

There is no build step and nothing to install. A local run sends to the real sheet: do not submit
test sentences.

Tests of the logic (Node 20 or later, no dependency):

```bash
npm test
```

When a file in `static/` changes, raise the `?v=` number in `index.html` so that browsers load it.

### Structure

```
├── index.html
├── static/
│   ├── js/                 # Classic scripts, loaded in order by index.html
│   │   ├── config.js       # Endpoints, limits, storage keys
│   │   ├── messages.js     # Every UI text, FR + EN (data-i18n keys)
│   │   ├── i18n.js         # Translation engine (data-i18n, data-i18n-placeholder, data-i18n-aria-label)
│   │   ├── api.js          # Submissions: local outbox, confirmed delivery, automatic retry
│   │   ├── sentences.js    # Which sentences to serve, in which order
│   │   ├── session.js      # Work in progress of each mode (no DOM)
│   │   ├── screen.js       # Draws the session: sentence, answer, voice wave
│   │   ├── main.js         # Start-up, buttons, shortcuts
│   │   └── …               # logger, storage, csv, dataset, gamification
│   ├── base.css            # Colours, type, buttons, dialogs, dark mode
│   ├── stage.css, about.css, phone.css
│   └── icon.svg, favicon.ico, icon-180.png, share.webp
├── tests/app.test.js       # Logic tests, `npm test`
├── french_prompts.txt      # Medium-mode prompts
└── generate_prompts.py     # Offline: refill french_prompts.txt
```

### Submission endpoint (Google Apps Script)

Contributions go to a Google Apps Script web app (its code lives in the Apps Script editor
linked below). It also receives "Suggest a better translation" from the
[Kirundi Translator](https://huggingface.co/spaces/Ijwi-ry-Ikirundi-AI/Kirundi-Translator).
It validates every row (required fields, 500 characters max, 50 rows per request),
neutralises spreadsheet formulas, ignores a batch sent twice, limits submissions per device and
per hour, and always answers in JSON.

Contract used by `static/js/api.js` (POST, body = JSON sent as `text/plain`, so the browser
skips the CORS preflight that Apps Script cannot answer):

```json
{ "mode": "easy | medium | hard | translator", "batch_id": "…", "client_id": "…", "data": [ { … } ] }
```

Reply: `{"status": "success", "rowsAdded": 3, "batchId": "…", "duplicate": false}` or
`{"status": "error", "code": "…", "message": "…", "retryable": true}`. The app keeps and retries
a batch when the code is `busy`, `rate_limited`, `server_error` or `invalid_mode`, or when the
server cannot be reached.

To deploy a change: in the script editor, **Deploy → Manage deployments → edit (pencil) the
existing deployment → Version: New version → Deploy**. Saving the code is not enough, and
"New deployment" would create a different URL. The `/exec` URL does not change. Opening that URL in a browser shows `{"status":"ok","version":2}`.

Sheets (a missing one is created on first use):

| Sheet | Filled by |
|---|---|
| `Easy_Level_Submissions` | Easy mode. `Origin` says how the French was written: `ai_approved` (AI suggestion approved as is), `ai_edited` (suggestion changed) or `human` (no suggestion). Empty on rows sent before this column existed. |
| `Medium_Level_Submissions` | Medium mode. Before the Hard sheet existed, Hard pairs were stored here too. |
| `Hard_Level_Submissions` | Hard mode (original pairs written by contributors). |
| `Translator_Corrections` | "Suggest a better translation" in the Kirundi Translator. |
| `Submission_Log` | One line per batch: id, device, mode, sheet, first row, row count. |

**Deploy the script before the app.** The app keeps a batch whose mode the live script does not
know yet and retries it, but the script that ran before version 2 wrote the rows and then failed
to answer, so the new app would send them again.

## Technical Details

- **Frontend**: HTML5, CSS3, vanilla JavaScript
- **Styling**: plain CSS (`static/*.css`), fonts Unbounded and Figtree
- **Data source**: Live `metadata.csv` from Hugging Face
- **Storage**: Browser `localStorage` for progress, preferences and submissions waiting to be sent
- **Deployment**: Static hosting (e.g. GitHub Pages / custom domain)
- **Backend script**: [Google Apps Script](https://script.google.com/u/0/home/projects/1l-Hm-YNWRILzZvQnkdGnxtJSrIkmQiHlAWx_WI4hVJDTOJNtdOMrs2uc/edit)
- **Central store**: [Google Sheets](https://docs.google.com/spreadsheets/d/1-XNx98U5NA3-_cH2608GT-izUyxIN0pYgsZRPpWbHpc/edit?gid=98546047#gid=98546047)
- **Live demo**: [Kirundi Contribution App](https://www.samandari.dev/kirundi-contribution-app/)

### Troubleshooting

**Q: What is the gamification rank card?**  
A: It shows your contribution progress and rank (🌱 Beginner → 👑 Master → 🦁 Legend), total contributions, next rank, and remaining count. The progress bar visualizes advancement.

**Q: Why does the progress percentage look cut off on mobile?**  
A: It should be readable in light mode. Hard-refresh (Ctrl+Shift+R / Cmd+Shift+R) or clear cache if it still looks wrong.

**Q: Why do I see an error and a success message at the same time?**  
A: That should not happen. Hard-refresh or clear cache. Only one mode screen is shown at a time.

**Q: How do I report a problem with a Kirundi sentence?**  
A: In Easy mode, use **Report a problem** under the Kirundi phrase to correct or flag it.

**Q: How do I switch theme or language?**  
A: Use the controls in the header (moon/sun for theme, EN/FR for language). Preference is saved in the browser.

**Q: What are AI suggestions in Easy mode?**  
A: When available, the app shows a machine-generated French draft. Approve it or edit before submit.

### Support

[WhatsApp](https://wa.me/25777568903) · [Community](https://chat.whatsapp.com/HLLVvyi5aTM1hyrHIcWn1O?mode=hqrc) · [Email](mailto:cezaremardini10@gmail.com)

**Preserving Heritage · Building the Future · Empowering Community**

© 2026 Ijwi Ry'Ikirundi AI Team
