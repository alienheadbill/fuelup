// Renders the app icon SVG to the PNG sizes the PWA manifest and iOS need.
// Usage: node scripts/make-icons.mjs  (uses the pre-installed Playwright Chromium)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { writeFileSync, mkdirSync } from 'node:fs';

const leaf = (bg, fg, pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" ${pad ? '' : 'rx="112"'} fill="${bg}"/>
  <g transform="translate(256 256) scale(${pad ? 0.72 : 0.9}) translate(-256 -256)">
    <path d="M150 362c0-118 74-196 214-214-12 136-86 214-214 214z" fill="${fg}"/>
    <path d="M150 362l104-104" stroke="${bg}" stroke-width="24" stroke-linecap="round"/>
    <circle cx="352" cy="352" r="34" fill="#e7ae58"/>
  </g>
</svg>`;

mkdirSync('public/icons', { recursive: true });
const BG = '#1d2421';
const FG = '#8db89c';
writeFileSync('public/icons/favicon.svg', leaf(BG, FG, false));

const browser = await chromium.launch();
const page = await browser.newPage();
async function render(svg, size, out) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}
await render(leaf(BG, FG, false), 192, 'public/icons/icon-192.png');
await render(leaf(BG, FG, false), 512, 'public/icons/icon-512.png');
await render(leaf(BG, FG, true), 512, 'public/icons/icon-maskable-512.png');
await render(leaf(BG, FG, true), 180, 'public/icons/apple-touch-icon.png'); // iOS rounds corners itself
await browser.close();
console.log('icons written');
