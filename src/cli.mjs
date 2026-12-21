// Usage: node src/cli.mjs <job-form-url> [profile.json]
// Fills known fields on a job application page. NEVER submits: you review and click Submit.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { scanFields, openApply } from './scanner.mjs';
import { fillFields } from './filler.mjs';
import { askGroq } from './llm.mjs';

const [url, profilePath = 'data/profile.json'] = process.argv.slice(2);
if (!url) { console.error('Usage: node src/cli.mjs <url> [profile.json]'); process.exit(1); }
const profile = JSON.parse(readFileSync(profilePath, 'utf8'));
if (profile.resume) profile.resume = resolve(dirname(profilePath), profile.resume); // relative to the profile file, not the cwd

const browser = await chromium.launch({ headless: false });
const page = await browser.newPage();
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2000); // shortcut: fixed wait for JS-rendered forms, use a selector wait if flaky

const ask = process.env.GROQ_API_KEY ? askGroq : undefined;
const rl = createInterface({ input: process.stdin, output: process.stdout });
do {
  let fields = await scanFields(page);
  if (await openApply(page, fields)) fields = await scanFields(page);
  const report = await fillFields(page, fields, profile, ask);
  for (const r of report) console.log(`${r.status.padEnd(5)} ${r.key ?? '-'} <- "${r.text.slice(0, 40)}"${r.error ? ` (${r.error})` : ''}`);
  // Modals, logins and multi-step forms: open the next form yourself, then fill again.
} while ((await rl.question('\nEnter = fill again (after opening the form / next step), q = quit: ')).trim() !== 'q');
await browser.close();
rl.close();
