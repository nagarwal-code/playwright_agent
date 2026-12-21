import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { resolve, join } from 'node:path';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { matchField } from '../src/matcher.mjs';
import { scanFields, openApply } from '../src/scanner.mjs';
import { checkCloudflare } from '../src/challenge.mjs';
import { fillFields } from '../src/filler.mjs';

test('matcher: specific names beat generic "name"', () => {
  assert.equal(matchField('first name'), 'firstName');
  assert.equal(matchField('mobile number'), 'phone');
  assert.equal(matchField('why us?'), undefined);
  assert.equal(matchField('university / college name'), 'university');
  assert.equal(matchField('highest degree'), 'degree');
  assert.equal(matchField('field of study'), 'fieldOfStudy');
  assert.equal(matchField('year of graduation'), 'graduationYear');
  assert.equal(matchField('cgpa'), 'gpa');
  assert.equal(matchField('notice period'), 'noticePeriod');
  assert.equal(matchField('employer name'), 'currentCompany'); // education rules must not steal this
});

test('agent fills the fixture form and leaves free text alone', async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + resolve('tests/fixtures/form.html'));
  const resume = join(mkdtempSync(join(tmpdir(), 'agent-')), 'resume.pdf'); // throwaway file, so no resume lives in the repo's tests
  writeFileSync(resume, '%PDF-1.4');
  const profile = { firstName: 'Ada', email: 'ada@x.com', country: 'India', resume };
  const report = await fillFields(page, await scanFields(page), profile);
  assert.equal(await page.inputValue('[name=first_name]'), 'Ada');
  assert.equal(await page.inputValue('#e'), 'ada@x.com');
  assert.equal(await page.inputValue('select'), 'India');
  assert.equal(await page.inputValue('textarea'), '');
  assert.equal(report.filter((r) => r.status === 'fail').length, 0);
  await browser.close();
});

test('LLM fallback fills unmatched labels and skips keys the profile lacks', async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<label>Reach me on <input id="a"></label><label>Mystery <input id="b"></label>');
  const ask = async (labels) => Object.fromEntries(labels.map((l) => [l, l.includes('reach') ? 'email' : 'salary']));
  const report = await fillFields(page, await scanFields(page), { email: 'ada@x.com' }, ask);
  assert.equal(await page.inputValue('#a'), 'ada@x.com');
  assert.equal(await page.inputValue('#b'), '');
  await browser.close();
});

test('fills education fields from the profile', async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(`<label>University <input id="u"></label><label>Degree <select id="d"><option>Select</option><option>B.Tech</option></select></label>
    <label>Field of study <input id="f"></label><label>Graduation year <input id="y"></label><label>CGPA <input id="g"></label>`);
  const profile = { university: 'IIT Indore', degree: 'B.Tech', fieldOfStudy: 'CS', graduationYear: '2025', gpa: '8.5' };
  await fillFields(page, await scanFields(page), profile);
  assert.deepEqual(
    await Promise.all(['#u', '#d', '#f', '#y', '#g'].map((s) => page.inputValue(s))),
    ['IIT Indore', 'B.Tech', 'CS', '2025', '8.5'],
  );
  await browser.close();
});

test('never fills honeypot or newsletter fields, even if the LLM maps them', async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<input name="hp_check" id="h"><input type="email" placeholder="Subscribe to our newsletter" id="n"><input type="email" placeholder="Email" id="e">');
  const ask = async (labels) => Object.fromEntries(labels.map((l) => [l, 'email']));
  await fillFields(page, await scanFields(page), { email: 'ada@x.com' }, ask);
  assert.equal(await page.inputValue('#h'), '');
  assert.equal(await page.inputValue('#n'), '');
  assert.equal(await page.inputValue('#e'), 'ada@x.com');
  await browser.close();
});

test('openApply reveals a hidden form, and never clicks when a real form is open', async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<input placeholder="Subscribe to our newsletter"><button onclick="document.body.insertAdjacentHTML(\'beforeend\',\'<input placeholder=Email>\')">Apply Now</button>');
  assert.equal(await openApply(page, await scanFields(page)), true);
  assert.equal((await scanFields(page)).length, 2);
  assert.equal(await openApply(page, await scanFields(page)), false); // form is open now
  await browser.close();
});

test('checkCloudflare reports none / pending / verified, without touching the widget', async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<input name="email">');
  assert.equal(await checkCloudflare(page), 'NO_CHALLENGE');
  await page.setContent('<div class="cf-turnstile"></div><input type="hidden" name="cf-turnstile-response" value="">');
  assert.equal(await checkCloudflare(page), 'CHALLENGE_PENDING');
  await page.evaluate(() => { document.querySelector('[name=cf-turnstile-response]').value = 'tok'; });
  assert.equal(await checkCloudflare(page), 'POTENTIALLY_VERIFIED');
  await browser.close();
});
