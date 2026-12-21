import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { matchField } from '../src/matcher.mjs';
import { scanFields } from '../src/scanner.mjs';
import { fillFields } from '../src/filler.mjs';

test('matcher: specific names beat generic "name"', () => {
  assert.equal(matchField('first name'), 'firstName');
  assert.equal(matchField('mobile number'), 'phone');
  assert.equal(matchField('why us?'), undefined);
});

test('agent fills the fixture form and leaves free text alone', async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + resolve('tests/form.html'));
  const profile = { firstName: 'Ada', email: 'ada@x.com', country: 'India', resume: resolve('tests/resume.pdf') };
  const report = await fillFields(page, await scanFields(page), profile);
  assert.equal(await page.inputValue('[name=first_name]'), 'Ada');
  assert.equal(await page.inputValue('#e'), 'ada@x.com');
  assert.equal(await page.inputValue('select'), 'India');
  assert.equal(await page.inputValue('textarea'), '');
  assert.equal(report.filter((r) => r.status === 'fail').length, 0);
  await browser.close();
});
