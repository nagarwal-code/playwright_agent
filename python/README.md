# Job Form Auto-Fill Agent (Python)

Python port of the Playwright agent. Fills job application forms from your profile.
It never submits: you review and click Submit.

## Setup
```bash
cd python
pip install -r requirements.txt
python -m playwright install chromium
```
Uses the repo's `data/profile.json` and `data/resume.pdf` (both gitignored).

## Run
```bash
python -m agent.cli "https://company.com/careers/apply"   # from the python/ folder
PYTHONPATH=. pytest tests                                  # run the tests
```
Set `GROQ_API_KEY` in your environment to enable the LLM fallback.

## Layout
```
agent/
  cli.py         entry: open browser -> scan -> fill -> wait for you (never submits)
  scanner.py     look:   list fillable fields; open_apply() clicks Apply
  matcher.py     decide: label text -> profile key (edit RULES); is_trap() guards honeypots
  llm.py         decide: optional Groq fallback for labels the rules miss
  filler.py      act:    fill / select / upload, returns a report
  challenge.py   detect a Cloudflare human check (a person completes it; never bypassed)
tests/           test_agent.py (7 tests against local fixtures)
```
