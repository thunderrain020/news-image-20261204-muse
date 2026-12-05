import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const facts = JSON.parse(readFileSync(join(root, 'build/facts.json'), 'utf8'));
const stories = facts.stories;
const heroes = stories.slice(0, 3);
const cards = stories.slice(3, 11);
const briefs = stories.slice(11);
const regions = new Set(stories.map((s) => s.region)).size;
const fields = new Set(stories.map((s) => s.field)).size;

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const HOW = { CONFIRMED: '#15803D', OFFICIAL: '#1E3A8A', REPORTED: '#B45309', CLAIM: '#B91C1C', FORECAST: '#0F766E' };

// ---- Natural Earth 110m land, decoded from TopoJSON, equirectangular ----
function landPath() {
  const topo = JSON.parse(readFileSync(join(root, 'build/land-110m.json'), 'utf8'));
  const [sx, sy] = topo.transform.scale;
  const [tx, ty] = topo.transform.translate;
  const arcs = topo.arcs.map((arc) => {
    let x = 0; let y = 0;
    return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; });
  });
  const ring = (idxs) => {
    const pts = [];
    for (const i of idxs) {
      const arc = i >= 0 ? arcs[i] : [...arcs[~i]].reverse();
      for (const p of arc) pts.push(p);
    }
    return pts;
  };
  const px = (lon) => ((lon + 180) / 360) * 242;
  const py = (lat) => ((90 - lat) / 180) * 121;
  let d = '';
  for (const geom of topo.objects.land.geometries) {
    for (const poly of geom.arcs) {
      for (const r of poly) {
        const pts = ring(r);
        if (pts.every((p) => p[1] < -60)) continue; // drop Antarctica
        d += pts.map((p, i) => `${i ? 'L' : 'M'}${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join('') + 'Z';
      }
    }
  }
  return d;
}

function pinXY(s) {
  return [((s.lon + 180) / 360) * 242 + (s.dx || 0), ((90 - s.lat) / 180) * 121 + (s.dy || 0)];
}
function mapSvg() {
  const pins = stories.slice(0, 11).map((s) => {
    const [x, y] = pinXY(s);
    const ex = ((s.lon + 180) / 360) * 242;
    const ey = ((90 - s.lat) / 180) * 121;
    const link = (s.dx || s.dy) ? `<line x1="${ex.toFixed(1)}" y1="${ey.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#475569" stroke-width="0.7"/><circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="1.5" fill="#475569"/>` : '';
    const r = s.n === 1 ? 7 : 6;
    const fill = s.n === 1 ? '#B22222' : '#14213D';
    return `${link}<circle class="pin" data-n="${s.n}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}" stroke="#fff" stroke-width="1.2"/><text x="${x.toFixed(1)}" y="${(y + 2.6).toFixed(1)}" font-size="7.5" font-weight="bold" fill="#fff" text-anchor="middle">${s.n}</text>`;
  }).join('');
  return `<svg viewBox="0 0 242 121" width="242" height="121"><rect width="242" height="121" fill="#EAF1F6"/><path d="${landPath()}" fill="#C8D5C3" stroke="#64748B" stroke-width="0.7"/>${pins}</svg>`;
}

// ---- bespoke scenes, viewBox 200x100 ----
const S = {
  papua: `<rect width="200" height="100" fill="#FDE8D7"/><circle cx="168" cy="30" r="12" fill="#F59E0B"/><path d="M0,74 L42,34 L74,62 L104,28 L140,58 L168,40 L200,68 L200,100 L0,100Z" fill="#3F6212"/><path d="M0,84 L60,56 L118,80 L200,58 L200,100 L0,100Z" fill="#365314"/><g fill="#7C2D12"><path d="M28,72 l12,-13 l12,13Z"/><path d="M86,76 l12,-13 l12,13Z"/><path d="M146,74 l12,-13 l12,13Z"/></g><g fill="#FEF3C7"><rect x="34" y="70" width="12" height="9"/><rect x="92" y="74" width="12" height="9"/><rect x="152" y="72" width="12" height="9"/></g>`,
  jet: `<rect width="200" height="100" fill="#DBEAFE"/><path d="M0,72 Q25,64 50,72 T100,72 T150,72 T200,72 L200,100 L0,100Z" fill="#1D4ED8"/><path d="M0,82 Q25,75 50,82 T100,82 T150,82 T200,82" stroke="#BFDBFE" stroke-width="3" fill="none"/><path d="M18,38 L92,22 L128,30 L96,40 L58,52 L64,40 L30,48Z" fill="#334155"/><path d="M92,22 L112,8 L122,10 L108,28Z" fill="#475569"/><circle cx="118" cy="29" r="4" fill="#FACC15"/><path d="M132,54 q10,-12 22,0 l-4,9 h-14Z" fill="#F97316"/><rect x="140" y="63" width="10" height="6" fill="#0F172A"/><path d="M148,78 h36 l-6,7 h-24Z" fill="#E2E8F0"/><rect x="160" y="68" width="4" height="10" fill="#64748B"/>`,
  sub: `<rect width="200" height="100" fill="#0C2D48"/><path d="M0,30 Q25,22 50,30 T100,30 T150,30 T200,30 L200,0 L0,0Z" fill="#7DD3FC"/><path d="M0,36 Q25,29 50,36 T100,36 T150,36 T200,36" stroke="#BAE6FD" stroke-width="3" fill="none"/><path d="M14,62 Q14,48 44,46 L150,46 Q186,48 188,60 Q186,74 148,76 L46,76 Q14,74 14,62Z" fill="#1F2937"/><rect x="82" y="32" width="34" height="16" rx="4" fill="#111827"/><rect x="94" y="20" width="4" height="14" fill="#111827"/><path d="M14,62 L2,50 L4,74Z" fill="#374151"/><g fill="#FACC15"><circle cx="52" cy="61" r="3"/><circle cx="76" cy="61" r="3"/><circle cx="124" cy="61" r="3"/><circle cx="148" cy="61" r="3"/></g><path d="M30,86 q10,-6 20,0 t20,0 t20,0 t20,0 t20,0 t20,0" stroke="#38BDF8" stroke-width="3" fill="none"/><circle cx="99" cy="40" r="7" fill="#FEF2F2" stroke="#B91C1C" stroke-width="2.5"/><path d="M99,40 L99,34 M99,40 L104,43 M99,40 L94,43" stroke="#B91C1C" stroke-width="2.5"/>`,
  bank: `<rect width="200" height="100" fill="#FEF3C7"/><path d="M22,40 L96,24 L170,40Z" fill="#92400E"/><rect x="28" y="43" width="136" height="7" fill="#B45309"/><g fill="#D97706"><rect x="38" y="54" width="11" height="22"/><rect x="63" y="54" width="11" height="22"/><rect x="90" y="54" width="11" height="22"/><rect x="117" y="54" width="11" height="22"/><rect x="143" y="54" width="11" height="22"/></g><rect x="24" y="78" width="144" height="6" fill="#92400E"/><circle cx="96" cy="35" r="7" fill="#FFFBEB"/><text x="96" y="39" font-size="10" font-weight="bold" fill="#92400E" text-anchor="middle">₹</text><path d="M160,78 L172,56 L180,63 L190,44" stroke="#B91C1C" stroke-width="4" fill="none"/><path d="M190,44 l-11,1 l6,9Z" fill="#B91C1C"/>`,
  jobs: `<rect width="200" height="100" fill="#EFF6FF"/><g stroke="#BFDBFE"><path d="M0,25 H200 M0,50 H200 M0,75 H200"/></g><g fill="#93C5FD"><rect x="22" y="46" width="22" height="42"/><rect x="58" y="38" width="22" height="50"/><rect x="94" y="54" width="22" height="34"/></g><rect x="130" y="66" width="22" height="22" fill="#B91C1C"/><path d="M26,40 L70,30 L106,48 L142,62" stroke="#1E3A8A" stroke-width="4" fill="none"/><path d="M142,62 l-13,-2 l7,11Z" fill="#1E3A8A"/><circle cx="172" cy="52" r="13" fill="#14213D"/><text x="172" y="57" font-size="12" font-weight="bold" fill="#fff" text-anchor="middle">%</text>`,
  cricket: `<rect width="200" height="100" fill="#DCFCE7"/><path d="M0,78 Q100,64 200,78 L200,100 L0,100Z" fill="#16A34A"/><rect x="82" y="58" width="36" height="34" fill="#E7C98A"/><g fill="#FACC15"><rect x="88" y="40" width="4" height="24"/><rect x="98" y="40" width="4" height="24"/><rect x="108" y="40" width="4" height="24"/></g><g transform="rotate(28 128 52)"><rect x="120" y="30" width="13" height="44" rx="5" fill="#D6A94A"/><rect x="124" y="18" width="5" height="16" fill="#92400E"/></g><circle cx="58" cy="46" r="10" fill="#DC2626"/><path d="M51,39 q7,7 14,14 M65,39 q-7,7 -14,14" stroke="#fff" stroke-width="2" fill="none"/><path d="M58,56 q-16,10 -26,8" stroke="#DC2626" stroke-width="3" fill="none" stroke-dasharray="4 4"/>`,
  flood: `<rect width="200" height="100" fill="#E2E8F0"/><g stroke="#64748B" stroke-width="2"><path d="M18,10 l-6,14 M48,8 l-6,14 M82,10 l-6,14 M118,8 l-6,14 M152,10 l-6,14 M184,8 l-6,14"/></g><path d="M8,66 L38,36 L68,66Z" fill="#F8FAFC" stroke="#78716C"/><path d="M38,50 L49,66 H27Z" fill="#44403C"/><path d="M74,68 L100,42 L126,68Z" fill="#E7E5E4" stroke="#78716C"/><path d="M100,54 L110,68 H90Z" fill="#44403C"/><path d="M132,68 L154,46 L176,68Z" fill="#F8FAFC" stroke="#78716C"/><path d="M0,68 Q25,60 50,68 T100,68 T150,68 T200,68 L200,100 L0,100Z" fill="#0369A1"/><path d="M0,80 Q25,73 50,80 T100,80 T150,80 T200,80" stroke="#7DD3FC" stroke-width="3" fill="none"/><path d="M0,92 Q25,85 50,92 T100,92 T150,92 T200,92" stroke="#BAE6FD" stroke-width="3" fill="none"/>`,
  health: `<rect width="200" height="100" fill="#FEF2F2"/><path d="M0,86 Q100,76 200,86 L200,100 L0,100Z" fill="#FECACA"/><rect x="56" y="38" width="88" height="48" fill="#fff" stroke="#CBD5E1"/><path d="M48,40 L100,22 L152,40Z" fill="#B91C1C"/><path d="M92,48 h16 v10 h10 v16 h-10 v10 h-16 v-10 h-10 v-16 h10Z" fill="#DC2626"/><g fill="#334155"><circle cx="38" cy="74" r="7"/><circle cx="162" cy="74" r="7"/></g><path d="M30,92 q8,-12 16,0 M154,92 q8,-12 16,0" fill="#334155"/>`,
  shield: `<rect width="200" height="100" fill="#DBEAFE"/><path d="M100,24 L140,35 V54 Q140,76 100,86 Q60,76 60,54 V35Z" fill="#1E40AF"/><path d="M100,32 L131,40 V54 Q131,70 100,78 Q69,70 69,54 V40Z" fill="#FACC15"/><path d="M82,54 l13,13 l24,-27" stroke="#1E3A8A" stroke-width="7" fill="none"/><g fill="#334155"><path d="M12,38 l26,-8 l-6,10 l10,4 l-28,6Z"/><path d="M158,32 l26,-8 l-6,10 l10,4 l-28,6Z"/></g>`,
  crowd: `<rect width="200" height="100" fill="#FEF9C3"/><path d="M52,44 L148,34 L162,42 L110,50 L84,62 L88,50 L58,54Z" fill="#334155"/><path d="M104,38 L118,26 L126,28 L116,42Z" fill="#475569"/><circle cx="146" cy="41" r="3.5" fill="#FACC15"/><rect y="80" width="200" height="20" fill="#78716C"/><g><rect x="66" y="52" width="4" height="30" fill="#44403C"/><path d="M70,52 h34 v10 h-34Z" fill="#FACC15"/><path d="M70,62 h34 v6 h-34Z" fill="#1D4ED8"/><path d="M70,68 h34 v6 h-34Z" fill="#DC2626"/></g><g fill="#1F2937"><circle cx="42" cy="76" r="7"/><circle cx="122" cy="78" r="7"/><circle cx="152" cy="76" r="7"/><circle cx="176" cy="78" r="7"/></g>`,
  train: `<rect width="200" height="100" fill="#F1F5F9"/><rect x="16" y="28" width="128" height="40" rx="10" fill="#B91C1C"/><rect x="26" y="37" width="23" height="15" fill="#DBEAFE"/><rect x="57" y="37" width="23" height="15" fill="#DBEAFE"/><rect x="88" y="37" width="23" height="15" fill="#DBEAFE"/><rect x="16" y="58" width="128" height="6" fill="#FACC15"/><circle cx="42" cy="74" r="8" fill="#1F2937"/><circle cx="116" cy="74" r="8" fill="#1F2937"/><path d="M6,84 H196" stroke="#64748B" stroke-width="3"/><circle cx="170" cy="42" r="15" fill="#fff" stroke="#B91C1C" stroke-width="5"/><path d="M160,52 L180,32" stroke="#B91C1C" stroke-width="5"/>`,
  chart: `<rect width="200" height="100" fill="#FEF2F2"/><g stroke="#FECACA"><path d="M0,25 H200 M0,50 H200 M0,75 H200"/></g><path d="M12,24 L52,34 L84,28 L118,52 L150,60 L186,82" stroke="#B91C1C" stroke-width="5" fill="none"/><path d="M186,82 l-15,-3 l8,13Z" fill="#B91C1C"/><g fill="#FCA5A5"><rect x="24" y="58" width="14" height="24"/><rect x="66" y="52" width="14" height="30"/><rect x="108" y="64" width="14" height="18"/><rect x="150" y="70" width="14" height="12"/></g>`,
  protest: `<rect width="200" height="100" fill="#FEFCE8"/><g fill="#A8A29E"><rect x="8" y="38" width="32" height="46"/><rect x="160" y="34" width="32" height="50"/></g><rect y="82" width="200" height="18" fill="#57534E"/><g><rect x="62" y="24" width="4" height="42" fill="#44403C"/><path d="M66,24 h40 v24 h-40Z" fill="#FACC15"/><rect x="116" y="30" width="4" height="36" fill="#44403C"/><path d="M120,30 h32 v19 h-32Z" fill="#EAB308"/></g><g fill="#1F2937"><circle cx="52" cy="72" r="7"/><circle cx="82" cy="74" r="7"/><circle cx="112" cy="72" r="7"/><circle cx="140" cy="74" r="7"/></g><path d="M30,84 q8,-14 17,-4 q11,-11 17,4Z" fill="#F97316"/>`,
};
const BG = { papua: '#FDE8D7', jet: '#DBEAFE', chart: '#FEF2F2', bank: '#FEF3C7', jobs: '#EFF6FF', sub: '#0C2D48', cricket: '#DCFCE7', health: '#FEF2F2', shield: '#DBEAFE', crowd: '#FEF9C3', flood: '#E2E8F0' };
const scene = (s, h) => `<div class="scene" style="height:${h}px;background:${BG[s.scene] || '#fff'}"><svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMid meet" width="100%" height="100%">${S[s.scene]}</svg><span class="badge${s.n === 1 ? ' red' : ''}">${s.n}</span><span class="how" style="background:${HOW[s.how]}">${s.how}</span><span class="callout">${esc(s.callout)}</span></div>`;

const partsBar = (s) => s.parts ? `<div class="parts">${s.parts.map((p) => `<span style="flex:${p.value}">${esc(p.label)}</span>`).join('')}</div>` : '';

const heroCard = (s) => `<article class="card hero${s.n === 1 ? ' lead' : ''}">${scene(s, 96)}<div class="pad"><div class="kicker">${esc(s.region)} · ${esc(s.place)}</div><h2>${esc(s.headline)}</h2><p>${s.stat}</p>${partsBar(s)}<div class="foot">4 Dec · ${s.time} UTC · ${esc(s.outlets)}</div></div></article>`;
const medCard = (s) => `<article class="card med">${scene(s, 54)}<div class="pad"><div class="kicker">${esc(s.region)} · ${esc(s.place)}</div><h3>${esc(s.headline)}</h3><p>${s.stat}</p><div class="foot">4 Dec · ${esc(s.outlets)}</div></div></article>`;
const briefLine = (s) => `<div class="brief"><span class="bnum">${s.n}.</span> <b>${esc(s.topic)}:</b> ${esc(s.text)}${s.how === 'CLAIM' || s.how === 'FORECAST' ? ` <span class="bhow" style="background:${HOW[s.how]}">${s.how}</span>` : ''} <span class="bsrc">(${esc(s.outlet)})</span></div>`;
const keyCity = (s) => s.place.split(',')[0].split('/')[0].trim();
const keyItems = stories.slice(0, 11).map((s) => `<span><b>${s.n}</b> ${esc(keyCity(s))}</span>`).join('');

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:1024px;height:1024px;background:#F7F5EE;color:#0F172A;font-family:"Liberation Sans",Arial,Helvetica,sans-serif;padding:0 8px;overflow:hidden}
.strip{height:22px;background:#0F172A;color:#F8FAFC;display:flex;justify-content:space-between;align-items:center;padding:0 10px;font-size:10.5px;font-weight:bold;letter-spacing:0.6px}
h1{height:42px;font-family:"Liberation Serif",Georgia,serif;font-size:42px;color:#14213D;text-align:center;line-height:40px;letter-spacing:1px}
.subdeck{height:20px;text-align:center;font-size:14.5px;font-weight:bold;font-style:italic;color:#991B1B;line-height:20px;white-space:nowrap}
.timeline{height:24px;margin-top:2px;background:#fff;border-top:1px solid #CBD5E1;border-bottom:1px solid #CBD5E1;display:flex;align-items:center;gap:14px;padding:0 8px;font-size:11px;color:#14213D;white-space:nowrap}
.timeline .pill{background:#14213D;color:#fff;font-weight:bold;padding:3px 8px;border-radius:3px;font-size:10px}
.timeline b{color:#B22222}
.row1{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;height:240px;margin-top:6px}
.card{background:#fff;border:1px solid #94A3B8;overflow:hidden;display:flex;flex-direction:column}
.card.lead{background:#FFFBEB;border:1.5px solid #14213D;border-top:4px solid #B91C1C}
.scene{position:relative;flex:none}
.badge{position:absolute;left:6px;top:6px;width:22px;height:22px;border-radius:50%;background:#14213D;color:#fff;font-weight:bold;font-size:12px;text-align:center;line-height:22px;border:1.5px solid #fff}
.badge.red{background:#B22222}
.how{position:absolute;left:32px;top:8px;color:#fff;font-size:8px;font-weight:bold;padding:2px 5px;border-radius:3px;letter-spacing:0.3px}
.callout{position:absolute;right:6px;top:6px;background:#14213D;color:#fff;font-size:10.5px;font-weight:bold;padding:3px 7px;border-radius:3px;white-space:nowrap}
.pad{padding:5px 9px 4px;display:flex;flex-direction:column;flex:1}
.kicker{font-size:10.5px;font-weight:bold;color:#B22222;text-transform:uppercase;letter-spacing:0.5px;white-space:nowrap}
.hero h2{font-family:"Liberation Serif",Georgia,serif;font-size:19.5px;line-height:1.13;color:#0F172A;margin:2px 0}
.hero p{font-size:12.5px;line-height:1.32;color:#1E293B}
.hero p b{color:#991B1B}
.parts{display:flex;height:22px;margin-top:5px;border-radius:3px;overflow:hidden;font-size:11.5px;font-weight:bold;color:#fff}
.parts span{display:flex;align-items:center;justify-content:center;white-space:nowrap}
.parts span:first-child{background:#B22222}
.parts span:last-child{background:#14213D}
.foot{margin-top:auto;font-size:10px;color:#475569;padding-top:3px}
.lead .foot{font-size:10.5px}
.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;height:154px;margin-top:6px}
.med .kicker{font-size:9.5px}
.med h3{font-size:14.5px;line-height:1.13;color:#0F172A;margin:1px 0}
.med p{font-size:11.8px;line-height:1.28;color:#1E293B}
.med p b{color:#991B1B}
.lower{display:flex;height:264px;margin-top:8px}
.mapbox{width:258px;flex:none;background:#fff;border:1px solid #94A3B8;padding:8px}
.maphead{display:flex;justify-content:space-between;align-items:baseline;height:16px}
.maphead b{font-size:11px;color:#B22222;letter-spacing:0.5px}
.maphead span{font-size:10px;color:#64748B}
.key{display:grid;grid-template-columns:1fr 1fr;gap:2px 8px;margin-top:6px;font-size:9.5px;color:#1E293B}
.key b{color:#B22222}
.briefs{flex:1;margin-left:10px}
.briefhead{height:20px;border-bottom:1.5px solid #14213D;display:flex;justify-content:space-between;align-items:center}
.briefhead b{font-size:12px;color:#14213D;letter-spacing:0.5px}
.briefhead span{font-size:10.5px;color:#475569}
.briefcols{display:grid;grid-template-columns:364px 364px;column-gap:12px}
.brief{font-size:12.4px;line-height:1.42;color:#0F172A;word-spacing:0.5px;white-space:nowrap;height:18.6px}
.bnum{font-weight:bold;color:#B22222}
.bsrc{color:#475569}
.bhow{color:#fff;font-size:8px;font-weight:bold;padding:1px 4px;border-radius:2px;vertical-align:2px}
.datecheck{height:34px;margin-top:8px;border:1.5px solid #B91C1C;background:#FEF2F2;display:flex;align-items:center;gap:10px;padding:0 10px}
.datecheck .pill{background:#B91C1C;color:#fff;font-weight:bold;font-size:10.5px;padding:4px 8px;border-radius:3px;white-space:nowrap}
.datecheck p{font-size:11px;color:#7F1D1D;line-height:1.3}
.legend{height:22px;margin-top:8px;background:#14213D;color:#F8FAFC;display:flex;justify-content:space-between;align-items:center;padding:0 10px;font-size:10px;white-space:nowrap}
</style></head><body>
<div class="strip"><span>THE WORLD ON ONE PAGE</span><span>GLOBAL EDITION · ALL TIMES UTC · FRIDAY 4 DECEMBER 2026</span></div>
<h1>${esc(facts.dateLabel)}</h1>
<div class="subdeck">${esc(facts.subdeck)}</div>
<div class="timeline"><span class="pill">FRIDAY IN UTC</span>${facts.timeline.map((t) => `<span><b>${t.time}</b> ${esc(t.label)}</span>`).join('<span>·</span>')}</div>
<section class="row1">
${heroes.map(heroCard).join('')}
</section>
<section class="cards">${cards.slice(0, 4).map(medCard).join('')}</section>
<section class="cards">${cards.slice(4).map(medCard).join('')}</section>
<section class="lower">
<div class="mapbox"><div class="maphead"><b>WHERE IT HAPPENED</b><span>pins = 1–11</span></div>${mapSvg()}<div class="key">${keyItems}</div></div>
<div class="briefs"><div class="briefhead"><b>ALSO ON FRIDAY 4 DECEMBER</b><span>26 more dated stories, each with its outlet</span></div>
<div class="briefcols"><div>${briefs.slice(0, 13).map(briefLine).join('')}</div><div>${briefs.slice(13).map(briefLine).join('')}</div></div></div>
</section>
<div class="datecheck"><span class="pill">DATE CHECK</span><p><b>Not Friday 4 December news, so left out:</b> ${esc(facts.excluded)}</p></div>
<div class="legend"><span>OFFICIAL = authority count · CONFIRMED = 2+ outlets · REPORTED = 1 outlet · CLAIM = one side only · FORECAST = agency outlook/scheduled</span><span>times UTC · drawings made in code</span></div>
<div id="probe" style="display:none"></div>
<script>
if (location.search.includes('probe')) {
  const clipped = [];
  document.querySelectorAll('h1,h2,h3,p,.brief,.kicker,.callout,.subdeck,.timeline,.legend,.datecheck p,.strip span').forEach((el) => {
    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) clipped.push(el.className + ':' + el.textContent.slice(0, 40) + ' ' + el.scrollWidth + 'x' + el.scrollHeight + '>' + el.clientWidth + 'x' + el.clientHeight);
  });
  const pins = [...document.querySelectorAll('.pin')].map((p) => ({ n: +p.dataset.n, x: +p.getAttribute('cx'), y: +p.getAttribute('cy') }));
  const briefFont = parseFloat(getComputedStyle(document.querySelector('.brief')).fontSize);
  const dc = document.querySelector('.datecheck').getBoundingClientRect();
  const lower = document.querySelector('.lower').getBoundingClientRect();
  const legend = document.querySelector('.legend').getBoundingClientRect();
  document.getElementById('probe').textContent = JSON.stringify({ clipped, pins, briefFont, dateGap: Math.round(dc.top - lower.bottom), legendBottom: Math.round(legend.bottom), bodyH: document.body.scrollHeight });
}
</script>
</body></html>`;

writeFileSync(join(root, 'build/page.html'), html);
const chrome = process.env.CHROME || join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell');
execFileSync(chrome, ['--headless', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  '--window-size=1024,1024', '--force-device-scale-factor=1',
  `--screenshot=${join(root, 'entry.png')}`, `file://${join(root, 'build/page.html')}`], { stdio: 'pipe' });
console.log('rendered entry.png');
