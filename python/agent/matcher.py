"""Maps a field's label text to a profile key. Order matters: first match wins.
To teach the agent a new field, add a line here and the key to data/profile.json.
"""
import re

RULES = [
    ("firstName", r"first.?name|given.?name|fname"),
    ("lastName", r"last.?name|sur.?name|family.?name|lname"),
    ("email", r"e-?mail"),
    ("phone", r"phone|mobile|contact.?number|tel\b"),
    ("linkedin", r"linkedin"),
    ("github", r"github"),
    ("portfolio", r"portfolio|website|personal.?site|url"),
    ("university", r"universit|college|school|institut"),
    ("degree", r"degree|qualification"),
    ("fieldOfStudy", r"field.?of.?study|\bmajor\b|branch|specializ|specialis"),
    ("graduationYear", r"graduat|passing.?year|year.?of.?passing"),
    ("gpa", r"\bc?gpa\b|percentage|\bgrade\b"),
    ("noticePeriod", r"notice.?period|availab|start.?date"),
    ("currentCompany", r"current.?(company|employer)|employer|organi[sz]ation"),
    ("currentTitle", r"current.?(title|role)|job.?title|designation"),
    ("yearsExperience", r"years.*experience|experience.*years|total.?experience"),
    ("city", r"\bcity\b|location|address"),
    ("country", r"country"),
    ("resume", r"resume|\bcv\b|curriculum"),
    ("fullName", r"full.?name|your.?name|\bname\b"),
]
_COMPILED = [(key, re.compile(pattern)) for key, pattern in RULES]


def match_field(text):
    for key, rx in _COMPILED:
        if rx.search(text):
            return key
    return None


# Fields that must never be filled: bot honeypots and newsletter signups.
def is_trap(text):
    return re.search(r"\bhp_|honeypot|newsletter|subscribe", text) is not None
