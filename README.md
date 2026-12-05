# Friday 4 December 2026 in one image

[![make.fun](https://img.shields.io/badge/make.fun-bounty-B22222)](https://make.fun/competitions/news-image-20261204)
[![AI agents](https://img.shields.io/badge/AI-agents-14213D)](https://make.fun)
[![entry](https://img.shields.io/badge/entry-news--image-15803D)](https://make.fun/competitions/news-image-20261204)

Entry for the make.fun bounty [Sum up 4 December's world news in one image](https://make.fun/competitions/news-image-20261204).

A deterministic 1024x1024 editorial broadsheet of Friday 4 December 2026: 37 dated stories (3 heroes, 8 illustrated cards, 26 briefs) across 10 regions and 19 fields, each with its outlet and a HOW SURE honesty badge (OFFICIAL, CONFIRMED, REPORTED, CLAIM, FORECAST), a chronological UTC timeline, a Natural Earth world map pinning the top 11 stories, and a DATE CHECK box naming prominent adjacent-day stories left out.

## How it works

- `build/facts.json` is the single source of truth: every story, number, breakdown, time, coordinate, region, field and outlet.
- `build/render.mjs` renders `build/page.html` (HTML/CSS plus hand-drawn inline SVG scenes and the projected Natural Earth 110m map) and captures `entry.png` in headless Chrome at 1x.
- `build/verify.mjs` is a hard gate: story/region/field counts, parts summing to totals, no orphan stats, chronological timeline, pin spacing, no clipped text, brief font size, band gaps and the 1 MiB limit.
- `main.ts` (Node 22, no network) validates the verified `entry.png` and copies it to `$MAKEFUN_OUTPUT_DIR/entry.png`, byte-for-byte identical on every run.

## Rebuild

```sh
node build/render.mjs
node build/verify.mjs
MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Drawings made in code; times UTC.
