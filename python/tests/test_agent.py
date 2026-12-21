import tempfile
from pathlib import Path

import pytest
from playwright.sync_api import sync_playwright

from agent.challenge import check_cloudflare
from agent.filler import fill_fields
from agent.matcher import match_field
from agent.scanner import open_apply, scan_fields

ROOT = Path(__file__).resolve().parents[2]  # python/tests -> python -> repo root
FORM = (ROOT / "tests" / "fixtures" / "form.html").as_uri()


@pytest.fixture
def page():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        pg = browser.new_page()
        yield pg
        browser.close()


def test_matcher_rules():
    assert match_field("first name") == "firstName"
    assert match_field("mobile number") == "phone"
    assert match_field("why us?") is None
    assert match_field("university / college name") == "university"
    assert match_field("highest degree") == "degree"
    assert match_field("field of study") == "fieldOfStudy"
    assert match_field("year of graduation") == "graduationYear"
    assert match_field("cgpa") == "gpa"
    assert match_field("notice period") == "noticePeriod"
    assert match_field("employer name") == "currentCompany"  # education rules must not steal this


def test_fills_fixture_and_leaves_free_text_alone(page):
    page.goto(FORM)
    resume = Path(tempfile.mkdtemp()) / "resume.pdf"
    resume.write_text("%PDF-1.4")
    profile = {"firstName": "Ada", "email": "ada@x.com", "country": "India", "resume": str(resume)}
    report = fill_fields(page, scan_fields(page), profile)
    assert page.input_value("[name=first_name]") == "Ada"
    assert page.input_value("#e") == "ada@x.com"
    assert page.input_value("select") == "India"
    assert page.input_value("textarea") == ""
    assert len([r for r in report if r["status"] == "fail"]) == 0


def test_llm_fallback_fills_unmatched_and_skips_missing_keys(page):
    page.set_content('<label>Reach me on <input id="a"></label><label>Mystery <input id="b"></label>')

    def ask(labels, keys):
        return {l: ("email" if "reach" in l else "salary") for l in labels}

    fill_fields(page, scan_fields(page), {"email": "ada@x.com"}, ask)
    assert page.input_value("#a") == "ada@x.com"
    assert page.input_value("#b") == ""


def test_fills_education_fields(page):
    page.set_content(
        '<label>University <input id="u"></label>'
        '<label>Degree <select id="d"><option>Select</option><option>B.Tech</option></select></label>'
        '<label>Field of study <input id="f"></label>'
        '<label>Graduation year <input id="y"></label>'
        '<label>CGPA <input id="g"></label>'
    )
    profile = {"university": "IIT Indore", "degree": "B.Tech", "fieldOfStudy": "CS",
               "graduationYear": "2025", "gpa": "8.5"}
    fill_fields(page, scan_fields(page), profile)
    assert [page.input_value(s) for s in ["#u", "#d", "#f", "#y", "#g"]] == \
        ["IIT Indore", "B.Tech", "CS", "2025", "8.5"]


def test_never_fills_honeypot_or_newsletter(page):
    page.set_content(
        '<input name="hp_check" id="h">'
        '<input type="email" placeholder="Subscribe to our newsletter" id="n">'
        '<input type="email" placeholder="Email" id="e">'
    )

    def ask(labels, keys):
        return {l: "email" for l in labels}

    fill_fields(page, scan_fields(page), {"email": "ada@x.com"}, ask)
    assert page.input_value("#h") == ""
    assert page.input_value("#n") == ""
    assert page.input_value("#e") == "ada@x.com"


def test_open_apply_reveals_form_and_never_clicks_when_open(page):
    page.set_content(
        '<input placeholder="Subscribe to our newsletter">'
        "<button onclick=\"document.body.insertAdjacentHTML('beforeend','<input placeholder=Email>')\">Apply Now</button>"
    )
    assert open_apply(page, scan_fields(page)) is True
    assert len(scan_fields(page)) == 2
    assert open_apply(page, scan_fields(page)) is False  # form is open now


def test_check_cloudflare_reports_status_without_touching_widget(page):
    page.set_content('<input name="email">')
    assert check_cloudflare(page) == "NO_CHALLENGE"
    page.set_content('<div class="cf-turnstile"></div><input type="hidden" name="cf-turnstile-response" value="">')
    assert check_cloudflare(page) == "CHALLENGE_PENDING"
    page.evaluate("() => { document.querySelector('[name=cf-turnstile-response]').value = 'tok'; }")
    assert check_cloudflare(page) == "POTENTIALLY_VERIFIED"
