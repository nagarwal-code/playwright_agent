import { isTrap } from './matcher.mjs';

// Step 1 (Look): describe every fillable field on the page.
// Each field is tagged data-agent-id so the filler can target it from Node.
export function scanFields(page) {
  return page.evaluate(() => {
    const out = [];
    document.querySelectorAll('input, textarea, select').forEach((el, i) => {
      const type = (el.type || el.tagName).toLowerCase();
      if (['hidden', 'submit', 'button', 'password', 'checkbox', 'radio'].includes(type)) return;
      if (type !== 'file' && !el.offsetParent) return; // invisible (file inputs are hidden by design)
      el.setAttribute('data-agent-id', i);
      const label = [...(el.labels || [])].map((l) => l.innerText).join(' ');
      out.push({
        id: i,
        type,
        tag: el.tagName.toLowerCase(),
        filled: el.tagName === 'SELECT' ? el.selectedIndex > 0 : type !== 'file' && !!el.value,
        text: [label, el.getAttribute('aria-label'), el.placeholder, el.name, el.id, el.autocomplete]
          .join(' ').toLowerCase().replace(/\s+/g, ' ').trim(),
      });
    });
    return out;
  });
}

// If the page shows no real fields yet (only traps like newsletter boxes), click its Apply button/link to reveal the form.
// Never fires when a form is already open, so it cannot hit a submit button. Returns true if it clicked.
export async function openApply(page, fields) {
  if (fields.some((f) => !isTrap(f.text))) return false;
  const apply = page.getByRole('button', { name: /^apply( now| for this job)?$/i }).or(page.getByRole('link', { name: /^apply( now| for this job)?$/i })).first();
  if (!(await apply.isVisible().catch(() => false))) return false;
  await apply.click();
  await page.waitForTimeout(2000); // shortcut: fixed wait for the form to render
  return true;
}
