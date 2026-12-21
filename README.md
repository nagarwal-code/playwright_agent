# Job Form Auto-Fill Agent

Playwright agent that fills job application forms from your profile. It never submits: you review and click Submit.

## Setup
```bash
npm install && npx playwright install chromium
cp data/profile.example.json data/profile.json   # then edit it
cp /path/to/your/resume.pdf data/resume.pdf      # both files are gitignored
```

## Optional: LLM fallback (Groq)
Labels the regex rules miss are mapped to your profile keys by Groq. Only field labels and key names are sent, never your profile values.
```bash
cp .env.example .env   # then set GROQ_API_KEY (gitignored); needs Node 22+
```
Without a key the agent runs on rules alone.

## Run
```bash
npm start -- "https://company.com/careers/apply"
npm test
```

## Layout
| Path | Role |
|------|------|
| `src/cli.mjs` | Entry: opens browser, runs scan -> fill, waits for you |
| `src/scanner.mjs` | Look: lists every fillable field and its label text |
| `src/matcher.mjs` | Decide: label text -> profile key (edit `RULES` to add fields) |
| `src/llm.mjs` | Optional Groq fallback for labels the rules miss |
| `src/filler.mjs` | Act: fill / select / upload, returns a report |
| `data/` | Your profile and resume |
| `tests/` | Fixture form + tests |

## Limits
No iframes, radio/checkbox, custom (non-`<select>`) dropdowns, logins or CAPTCHAs.

## Branching
- `main`: always green (`npm test` passes). Never commit to it directly.
- `feature/<name>`: one change per branch, branched from `main`, merged with `--no-ff` (or a PR).
- `fix/<name>`: bug fixes, same flow.
- Commit messages: `feat:`, `fix:`, `test:`, `docs:`, `chore:`.
