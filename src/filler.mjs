import { existsSync } from 'node:fs';
import { matchField, isTrap } from './matcher.mjs';

// Steps 2+3 (Decide, Act): match each field to a profile value and fill it.
// `ask(labels, keys)` is an optional LLM fallback for labels the rules miss (see llm.mjs).
// Returns a report: [{ status: 'fill'|'skip'|'fail', key, text, error? }]
export async function fillFields(page, fields, profile, ask) {
  const report = [];
  const keyOf = (f) => (isTrap(f.text) ? undefined : f.type === 'file' ? 'resume' : matchField(f.text));
  const guesses = {};
  const unknown = [...new Set(fields.filter((f) => !f.filled && !isTrap(f.text) && !keyOf(f)).map((f) => f.text))];
  if (ask && unknown.length) {
    const keys = Object.keys(profile).filter((k) => profile[k] && k !== 'resume');
    try { Object.assign(guesses, await ask(unknown, keys)); }
    catch (e) { console.error(`LLM fallback skipped: ${e.message}`); }
  }
  for (const f of fields) {
    const key = keyOf(f) ?? (isTrap(f.text) ? undefined : guesses[f.text]);
    const value = key && profile[key];
    if (!value || f.filled) { report.push({ status: 'skip', key, text: f.text }); continue; }
    const el = page.locator(`[data-agent-id="${f.id}"]`);
    try {
      if (f.type === 'file') {
        if (!existsSync(value)) throw new Error(`file not found: ${value}`);
        await el.setInputFiles(value);
      } else if (f.tag === 'select') {
        await el.selectOption({ label: value }).catch(() => el.selectOption({ value }));
      } else {
        await el.fill(value);
      }
      report.push({ status: 'fill', key, text: f.text });
    } catch (e) {
      report.push({ status: 'fail', key, text: f.text, error: e.message.split('\n')[0] });
    }
  }
  return report;
}
