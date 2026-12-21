"""Steps 2+3 (Decide, Act): match each field to a profile value and fill it.

`ask(labels, keys)` is an optional LLM fallback for labels the rules miss (see llm.py).
Returns a report: [{"status": "fill"|"skip"|"fail", "key", "text", "error"?}]
"""
import os

from .matcher import is_trap, match_field


def fill_fields(page, fields, profile, ask=None):
    report = []

    def key_of(f):
        if is_trap(f["text"]):
            return None
        return "resume" if f["type"] == "file" else match_field(f["text"])

    guesses = {}
    unknown = list({f["text"] for f in fields
                    if not f["filled"] and not is_trap(f["text"]) and not key_of(f)})
    if ask and unknown:
        keys = [k for k, v in profile.items() if v and k != "resume"]
        try:
            guesses.update(ask(unknown, keys))
        except Exception as e:  # LLM is a best-effort fallback; rules still apply
            print(f"LLM fallback skipped: {e}")

    for f in fields:
        key = key_of(f) or (None if is_trap(f["text"]) else guesses.get(f["text"]))
        value = profile.get(key) if key else None
        if not value or f["filled"]:
            report.append({"status": "skip", "key": key, "text": f["text"]})
            continue
        el = page.locator(f'[data-agent-id="{f["id"]}"]')
        try:
            if f["type"] == "file":
                if not os.path.exists(value):
                    raise Exception(f"file not found: {value}")
                el.set_input_files(value)
            elif f["tag"] == "select":
                try:
                    el.select_option(label=value)
                except Exception:
                    el.select_option(value=value)
            else:
                el.fill(value)
            report.append({"status": "fill", "key": key, "text": f["text"]})
        except Exception as e:
            report.append({"status": "fail", "key": key, "text": f["text"],
                           "error": str(e).split("\n")[0]})
    return report
