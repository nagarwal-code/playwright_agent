// Maps a field's label text to a profile key. Order matters: first match wins.
// To teach the agent a new field, add a line here and the key to data/profile.json.
const RULES = [
  ['firstName', /first.?name|given.?name|fname/],
  ['lastName', /last.?name|sur.?name|family.?name|lname/],
  ['email', /e-?mail/],
  ['phone', /phone|mobile|contact.?number|tel\b/],
  ['linkedin', /linkedin/],
  ['github', /github/],
  ['portfolio', /portfolio|website|personal.?site|url/],
  ['university', /universit|college|school|institut/],
  ['degree', /degree|qualification/],
  ['fieldOfStudy', /field.?of.?study|\bmajor\b|branch|specializ|specialis/],
  ['graduationYear', /graduat|passing.?year|year.?of.?passing/],
  ['gpa', /\bc?gpa\b|percentage|\bgrade\b/],
  ['noticePeriod', /notice.?period|availab|start.?date/],
  ['currentCompany', /current.?(company|employer)|employer|organi[sz]ation/],
  ['currentTitle', /current.?(title|role)|job.?title|designation/],
  ['yearsExperience', /years.*experience|experience.*years|total.?experience/],
  ['city', /\bcity\b|location|address/],
  ['country', /country/],
  ['resume', /resume|\bcv\b|curriculum/],
  ['fullName', /full.?name|your.?name|\bname\b/],
];

export const matchField = (text) => RULES.find(([, re]) => re.test(text))?.[0];

// Fields that must never be filled: bot honeypots and newsletter signups.
export const isTrap = (text) => /\bhp_|honeypot|newsletter|subscribe/.test(text);
