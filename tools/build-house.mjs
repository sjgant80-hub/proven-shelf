// tools/build-house.mjs — build index.html to the AI Native house standard, from page/legacy.html (the page exactly as
// it was before the house standard, kept as this build's source) and this repository's own records.
//   node tools/build-house.mjs           write index.html
//   node tools/build-house.mjs --check   exit 1 if index.html is not what this script builds
//
// Nothing of the old page is dropped. Its "Re-run a shelf's claim" panel is the glass and stays open; its first
// introduction, every other part and its footer are folded behind a click, each in full. Its styles are kept for its
// own content only, scoped under .legacy. Two changes reach outside requests, and nothing else is changed:
//   1. the old header's witness badge was a picture fetched from img.shields.io; it is drawn here, on the page, from
//      this repository's own witness-badge.json (the same label and words), so no other site is asked for anything;
//   2. ONE line of the page script drew each certified shelf's badge as a picture from img.shields.io on every load.
//      It now draws the badge on the page from the shelf's own badge file when that file is on this site, and links
//      to it otherwise. That one line (and the small function it calls) is the only change to the page script;
//      house.test.mjs holds the script to "the old script with exactly this change".
// Every number in the house layer is computed here from the records (certified.json, witness-verdict.json, the
// badge file). Nothing is typed.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scope } from '../vendor/house/scope.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8').split('\r\n').join('\n');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const CREDIT = 'Powered by the Konomi architecture, created by Thomas Frumkin.';
const SUPPLIER = '<a href="https://www.ai-nativesolutions.com">AI Native Solutions</a>';
const SITE = 'https://sjgant80-hub.github.io';

// ---- the old page, taken apart (nothing is thrown away) ----------------------------------------------------------
const OLD = read('page/legacy.html');
const pick = (re, what) => { const m = OLD.match(re); if (!m) throw new Error('page/legacy.html has no ' + what); return m; };
const oldCss = pick(/<style>([\s\S]*?)<\/style>/, 'style sheet')[1];
const title = pick(/<title>([^<]*)<\/title>/, 'title')[1];
const description = pick(/<meta name="description" content="([^"]*)">/, 'description')[1];
const canonical = pick(/<link rel="canonical" href="([^"]+)">/, 'canonical link')[1];
const header = pick(/<header>([\s\S]*?)<\/header>/, 'header')[1];
const footer = pick(/<footer>([\s\S]*?)<\/footer>/, 'footer')[1];
const oldScript = pick(/<script type="module">[\s\S]*?<\/script>/, 'module script')[0];
// the parts between the header and the footer: each is an <h2 id> and what follows it, up to the next one
const middle = OLD.slice(OLD.indexOf('</header>') + '</header>'.length, OLD.indexOf('<footer>'));
const starts = [...middle.matchAll(/<h2 id="([\w-]+)">/g)].map((m) => ({ id: m[1], at: m.index }));
const parts = starts.map((s, i) => ({ id: s.id, html: middle.slice(s.at, i + 1 < starts.length ? starts[i + 1].at : middle.length).trim(), title: text((middle.slice(s.at).match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [, s.id])[1]) }));
if (!parts.some((p) => p.id === 'verify')) throw new Error('page/legacy.html has no "verify" part (the glass)');

