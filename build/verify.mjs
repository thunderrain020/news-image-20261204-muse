import { readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const facts = JSON.parse(readFileSync(join(root, 'build/facts.json'), 'utf8'));
const html = readFileSync(join(root, 'build/page.html'), 'utf8');
const stories = facts.stories;
const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

check(stories.length === 37, `story count ${stories.length} != 37`);
check(stories.every((s, i) => s.n === i + 1), 'story numbers not 1..37 in order');
const regions = new Set(stories.map((s) => s.region)).size;
const fields = new Set(stories.map((s) => s.field)).size;
check(regions >= 10, `regions ${regions} < 10`);
check(fields >= 18, `fields ${fields} < 18`);
check(html.includes('GLOBAL EDITION · ALL TIMES UTC · FRIDAY 4 DECEMBER 2026'), 'strapline missing');
check(html.includes('26 more dated stories, each with its outlet'), 'briefs subhead missing');
const visible = html.replace(/<script>[\s\S]*?<\/script>/, '');
check(!visible.includes('...') && !visible.includes('…'), 'ellipsis found');

for (const s of stories) {
  if (s.parts) {
    const sum = s.parts.reduce((a, p) => a + p.value, 0);
    check(sum === s.total, `story ${s.n} parts sum ${sum} != total ${s.total}`);
    for (const p of s.parts) check(html.includes(p.label), `story ${s.n} part "${p.label}" not in DOM`);
  }
}
// orphan stats: multi-digit numbers in card headlines/stats/callouts must be in the story record
for (const s of stories.slice(0, 11)) {
  const shown = `${s.headline} ${s.stat.replace(/<[^>]+>/g, '')} ${s.callout}`;
  const record = JSON.stringify(s);
  for (const m of shown.matchAll(/\d[\d,.]*/g)) {
    const num = m[0].replace(/,$/, '');
    if (parseFloat(num.replace(/,/g, '')) >= 10) check(record.includes(num), `story ${s.n} orphan stat ${num}`);
  }
}
// timeline strictly chronological
for (let i = 1; i < facts.timeline.length; i++) {
  check(facts.timeline[i].time > facts.timeline[i - 1].time, `timeline not chronological at ${i}`);
}
// entry.png size + PNG dimensions from IHDR
const png = readFileSync(join(root, 'entry.png'));
check(png.length <= 1048576, `entry.png ${png.length} bytes > 1 MiB`);
check(png.readUInt32BE(16) === 1024 && png.readUInt32BE(20) === 1024, 'entry.png not 1024x1024');

// DOM probe via headless Chrome
const chrome = process.env.CHROME || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell');
const dom = execFileSync(chrome, ['--headless', '--no-sandbox', '--disable-gpu',
  '--window-size=1024,1024', '--dump-dom', `file://${join(root, 'build/page.html')}?probe=1`], { encoding: 'utf8' });
const m = dom.match(/<div id="probe"[^>]*>(\{.*?\})<\/div>/s);
check(!!m, 'probe output missing');
if (m) {
  const probe = JSON.parse(m[1].replace(/&quot;/g, '"'));
  check(probe.clipped.length === 0, `clipped text: ${probe.clipped.join(' | ')}`);
  check(probe.pins.length === 11, `pin count ${probe.pins.length} != 11`);
  for (const p of probe.pins) check(p.x >= 0 && p.x <= 242 && p.y >= 0 && p.y <= 121, `pin ${p.n} outside viewBox`);
  for (let i = 0; i < probe.pins.length; i++) for (let j = i + 1; j < probe.pins.length; j++) {
    const a = probe.pins[i]; const b = probe.pins[j];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    check(d >= 12.5, `pins ${a.n}/${b.n} only ${d.toFixed(1)}px apart`);
  }
  check(probe.briefFont >= 12.3, `brief font ${probe.briefFont}px < 12.3px`);
  check(probe.dateGap >= 8, `DATE CHECK gap ${probe.dateGap}px < 8px`);
  check(probe.legendBottom <= 1020, `legend bottom ${probe.legendBottom} > 1020`);
  console.log(`probe: pins ok, brief ${probe.briefFont}px, dateGap ${probe.dateGap}px, legendBottom ${probe.legendBottom}`);
}
console.log(`stories ${stories.length} · regions ${regions} · fields ${fields} · entry.png ${statSync(join(root, 'entry.png')).size} bytes`);
if (errors.length) { console.error('VERIFY FAILED:\n- ' + errors.join('\n- ')); process.exit(1); }
console.log('VERIFY PASSED');
