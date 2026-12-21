"""Step 1 (Look): describe every fillable field on the page, and open hidden forms."""
import re

from .matcher import is_trap

# Each field is tagged data-agent-id so the filler can target it from Python.
_SCAN_JS = r"""() => {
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
}"""

_APPLY = re.compile(r"^apply( now| for this job)?$", re.I)


def scan_fields(page):
    return page.evaluate(_SCAN_JS)


def open_apply(page, fields):
    """If the page shows no real fields yet (only traps like newsletter boxes), click its
    Apply button/link to reveal the form. Never fires when a form is already open, so it
    cannot hit a submit button. Returns True if it clicked."""
    if any(not is_trap(f["text"]) for f in fields):
        return False
    apply = page.get_by_role("button", name=_APPLY).or_(
        page.get_by_role("link", name=_APPLY)
    ).first
    try:
        if not apply.is_visible():
            return False
    except Exception:
        return False
    apply.click()
    page.wait_for_timeout(2000)  # shortcut: fixed wait for the form to render
    return True
