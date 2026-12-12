// Copies the on-device OCR engine (tesseract.js worker + core) and English language data
// from node_modules into public/ocr so the app serves them itself (no third-party CDN).
// Runs automatically before `npm run dev` / `npm run build`. public/ocr is git-ignored.
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const out = 'public/ocr';
mkdirSync(join(out, 'core'), { recursive: true });
mkdirSync(join(out, 'lang'), { recursive: true });

const tessDist = join(dirname(require.resolve('tesseract.js/package.json')), 'dist');
copyFileSync(join(tessDist, 'worker.min.js'), join(out, 'worker.min.js'));

const coreDir = dirname(require.resolve('tesseract.js-core/package.json'));
for (const f of readdirSync(coreDir)) if (f.endsWith('.wasm.js')) copyFileSync(join(coreDir, f), join(out, 'core', f));

const langDir = dirname(require.resolve('@tesseract.js-data/eng/package.json'));
const lang = join(langDir, '4.0.0_best_int', 'eng.traineddata.gz');
if (!existsSync(lang)) throw new Error(`Missing ${lang}`);
copyFileSync(lang, join(out, 'lang', 'eng.traineddata.gz'));
console.log('OCR assets copied to public/ocr');