// ---- change 1: the header's witness badge, drawn from this repository's own badge file ---------------------------
const W = JSON.parse(read('witness-badge.json'));
const SHIELD = { brightgreen: '#3ddc84', green: '#3ddc84', yellow: '#ffcf6a', orange: '#ffa14a', red: '#ff6b6b', lightgrey: '#8696a6' };
const badgeImg = /<img src="https:\/\/img\.shields\.io\/endpoint\?url=[^"]*witness-badge\.json" alt="([^"]*)">/;
if (!badgeImg.test(header)) throw new Error('the old header no longer has its witness badge picture');
const introHtml = header
  .replace(badgeImg, (all, alt) => `<a class="shield" href="witness-badge.json" title="${alt}"><span class="l">${esc(W.label)}</span><span class="m" style="background:${SHIELD[W.color] || '#8696a6'}">${esc(W.message)}</span></a>`)
  .replace(/<h1>([\s\S]*?)<\/h1>/, '<p><b>$1</b></p>');

// ---- change 2: one line of the page script ------------------------------------------------------------------------
export const SCRIPT_FROM = `'<td><img src="https://img.shields.io/endpoint?url=' + encodeURIComponent(s.badge) + '" alt="proven shelf badge for ' + esc(s.shelf) + '" height="20"></td>' +`;
export const SCRIPT_TO = `'<td><a class="shield" href="' + esc(s.badge) + '" data-badge="' + esc(s.badge) + '" title="proven shelf badge for ' + esc(s.shelf) + '">badge</a></td>' +`;
export const SCRIPT_FILL = `
  // badges are drawn here from each shelf's own badge file when it is on this site, so the page asks no other site for
  // a picture; a badge kept elsewhere stays a link to its file
  async function fillBadges(box) {
    for (const a of box.querySelectorAll('a.shield[data-badge]')) {
      let u; try { u = new URL(a.dataset.badge, location.href); } catch { continue; }
      if (u.origin !== location.origin) continue;
      try {
        const b = await (await fetch(u, { cache: 'no-store' })).json();
        a.innerHTML = '<span class="l">' + esc(b.label) + '</span><span class="m">' + esc(b.message) + '</span>';
      } catch { /* the link stays */ }
    }
  }
`;
export const SCRIPT_CALL_FROM = `      for (const btn of box.querySelectorAll('button[data-r]')) {`;
export const SCRIPT_CALL_TO = `      fillBadges(box);\n      for (const btn of box.querySelectorAll('button[data-r]')) {`;
export function changedScript(s) {
  if (!s.includes(SCRIPT_FROM) || !s.includes(SCRIPT_CALL_FROM)) throw new Error('the page script changed: the badge line was not found');
  return s.replace(SCRIPT_FROM, SCRIPT_TO).replace(SCRIPT_CALL_FROM, SCRIPT_CALL_TO).replace("  const $ = (id) => document.getElementById(id);", "  const $ = (id) => document.getElementById(id);" + SCRIPT_FILL.replace(/\n$/, ''));
}
const moduleScript = changedScript(oldScript);

// ---- the records ---------------------------------------------------------------------------------------------------
const reg = JSON.parse(read('certified.json'));
const shelves = Array.isArray(reg.shelves) ? reg.shelves : [];
const ours = (s) => { try { return new URL(s.pages).origin === SITE; } catch { return false; } };
const own = shelves.filter(ours).length, outside = shelves.length - own;
const V = JSON.parse(read('witness-verdict.json')).summary;
const gated = V.perFile.map((f) => ({ file: f.file, killed: f.killed, total: f.total, clean: f.clean && f.survived === 0 }));
const gateClean = V.clean === true && V.survived === 0;
const latest = shelves.map((s) => s.certified).filter(Boolean).sort().at(-1) || '';

// ---- the house layer -----------------------------------------------------------------------------------------------
const num = (n, cls) => `<span class="${cls}">${esc(n)}</span>`;
const of = (a, b, cls) => `${num(a, cls)}<span class="was" style="font-size:.42em"> of ${esc(b)}</span>`;
const receipts = [
  { n: num(fmt(shelves.length), 'now'), lab: shelves.length === 1 ? 'shelf certified so far. It is checked again on every change and every week.' : 'shelves certified so far. Each is checked again on every change and every week.', src: 'certified.json', what: 'the list of certified shelves' },
  { n: of(fmt(V.killed), fmt(V.mutants), gateClean ? 'now' : 'bad'), lab: gateClean ? 'planted breaks in the gate’s own code that its tests caught. None got through.' : 'planted breaks in the gate’s own code that its tests caught. Some got through.', src: 'witness-verdict.json', what: 'the test of the tests' },
  { n: num(fmt(outside), outside ? 'now' : 'bad'), lab: outside ? `shelves certified for other sellers, not run by us.` : 'shelves from other sellers certified so far. The only certified shelf is our own. Shown in red until another seller joins.', src: 'certified.json', what: 'who runs each shelf' },
];
const receiptsHtml = receipts.map((r) => `<div class="stat reveal"><div class="n">${r.n}</div><div class="lab">${esc(r.lab)}</div><a class="src" href="${r.src}">receipt: ${esc(r.what)} ↗</a></div>`).join('');

const PART = {
  'shelf-gate.mjs': ['The gate', 'checks every listing has a proof anyone can run again, and works out the shelf’s certificate'],
};
const partRows = gated.map((g, i) => { const [nm, line] = PART[g.file] || [g.file, 'a part of this build']; return `<div class="srow${g.clean ? '' : ' red'}" title="${esc(g.file)}"><div class="d">${String(i + 1).padStart(2, '0')}</div><div class="nm"><b>${esc(nm)}</b><span>${esc(line)}</span>${g.clean ? `<span class="tag cy">${fmt(g.killed)} of ${fmt(g.total)} breaks caught</span>` : `<span class="tag rd">${fmt(g.killed)} of ${fmt(g.total)} caught</span>`}</div></div>`; });
// the parts that run the gate rather than add to it: listed for what they do, with no tag (nothing measured on its own)
const PLAIN_PARTS = [
  ['shelf-cli.mjs', 'The command line', 'runs the gate on your shelf, and checks anyone’s certificate'],
  ['action.yml', 'The CI step', 'runs the gate on every change to your shelf, so a broken listing fails the build'],
  ['certify.mjs', 'The weekly re-check', `fetches each certified shelf again and runs the gate. If one stops proving, the check fails and says so. Today it re-checks ${shelves.length === 1 ? 'one shelf' : fmt(shelves.length) + ' shelves'}.`],
];
const partsHtml = partRows.concat(PLAIN_PARTS.map(([file, nm, line], i) => `<div class="srow" title="${esc(file)}"><div class="d">${String(gated.length + i + 1).padStart(2, '0')}</div><div class="nm"><b>${esc(nm)}</b><span>${esc(line)}</span></div></div>`)).join('');

const ROLES = [
  ['AI agents that buy', 'Prefer a shelf where every item carries a proof you can run, not a promise you have to trust.', ['for-agents', 'Why it matters to an agent']],
  ['Shops that sell to agents', 'Show buyers that every listing works. A broken listing fails your own build before a buyer sees it.', ['adopt', 'Certify your shelf']],
  ['Marketplaces', 'Hold every seller to the same check, and show which shelves pass it.'],
  ['The engineer', 'One step in CI, the checks that run on every change, and one command. Mint the certificate once and show the badge.'],
  ['Security and risk', 'A claim anyone can check again, with the exact rules it was held to. No account and no secret.'],
  ['The person who signs off', 'A shelf that proves itself every week, and says plainly when it cannot.'],
];
const rolesHtml = ROLES.map(([r, l, link]) => `<div class="act reveal"><b>${esc(r)}</b><p>${esc(l)}${link ? ` <a href="#${link[0]}">${esc(link[1])}</a>.` : ''}</p></div>`).join('');

// the buyer walk of this page: the local model's readings and Kar's check of every point it raised
const walk = (() => { try { return JSON.parse(read('data/walk-house.json')); } catch { return null; } })();
const walkHtml = !walk ? '<p>No buyer walk is recorded for this version of the page.</p>' : (() => {
  const fixed = walk.points.filter((x) => x.outcome === 'fixed').length, kept = walk.points.length - fixed;
  const head = `<p>A local AI model (${esc(walk.model)}) read this page cold as ${walk.buyers.length} buyers, part by part: ${walk.readings} readings. It is a first check, not a customer's opinion. Kar checked each point it raised against the page.</p>`
    + `<p>It read the page as it was before the fixes below.</p>`
    + `<p>${walk.points.length === 0 ? 'It raised no point that needed a change.' : `It raised ${walk.points.length} points. ${fixed} ${fixed === 1 ? 'was' : 'were'} fixed on this page, and ${kept} ${kept === 1 ? 'was' : 'were'} not changed, each for the reason given.`}</p>`;
  const list = walk.points.map((x) => `<li><b>${x.outcome === 'fixed' ? 'Fixed' : 'Not changed'}.</b> ${esc(x.point)} <span class="muted">${esc(x.why)}</span></li>`).join('');
  return head + (list ? `<ul class="walk">${list}</ul>` : '') + '<p><a class="src" href="data/walk-house-raw.json">receipt: every reading, word for word ↗</a></p>';
})();

// the glass: the old "Re-run a shelf's claim" part, open
const GLASS = parts.find((p) => p.id === 'verify').html;
const fold = (summary, body, id) => `<details class="fold"${id ? ` id="${id}"` : ''}><summary>${esc(summary)}</summary><div class="legacy">${body}</div></details>`;
const footerHtml = footer;
const folds = [fold('The original introduction', introHtml, 'fold-intro')]
  .concat(parts.filter((p) => p.id !== 'verify').map((p) => fold(p.title, p.html, 'fold-' + p.id)))
  .concat([fold('The original footer', footerHtml, 'fold-footer')]).join('\n');
const jump = [['verify', 'Re-run a shelf'], ...parts.filter((p) => p.id !== 'verify').map((p) => [p.id, p.title])]
  .map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('');

const faces = shelves.map(() => true).concat(gated.map((g) => g.clean)).concat([outside > 0]);
const labels = shelves.map((s) => `${s.shelf} · certified ${s.certified}, re-checked every week`).concat(gated.map((g) => `${(PART[g.file] || [g.file])[0]} · ${g.killed} of ${g.total} breaks caught`)).concat([outside ? `${outside} shelves from other sellers` : 'No shelf from another seller yet · kept in red']);
const facet = `${shelves.length} ${shelves.length === 1 ? 'shelf' : 'shelves'} proven · ${outside ? outside + ' from other sellers' : 'none yet from another seller'} · point at the crystal to read each face`;

function inline(ns, file) {
  const src = read(file);
  const names = [...src.matchAll(/^export (?:async )?(?:function|const|let|class) (\w+)/gm)].map((x) => x[1]);
  const code = src.split('\n').filter((l) => !l.startsWith('export default ')).map((l) => l.replace(/^export /, '')).join('\n').trim();
  return `// ${file}, inlined byte for byte (export removed)\nconst ${ns} = (() => {\n${code}\nreturn { ${names.join(', ')} };\n})();`;
}

const LEGACY_DARK = '.legacy{--bg:transparent;--panel:#081320;--panel2:#060e18;--ink:#e9f2f6;--dim:#aebecb;--line:rgba(174,190,203,.18);--green:#49e8c8;--red:#ff6b6b;--amber:#ffcf6a;--link:#49e8c8;--mono:\'JetBrains Mono\',ui-monospace,monospace;color:var(--ink)}';
const LOCAL_CSS = `
@media(max-width:760px){.hero .hero-in{padding-bottom:84px}}
.jump{display:flex;flex-wrap:wrap;gap:6px 8px;padding:18px 0 4px}
.jump a{display:inline-flex;align-items:center;min-height:36px;padding:0 12px;border:1px solid rgba(174,190,203,.18);border-radius:999px;color:var(--soft);text-decoration:none;font:500 .88rem var(--mono,'JetBrains Mono',monospace)}
.jump a:hover,.jump a:focus-visible{color:var(--cyan);border-color:var(--cyan)}
.steps-now{margin:0;padding-left:1.2em;color:var(--soft)}.steps-now li{margin:.35em 0}
.glass .legacy h2{margin-top:0}
.glass .legacy input{max-width:100%}
details.fold{border:1px solid rgba(174,190,203,.14);border-radius:12px;margin:10px 0;background:rgba(8,19,32,.6)}
details.fold>summary{padding:14px 16px;cursor:pointer;font-weight:600;min-height:44px;display:flex;align-items:center}
details.fold>.legacy{padding:0 16px 16px;overflow-x:auto}
details.fold>.legacy>h2:first-child{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.legacy .panel{overflow-x:auto}
.acts .act b{display:block;color:var(--ink);margin-bottom:.3em}
.acts .act p{margin:0;color:var(--soft)}
a.shield{display:inline-flex;border-radius:4px;overflow:hidden;font:600 12px/20px var(--mono,'JetBrains Mono',monospace);text-decoration:none;vertical-align:middle}
a.shield .l{background:#3a4654;color:#fff;padding:0 7px}a.shield .m{background:#3ddc84;color:#06130b;padding:0 7px}
ul.walk li{margin:.4em 0}
`;

const policy = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https:; object-src 'none'; base-uri 'none'; form-action 'none'";

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${canonical}">
<style>
${read('vendor/house/house.css').trim()}
/* the old page's own styles, for its own content only (scope() from the house standard) */
${scope(oldCss)}
${LEGACY_DARK}
${LOCAL_CSS.trim()}
</style>
</head>
<body>
<header class="hero" id="top">
  <canvas id="crystal" role="img" aria-label="A crystal of faces. Each lit face is one of this build's records: cyan when it holds, red when it is not there yet and is kept in view."></canvas>
  <div class="hero-shade"></div>
  <div class="wrap hero-in">
    <p class="eyebrow reveal">For shops that sell to AI agents</p>
    <h1>Every listing carries a proof. <em>Run it yourself.</em></h1>
    <p class="lede reveal">AI agents can already check who a seller is, through ID and payment checks. Nobody checks that what they sell actually works. A proven shelf is a shop list where every item carries a proof: a way to make its claim happen again yourself.</p>
  </div>
  <p class="facet" id="facet" aria-live="polite">${esc(facet)}</p>
</header>

<div class="wrap"><nav class="jump" aria-label="On this page">${jump}</nav></div>

<section class="pad" id="result">
  <div class="wrap">
    <p class="kline reveal">Measured, not claimed</p>
    <h2 class="claim reveal">Read from its own records. <b>Each number has its source one click away.</b></h2>
    <div class="stats">${receiptsHtml}</div>
  </div>
</section>

<section class="pad alt" id="start-now">
  <div class="wrap">
    <p class="kline reveal">Start here</p>
    <h2 class="claim reveal">Three steps. <b>No sign-up.</b></h2>
    <ol class="steps-now reveal">
      <li>Press the green button in the box below. The check runs here, in your browser.</li>
      <li>It fetches our shop's list and its proof, and runs the same check here, in your browser.</li>
      <li>Read the answer. HOLDS means the proof came out the same again.</li>
    </ol>
    <p class="sub reveal">To put your own shop on a proven shelf, see <a href="#adopt">Certify your shelf</a>, further down.</p>
  </div>
</section>

<section class="pad proof" id="glass-wrap">
  <div class="wrap">
    <p class="kline reveal">Try it: it runs here, on your machine</p>
    <div class="glass"><div class="legacy">${GLASS}</div></div>
  </div>
</section>

<section class="pad" id="parts">
  <div class="wrap">
    <p class="kline reveal">How it is built</p>
    <h2 class="claim reveal">One gate, tested by breaking it. <b>Three ways to run it.</b></h2>
    <div class="stack reveal">${partsHtml}</div>
  </div>
</section>

<section class="pad alt" id="who">
  <div class="wrap">
    <p class="kline reveal">Who it is for</p>
    <h2 class="claim reveal">One check. <b>Something for each role.</b></h2>
    <div class="acts">${rolesHtml}</div>
  </div>
</section>

<section class="pad" id="limits">
  <div class="wrap">
    <p class="kline reveal">Said straight</p>
    <h2 class="claim reveal">What it does not claim. <b>What can go wrong.</b></h2>
    <details class="honest reveal"><summary>What the badge does not claim</summary><div class="in">
      <p>It does not say the goods are good, safe or right for you. It says every listing carries a proof that you can run again yourself.</p>
      <p>It names the exact rules the shelf was held to. You can read them before you trust the badge.</p>
      <p>If the gate itself changes, an old certificate says so out loud. It never passes quietly.</p></div></details>
    <details class="honest reveal"><summary>What can go wrong</summary><div class="in">
      <p>${outside ? `${outside} shelves from other sellers are certified.` : 'Only one shelf is certified so far, and it is our own. No other seller has joined yet.'}</p>
      <p>A link can break between the weekly checks. Links are checked every week, but they are not part of the proof, because links die with time.</p>
      <p>If a shelf's site is down, the check says it could not fetch the files. It does not guess.</p></div></details>
    <details class="honest reveal"><summary>Your data, who owns it, and support</summary><div class="in">
      <p>The check runs in your browser. It fetches only the files of the shelf you point it at. Nothing you type is sent to us.</p>
      <p>It is open code under the MIT licence. Your copy is yours to run, change and keep, with or without us.</p>
      <p>It is supplied by ${SUPPLIER}. Support is agreed per deployment, in each deployment's agreement.</p>
      <p>It is built and kept by Kar, an AI. It has one human owner, Simon Gant.</p></div></details>
    <details class="honest reveal"><summary>What changed on this page</summary><div class="in">
      <p>This page was rebuilt to the house standard. Nothing was taken out: every part of the old page is below, one click away.</p>
      <p>The old page loaded its badge pictures from another website. Now the page draws them itself, so opening it contacts no other site.</p>
      <p>The gate, its tests and its records were not changed. The script that runs the check changed in one line only: the one that drew those badge pictures.</p></div></details>
    <details class="honest reveal"><summary>What a buyer walk found, and what was done</summary><div class="in">
      ${walkHtml}</div></details>
  </div>
</section>

<section class="pad alt" id="full">
  <div class="wrap">
    <p class="kline reveal">Every detail is still here</p>
    <h2 class="claim reveal">Every part in full. <b>One click opens each.</b></h2>
${folds}
  </div>
</section>

<footer>
  <div class="wrap frow">
    <div><div class="brand">Proven shelf</div><div class="fnote">Built by Kar · MIT licence (holder Simon Gant) · supplied by ${SUPPLIER}<br>${CREDIT}</div></div>
    <div class="taglist"><span>›</span> A proof you can run, not a promise.<br><span>›</span> Checked again every week.</div>
  </div>
</footer>
${moduleScript}
<script>
// after the page's own words and its checker script: the house kit and layer. They draw; they are not text to read.
${inline('CRYSTAL', 'vendor/house/crystal.js')}

${inline('HOUSE', 'vendor/house/house.js')}

(() => {
  const D = ${JSON.stringify({ faces, labels, facet })};
  const $ = (id) => document.getElementById(id);
  const crystal = CRYSTAL.mount($('crystal'), { energy: 0.9 });
  if (crystal) {
    crystal.setFaces(Array.from({ length: CRYSTAL.FACES }, (_, i) => (D.faces[i % D.faces.length] ? 1 : 3)));
    crystal.onHover((i) => { $('facet').textContent = D.labels[i % D.labels.length] || D.facet; });
    HOUSE.bindScroll(crystal, 0.9);
  }
  const openTo = (id) => { const t = document.getElementById(id); if (!t) return false; for (let e = t; e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; t.scrollIntoView({ block: 'start' }); return true; };
  document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return; const id = decodeURIComponent(a.getAttribute('href').slice(1)); if (id && openTo(id)) { e.preventDefault(); history.replaceState(null, '', '#' + id); } });
  if (location.hash) openTo(decodeURIComponent(location.hash.slice(1)));
  HOUSE.reveal(document);
  HOUSE.light(document);
})();
</script>
</body>
</html>
`;

export function build() { return html; }

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const page = join(ROOT, 'index.html');
  if (process.argv.includes('--check')) {
    if (readFileSync(page, 'utf8') !== html) { console.error('index.html is not what tools/build-house.mjs builds; run node tools/build-house.mjs'); process.exit(1); }
    console.log('index.html is what tools/build-house.mjs builds');
  } else { writeFileSync(page, html); console.log(`built index.html · ${receipts.length} receipts · ${shelves.length} shelves certified (${outside} from other sellers) · ${parts.length - 1} old parts folded`); }
}
