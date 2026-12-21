"""Usage: python -m agent.cli <job-form-url> [profile.json]
Fills known fields on a job application page. NEVER submits: you review and click Submit.
"""
import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

from .challenge import check_cloudflare
from .filler import fill_fields
from .llm import ask_groq
from .matcher import is_trap
from .scanner import open_apply, scan_fields


def main():
    args = sys.argv[1:]
    if not args:
        print("Usage: python -m agent.cli <url> [profile.json]")
        sys.exit(1)
    url = args[0]
    profile_path = Path(args[1] if len(args) > 1 else "data/profile.json")
    profile = json.loads(profile_path.read_text())
    if profile.get("resume"):  # relative to the profile file, not the cwd
        profile["resume"] = str((profile_path.parent / profile["resume"]).resolve())

    ask = ask_groq if os.environ.get("GROQ_API_KEY") else None
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)
        page = browser.new_page()
        page.goto(url, wait_until="domcontentloaded")
        page.wait_for_timeout(2000)  # shortcut: fixed wait for JS-rendered forms

        while True:
            fields = scan_fields(page)
            if open_apply(page, fields):
                fields = scan_fields(page)
            report = fill_fields(page, fields, profile, ask)
            for r in report:
                err = f' ({r["error"]})' if r.get("error") else ""
                print(f'{r["status"]:<5} {r.get("key") or "-"} <- "{r["text"][:40]}"{err}')

            status = check_cloudflare(page)
            if status == "POTENTIALLY_VERIFIED":
                print("Human check completed. Checking whether the application page is accessible...")
                loaded = any(not is_trap(f["text"]) for f in scan_fields(page))
                print("Application form is loaded: review it and submit yourself." if loaded
                      else "Form not found on the page: something may have reloaded.")
            elif status == "CHALLENGE_PENDING":
                print("\nHuman check pending: complete it yourself, then press Enter to re-check.")

            # Modals, logins and multi-step forms: open the next form yourself, then fill again.
            if input("\nEnter = fill again (after opening the form / next step), q = quit: ").strip() == "q":
                break
        browser.close()


if __name__ == "__main__":
    main()
