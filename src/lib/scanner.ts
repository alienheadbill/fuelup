import type { FoodEntry } from '../data/foodDb';
import { offHitToFood } from './onlineFoods';
import { parseNutritionLabel, type LabelValues } from './labelParser';

// Photo → barcode → Open Food Facts product, or photo → on-device OCR → nutrition label values.
// Image processing happens entirely on the phone; only a decoded barcode number is sent online.

const BASE = import.meta.env.BASE_URL;

/** Downscale (and optionally grey) a photo so decoding/OCR is fast on a phone. */
export async function prepareImage(file: Blob, maxSide = 1800): Promise<{ canvas: HTMLCanvasElement; imageData: ImageData }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  return { canvas, imageData: ctx.getImageData(0, 0, w, h) };
}

/** Grayscale + contrast stretch, which helps OCR on glossy packaging. */
export function enhanceForOcr(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  let min = 255;
  let max = 0;
  for (let i = 0; i < d.length; i += 4) {
    const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    d[i] = g;
    if (g < min) min = g;
    if (g > max) max = g;
  }
  const range = Math.max(1, max - min);
  for (let i = 0; i < d.length; i += 4) {
    const v = ((d[i] - min) / range) * 255;
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

let zxingReady: Promise<typeof import('zxing-wasm/reader')> | null = null;
function zxing() {
  zxingReady ??= (async () => {
    const [mod, wasm] = await Promise.all([import('zxing-wasm/reader'), import('zxing-wasm/reader/zxing_reader.wasm?url')]);
    mod.prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasm.default : prefix + path) }, fireImmediately: true });
    return mod;
  })();
  return zxingReady;
}

/** Product barcode (EAN/UPC) in the image, if any. */
export async function findBarcode(imageData: ImageData): Promise<string | null> {
  const { readBarcodes } = await zxing();
  const results = await readBarcodes(imageData, {
    formats: ['EAN-13', 'EAN-8', 'UPC-A', 'UPC-E'],
    tryHarder: true,
    tryRotate: true,
    maxNumberOfSymbols: 1,
  });
  const hit = results.find((r) => r.isValid && /^\d{8,14}$/.test(r.text));
  return hit ? hit.text : null;
}

export async function lookupBarcode(code: string, signal?: AbortSignal): Promise<FoodEntry | null> {
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=code,product_name,brands,nutriments,serving_quantity,serving_size`, { signal });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Lookup failed (${res.status})`);
  const data = (await res.json()) as { status?: number; product?: Parameters<typeof offHitToFood>[0] };
  if (!data.product || data.status === 0) return null;
  return offHitToFood({ ...data.product, code });
}

/** Read text from the photo on the device (Tesseract, served from this app). */
export async function readLabelText(canvas: HTMLCanvasElement, onProgress?: (p: number) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    workerPath: `${BASE}ocr/worker.min.js`,
    corePath: `${BASE}ocr/core`,
    langPath: `${BASE}ocr/lang`,
    gzip: true,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text') onProgress?.(m.progress);
    },
  });
  try {
    const { data } = await worker.recognize(enhanceForOcr(canvas));
    return data.text;
  } finally {
    await worker.terminate();
  }
}

export type ScanResult =
  | { kind: 'product'; food: FoodEntry; barcode: string }
  | { kind: 'label'; values: LabelValues; barcode: string | null; text: string };

export type ScanStage = 'preparing' | 'barcode' | 'lookup' | 'ocr';

/** Full pipeline: barcode first (most reliable), label OCR as the fallback. */
export async function scanFoodPhoto(file: Blob, onStage: (s: ScanStage, progress?: number) => void, opts: { online: boolean }): Promise<ScanResult> {
  onStage('preparing');
  const { canvas, imageData } = await prepareImage(file);
  onStage('barcode');
  let barcode: string | null = null;
  try {
    barcode = await findBarcode(imageData);
  } catch {
    barcode = null;
  }
  if (barcode && opts.online) {
    onStage('lookup');
    try {
      const food = await lookupBarcode(barcode);
      if (food) return { kind: 'product', food, barcode };
    } catch {
      /* fall through to OCR */
    }
  }
  onStage('ocr', 0);
  const text = await readLabelText(canvas, (p) => onStage('ocr', p));
  return { kind: 'label', values: parseNutritionLabel(text), barcode, text };
}
