// house.test.mjs — the page holds to the AI Native house standard and cannot drift back: the seven-rule ship gate
// and the reading check, both vendored from the house standard; the page is exactly what tools/build-house.mjs builds
// from page/legacy.html and the records; nothing the old page had is lost; the page script is the old one with exactly
// the one stated change; and opening the page asks no other site for anything.
// Run: node --test house.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import STANDARD from './vendor/house/standard.mjs';
import { check as plain } from './vendor/house/plain.mjs';
import { build, changedScript, SCRIPT_FROM, SCRIPT_TO } from './tools/build-house.mjs';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const legacy = readFileSync(new URL('./page/legacy.html', import.meta.url), 'utf8');
const flat = (h) => h.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

test('the page passes all seven house-standard rules', () => {
  const r = STANDARD.check(html);
  assert.equal(r.pass, true, 'house rules failed:\n  ' + r.rules.filter((x) => !x.pass).map((x) => `${x.id} ${x.name}: ${x.why}`).join('\n  '));
});

test('a twelve-year-old can read what greets a visitor (the house reading check)', () => {
  const r = plain(html);
  assert.equal(r.pass, true, 'reading check failed:\n  ' + r.rules.filter((x) => !x.pass).map((x) => `${x.id} ${x.name}: ${x.why}`).join('\n  '));
});

test('index.html is exactly what tools/build-house.mjs builds (run it after any record changes)', () => {
  assert.equal(html, build(), 'index.html drifted: run node tools/build-house.mjs');
});

test('nothing the old page had is lost: every part, every word', () => {
  for (const m of legacy.matchAll(/<h2 id="([\w-]+)">/g)) assert.match(html, new RegExp('<h2 id="' + m[1] + '">'), 'part ' + m[1]);
  const have = flat(html);
  const body = legacy.slice(legacy.indexOf('<body'));
  const lost = [...new Set(flat(body).split(' ').filter((w) => w.length > 3 && !have.includes(w)))];
  assert.deepEqual(lost, [], 'the old page lost words');
});

test('the page script is the old one with exactly the stated change (the badge pictures), nothing else', () => {
  const was = legacy.match(/<script type="module">[\s\S]*?<\/script>/)[0];
  const now = html.match(/<script type="module">[\s\S]*?<\/script>/)[0];
  assert.equal(now, changedScript(was));
  assert.ok(was.includes(SCRIPT_FROM) && now.includes(SCRIPT_TO) && !now.includes(SCRIPT_FROM));
});

test('opening the page asks no other site for anything', () => {
  // (the "Certify your shelf" part still SHOWS sellers the badge markdown as text; text is not a request)
  assert.doesNotMatch(html, /<img\b[^>]*img\.shields\.io/i, 'no badge picture from another site');
  assert.doesNotMatch(html.match(/<script type="module">[\s\S]*?<\/script>/)[0], /img\.shields\.io/, 'the page script draws no outside badge');
  assert.doesNotMatch(html, /<(img|script|iframe|source|video|audio)\b[^>]*\bsrc="https?:/i, 'no outside src');
  assert.doesNotMatch(html, /<link\b[^>]*\brel="(stylesheet|preload|icon|modulepreload)"/i, 'no outside stylesheet or preload');
  assert.doesNotMatch(html.replace(/<script[\s\S]*?<\/script>/g, ''), /url\(\s*['"]?https?:/, 'no outside url() in styles');
  const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(csp, /img-src 'self' data:/);
  assert.match(csp, /font-src 'self'/);
  assert.doesNotMatch(csp.replace(/connect-src[^;]*/, ''), /https?:/, 'only a check you start may fetch a shelf on another site');
});

test('the credit line, the supplier, and the name Kar are on the page', () => {
  assert.ok(flat(html).includes('Powered by the Konomi architecture, created by Thomas Frumkin.'));
  assert.ok(flat(html).includes('AI Native Solutions'));
  assert.ok(flat(html).includes('Built by Kar'));
});
