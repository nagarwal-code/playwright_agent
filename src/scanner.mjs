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
