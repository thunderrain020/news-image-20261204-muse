import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const OUTPUT_FILE = join(process.env.MAKEFUN_OUTPUT_DIR ?? '/output', 'entry.png');
const source = join(here, 'entry.png');
const bytes = readFileSync(source);
if (bytes.length > 1048576) throw new Error(`entry.png is ${bytes.length} bytes, over 1 MiB`);
const width = bytes.readUInt32BE(16);
const height = bytes.readUInt32BE(20);
if (width !== 1024 || height !== 1024) throw new Error(`entry.png is ${width}x${height}, not 1024x1024`);
mkdirSync(dirname(OUTPUT_FILE), { recursive: true });
copyFileSync(source, OUTPUT_FILE);
console.log(`wrote ${OUTPUT_FILE} (${bytes.length} bytes, ${width}x${height})`);
