import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const facts = JSON.parse(readFileSync(join(root, 'build/facts.json'), 'utf8'));
const stories = facts.stories;
const lead = stories[0];
const heroes = stories.slice(1, 3);
const cards = stories.slice(3, 13);
const briefs = stories.slice(13);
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
  const pins = stories.slice(0, 13).map((s) => {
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
  papua: `<rect width="200" height="100" fill="#FDE8D7"/><circle cx="168" cy="20" r="13" fill="#F59E0B"/><path d="M0,78 L42,34 L74,66 L104,26 L140,62 L168,40 L200,72 L200,100 L0,100Z" fill="#3F6212"/><path d="M0,88 L60,58 L118,84 L200,60 L200,100 L0,100Z" fill="#365314"/><g fill="#7C2D12"><path d="M28,84 l12,-14 l12,14Z"/><path d="M86,88 l12,-14 l12,14Z"/><path d="M146,86 l12,-14 l12,14Z"/></g><g fill="#FEF3C7"><rect x="34" y="82" width="12" height="10"/><rect x="92" y="86" width="12" height="10"/><rect x="152" y="84" width="12" height="10"/></g><path d="M52,30 q6,-14 16,-6 q-8,2 -8,10Z M120,18 q6,-14 16,-6 q-8,2 -8,10Z" fill="#991B1B" opacity="0.55"/>`,
  jet: `<rect width="200" height="100" fill="#DBEAFE"/><path d="M0,72 Q25,64 50,72 T100,72 T150,72 T200,72 L200,100 L0,100Z" fill="#1D4ED8"/><path d="M0,82 Q25,75 50,82 T100,82 T150,82 T200,82" stroke="#BFDBFE" stroke-width="3" fill="none"/><path d="M18,38 L92,22 L128,30 L96,40 L58,52 L64,40 L30,48Z" fill="#334155"/><path d="M92,22 L112,8 L122,10 L108,28Z" fill="#475569"/><circle cx="118" cy="29" r="4" fill="#FACC15"/><path d="M132,58 q10,-12 22,0 l-4,10 h-14Z" fill="#F97316"/><rect x="140" y="68" width="10" height="6" fill="#0F172A"/><path d="M150,84 h34 l-6,8 h-22Z" fill="#E2E8F0"/><rect x="162" y="74" width="4" height="10" fill="#64748B"/>`,
  sarov: `<rect width="200" height="100" fill="#E7E5E4"/><rect y="76" width="200" height="24" fill="#A8A29E"/><g fill="#57534E"><rect x="18" y="44" width="52" height="34"/><rect x="82" y="36" width="44" height="42"/><rect x="138" y="48" width="46" height="30"/></g><rect x="96" y="14" width="10" height="26" fill="#78716C"/><g fill="#FDE68A"><rect x="26" y="52" width="8" height="8"/><rect x="42" y="52" width="8" height="8"/><rect x="92" y="46" width="8" height="8"/><rect x="108" y="46" width="8" height="8"/><rect x="148" y="56" width="8" height="8"/></g><path d="M104,14 q-14,-12 2,-14 q16,-8 14,4 q14,2 4,10Z" fill="#44403C" opacity="0.75"/><circle cx="168" cy="24" r="11" fill="none" stroke="#B91C1C" stroke-width="3"/><path d="M168,24 L168,14 M168,24 L177,29 M168,24 L159,29" stroke="#B91C1C" stroke-width="3"/>`,
  bank: `<rect width="200" height="100" fill="#FEF3C7"/><path d="M20,34 L100,12 L180,34Z" fill="#92400E"/><rect x="26" y="38" width="148" height="8" fill="#B45309"/><g fill="#D97706"><rect x="36" y="50" width="12" height="34"/><rect x="64" y="50" width="12" height="34"/><rect x="94" y="50" width="12" height="34"/><rect x="124" y="50" width="12" height="34"/><rect x="152" y="50" width="12" height="34"/></g><rect x="20" y="86" width="160" height="7" fill="#92400E"/><circle cx="100" cy="27" r="8" fill="#FFFBEB"/><text x="100" y="31" font-size="11" font-weight="bold" fill="#92400E" text-anchor="middle">₹</text><path d="M158,84 L172,58 L182,66 L192,44" stroke="#B91C1C" stroke-width="4" fill="none"/><path d="M192,44 l-11,1 l6,9Z" fill="#B91C1C"/>`,
  jobs: `<rect width="200" height="100" fill="#EFF6FF"/><g stroke="#BFDBFE"><path d="M0,25 H200 M0,50 H200 M0,75 H200"/></g><g fill="#93C5FD"><rect x="22" y="46" width="22" height="42"/><rect x="58" y="38" width="22" height="50"/><rect x="94" y="54" width="22" height="34"/></g><rect x="130" y="66" width="22" height="22" fill="#B91C1C"/><path d="M26,40 L70,30 L106,48 L142,62" stroke="#1E3A8A" stroke-width="4" fill="none"/><path d="M142,62 l-13,-2 l7,11Z" fill="#1E3A8A"/><circle cx="172" cy="30" r="15" fill="#14213D"/><text x="172" y="35" font-size="13" font-weight="bold" fill="#fff" text-anchor="middle">%</text>`,
  court: `<rect width="200" height="100" fill="#F5F0E6"/><rect x="14" y="70" width="172" height="10" fill="#78350F"/><rect x="30" y="80" width="140" height="12" fill="#92400E"/><g transform="rotate(-24 118 46)"><rect x="92" y="34" width="52" height="16" rx="4" fill="#B45309"/><rect x="112" y="48" width="9" height="34" fill="#78350F"/></g><ellipse cx="70" cy="70" rx="26" ry="6" fill="#451A03"/><path d="M28,20 h44 M28,32 h44 M28,44 h30" stroke="#A8A29E" stroke-width="5"/><circle cx="170" cy="26" r="13" fill="#14213D"/><path d="M170,16 v20 M160,22 h20" stroke="#FACC15" stroke-width="3"/>`,
  heat: `<rect width="200" height="100" fill="#FFF7ED"/><circle cx="160" cy="26" r="19" fill="#F97316"/><g stroke="#FDBA74" stroke-width="4"><path d="M160,0 v-0 M132,10 l7,7 M188,10 l-7,7 M128,26 h10 M182,26 h10"/></g><path d="M8,86 Q40,66 66,82 L96,58 L126,80 L156,64 L196,84 L196,100 L8,100Z" fill="#9A3412"/><path d="M52,84 q4,-26 14,-34 q2,18 8,26Z M118,82 q4,-24 13,-31 q2,16 7,23Z" fill="#7C2D12"/><rect x="24" y="24" width="10" height="52" rx="5" fill="#fff" stroke="#C2410C" stroke-width="2"/><rect x="27" y="34" width="4" height="40" fill="#DC2626"/><circle cx="29" cy="80" r="9" fill="#DC2626"/>`,
  tents: `<rect width="200" height="100" fill="#FEF9C3"/><circle cx="176" cy="18" r="12" fill="#FACC15"/><path d="M0,84 Q60,74 120,82 T200,80 L200,100 L0,100Z" fill="#D6C48A"/><g><path d="M16,84 L44,48 L72,84Z" fill="#E7E5E4" stroke="#78716C"/><path d="M44,62 L56,84 H32Z" fill="#44403C"/><path d="M78,86 L102,56 L126,86Z" fill="#F5F5F4" stroke="#78716C"/><path d="M102,68 L112,86 H92Z" fill="#44403C"/><path d="M132,86 L152,62 L172,86Z" fill="#E7E5E4" stroke="#78716C"/></g><rect x="96" y="18" width="4" height="34" fill="#57534E"/><path d="M100,18 h30 l-7,8 l7,8 h-30Z" fill="#1D4ED8"/>`,
  shield: `<rect width="200" height="100" fill="#DBEAFE"/><path d="M100,8 L146,22 V52 Q146,82 100,94 Q54,82 54,52 V22Z" fill="#1E40AF"/><path d="M100,18 L136,29 V52 Q136,74 100,84 Q64,74 64,52 V29Z" fill="#FACC15"/><path d="M78,52 l16,16 l30,-34" stroke="#1E3A8A" stroke-width="8" fill="none"/><g fill="#334155"><path d="M14,30 l26,-8 l-6,10 l10,4 l-28,6Z"/><path d="M160,22 l26,-8 l-6,10 l10,4 l-28,6Z"/></g><circle cx="30" cy="66" r="4" fill="#B91C1C"/><circle cx="172" cy="62" r="4" fill="#B91C1C"/>`,
  tanker: `<rect width="200" height="100" fill="#E0F2FE"/><path d="M0,70 Q25,62 50,70 T100,70 T150,70 T200,70 L200,100 L0,100Z" fill="#0369A1"/><path d="M22,66 L178,66 L164,82 L40,82Z" fill="#1F2937"/><rect x="34" y="56" width="118" height="10" fill="#7F1D1D"/><rect x="152" y="40" width="18" height="26" fill="#E5E7EB"/><rect x="156" y="30" width="5" height="12" fill="#374151"/><g fill="#FCA5A5"><circle cx="52" cy="61" r="3"/><circle cx="84" cy="61" r="3"/><circle cx="116" cy="61" r="3"/></g><path d="M96,10 h34 M113,10 v18" stroke="#334155" stroke-width="4"/><circle cx="113" cy="34" r="5" fill="#FACC15"/>`,
  train: `<rect width="200" height="100" fill="#F1F5F9"/><rect x="18" y="26" width="130" height="44" rx="10" fill="#B91C1C"/><rect x="28" y="36" width="24" height="16" fill="#DBEAFE"/><rect x="60" y="36" width="24" height="16" fill="#DBEAFE"/><rect x="92" y="36" width="24" height="16" fill="#DBEAFE"/><rect x="18" y="58" width="130" height="6" fill="#FACC15"/><circle cx="44" cy="78" r="9" fill="#1F2937"/><circle cx="118" cy="78" r="9" fill="#1F2937"/><path d="M6,90 H196 M20,84 l10,12 M60,84 l10,12 M100,84 l10,12 M140,84 l10,12" stroke="#64748B" stroke-width="3"/><circle cx="172" cy="34" r="16" fill="#fff" stroke="#B91C1C" stroke-width="5"/><path d="M161,45 L183,23" stroke="#B91C1C" stroke-width="5"/>`,
  chart: `<rect width="200" height="100" fill="#FEF2F2"/><g stroke="#FECACA"><path d="M0,25 H200 M0,50 H200 M0,75 H200"/></g><path d="M12,24 L52,34 L84,28 L118,52 L150,60 L186,82" stroke="#B91C1C" stroke-width="5" fill="none"/><path d="M186,82 l-15,-3 l8,13Z" fill="#B91C1C"/><g fill="#FCA5A5"><rect x="24" y="62" width="14" height="28"/><rect x="66" y="56" width="14" height="34"/><rect x="108" y="68" width="14" height="22"/><rect x="150" y="76" width="14" height="14"/></g><rect x="126" y="10" width="62" height="20" rx="4" fill="#14213D"/><text x="157" y="25" font-size="12" font-weight="bold" fill="#fff" text-anchor="middle">CHIPS</text>`,
  protest: `<rect width="200" height="100" fill="#FEFCE8"/><g fill="#A8A29E"><rect x="8" y="30" width="34" height="58"/><rect x="158" y="24" width="34" height="64"/></g><rect y="84" width="200" height="16" fill="#57534E"/><g><rect x="62" y="14" width="4" height="48" fill="#44403C"/><path d="M66,14 h42 v26 h-42Z" fill="#FACC15"/><rect x="116" y="22" width="4" height="40" fill="#44403C"/><path d="M120,22 h34 v20 h-34Z" fill="#EAB308"/></g><g fill="#1F2937"><circle cx="52" cy="72" r="7"/><circle cx="82" cy="74" r="7"/><circle cx="112" cy="72" r="7"/><circle cx="140" cy="74" r="7"/></g><path d="M30,88 q8,-16 18,-4 q12,-12 18,4Z" fill="#F97316"/>`,
};
const scene = (s, h) => `<div class="scene" style="height:${h}px"><svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">${S[s.scene]}</svg><span class="badge${s.n === 1 ? ' red' : ''}">${s.n}</span><span class="how" style="background:${HOW[s.how]}">${s.how}</span><span class="callout">${esc(s.callout)}</span></div>`;

const partsBar = lead.parts ? `<div class="parts">${lead.parts.map((p) => `<span style="flex:${p.value}">${esc(p.label)}</span>`).join('')}</div>` : '';

const heroCard = (s) => `<article class="card hero">${scene(s, 84)}<div class="pad"><div class="kicker">${esc(s.region)} · ${esc(s.place)}</div><h2>${esc(s.headline)}</h2><p>${s.stat}</p><div class="foot">4 Dec · ${esc(s.outlets)}</div></div></article>`;
const medCard = (s) => `<article class="card med">${scene(s, 58)}<div class="pad"><div class="kicker">${esc(s.region)} · ${esc(s.place)}</div><h3>${esc(s.headline)}</h3><p>${s.stat}</p><div class="foot">4 Dec · ${esc(s.outlets)}</div></div></article>`;
const briefLine = (s) => `<div class="brief"><span class="bnum">${s.n}.</span> <b>${esc(s.topic)}:</b> ${esc(s.text)}${s.how === 'CLAIM' || s.how === 'FORECAST' ? ` <span class="bhow" style="background:${HOW[s.how]}">${s.how}</span>` : ''} <span class="bsrc">(${esc(s.outlet)})</span></div>`;
const keyCity = (s) => s.place.split(',')[0].split('/')[0].trim();
const keyItems = stories.slice(0, 13).map((s) => `<span><b>${s.n}</b> ${esc(keyCity(s))}</span>`).join('');

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:1024px;height:1024px;background:#F7F5EE;color:#0F172A;font-family:"Liberation Sans",Arial,Helvetica,sans-serif;padding:0 8px;overflow:hidden}
.strip{height:20px;background:#14213D;color:#F8FAFC;display:flex;justify-content:space-between;align-items:center;padding:0 10px;font-size:10.5px;font-weight:bold;letter-spacing:0.6px}
h1{height:42px;font-family:"Liberation Serif",Georgia,serif;font-size:38px;color:#14213D;text-align:center;line-height:42px;letter-spacing:1px}
.subdeck{height:20px;text-align:center;font-size:13.5px;font-weight:bold;font-style:italic;color:#991B1B;line-height:20px;white-space:nowrap}
.timeline{height:24px;margin-top:2px;background:#fff;border-top:1px solid #CBD5E1;border-bottom:1px solid #CBD5E1;display:flex;align-items:center;gap:14px;padding:0 8px;font-size:11px;color:#14213D;white-space:nowrap}
.timeline .pill{background:#14213D;color:#fff;font-weight:bold;padding:3px 8px;border-radius:3px;font-size:10px}
.timeline b{color:#B22222}
.row1{display:grid;grid-template-columns:380px 1fr 1fr;gap:8px;height:228px;margin-top:4px}
.card{background:#fff;border:1px solid #94A3B8;overflow:hidden;display:flex;flex-direction:column}
.card.lead{border:1.5px solid #14213D}
.scene{position:relative;flex:none}
.badge{position:absolute;left:6px;top:6px;width:22px;height:22px;border-radius:50%;background:#14213D;color:#fff;font-weight:bold;font-size:12px;text-align:center;line-height:22px;border:1.5px solid #fff}
.badge.red{background:#B22222}
.how{position:absolute;left:32px;top:8px;color:#fff;font-size:8.5px;font-weight:bold;padding:2px 6px;border-radius:3px;letter-spacing:0.4px}
.callout{position:absolute;right:6px;top:6px;background:#14213D;color:#fff;font-size:11px;font-weight:bold;padding:3px 8px;border-radius:3px;white-space:nowrap}
.pad{padding:5px 9px 4px;display:flex;flex-direction:column;flex:1}
.kicker{font-size:10px;font-weight:bold;color:#B22222;text-transform:uppercase;letter-spacing:0.5px;white-space:nowrap}
.lead .kicker{font-size:10.5px}
.lead h2{font-family:"Liberation Serif",Georgia,serif;font-size:20px;line-height:1.12;color:#0F172A;margin:2px 0}
.hero h2{font-family:"Liberation Serif",Georgia,serif;font-size:16.5px;line-height:1.13;color:#0F172A;margin:2px 0}
.lead p{font-size:12px;line-height:1.3;color:#1E293B}
.hero p{font-size:11.5px;line-height:1.3;color:#1E293B}
.parts{display:flex;height:22px;margin-top:5px;border-radius:3px;overflow:hidden;font-size:11.5px;font-weight:bold;color:#fff}
.parts span{display:flex;align-items:center;justify-content:center;white-space:nowrap}
.parts span:first-child{background:#B22222}
.parts span:last-child{background:#14213D}
.foot{margin-top:auto;font-size:10px;color:#475569;padding-top:3px}
.lead .foot{font-size:10.5px}
.cards{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;height:152px;margin-top:6px}
.med .kicker{font-size:9.5px}
.med h3{font-size:13.8px;line-height:1.13;color:#0F172A;margin:1px 0}
.med p{font-size:11px;line-height:1.25;color:#1E293B}
.med p b{color:#991B1B}
.lower{display:flex;height:278px;margin-top:8px}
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
.brief{font-size:12.4px;line-height:1.38;color:#111827;word-spacing:0.5px;white-space:nowrap;height:18.4px}
.bnum{font-weight:bold;color:#B22222}
.bsrc{color:#475569}
.bhow{color:#fff;font-size:8px;font-weight:bold;padding:1px 4px;border-radius:2px;vertical-align:2px}
.datecheck{height:34px;margin-top:8px;border:1.5px solid #B91C1C;background:#FEF2F2;display:flex;align-items:center;gap:10px;padding:0 10px}
.datecheck .pill{background:#B91C1C;color:#fff;font-weight:bold;font-size:10.5px;padding:4px 8px;border-radius:3px;white-space:nowrap}
.datecheck p{font-size:11px;color:#7F1D1D;line-height:1.3}
.legend{height:22px;margin-top:8px;background:#14213D;color:#F8FAFC;display:flex;justify-content:space-between;align-items:center;padding:0 10px;font-size:10px;white-space:nowrap}
</style></head><body>
<div class="strip"><span>THE WORLD ON ONE PAGE</span><span>${stories.length} DATED STORIES · ${regions} REGIONS · ${fields} FIELDS · EVERY ONE FROM 4 DEC 2026, UTC</span></div>
<h1>${esc(facts.dateLabel)}</h1>
<div class="subdeck">${esc(facts.subdeck)}</div>
<div class="timeline"><span class="pill">FRIDAY IN UTC</span>${facts.timeline.map((t) => `<span><b>${t.time}</b> ${esc(t.label)}</span>`).join('<span>·</span>')}</div>
<section class="row1">
<article class="card lead">${scene(lead, 94)}<div class="pad"><div class="kicker">${esc(lead.region)} · ${esc(lead.place)}</div><h2>${esc(lead.headline)}</h2><p>${lead.stat}</p>${partsBar}<div class="foot">4 Dec · ${lead.time} UTC · ${esc(lead.outlets)}</div></div></article>
${heroes.map(heroCard).join('')}
</section>
<section class="cards">${cards.slice(0, 5).map(medCard).join('')}</section>
<section class="cards">${cards.slice(5).map(medCard).join('')}</section>
<section class="lower">
<div class="mapbox"><div class="maphead"><b>WHERE IT HAPPENED</b><span>pins = 1–13</span></div>${mapSvg()}<div class="key">${keyItems}</div></div>
<div class="briefs"><div class="briefhead"><b>ALSO ON FRIDAY 4 DECEMBER</b><span>28 more dated stories, each with its outlet</span></div>
<div class="briefcols"><div>${briefs.slice(0, 14).map(briefLine).join('')}</div><div>${briefs.slice(14).map(briefLine).join('')}</div></div></div>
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
