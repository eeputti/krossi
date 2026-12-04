// make-icons.mjs — renders the app icons and the link-preview image with headless Chrome.
//
//   node krossi/web/scripts/make-icons.mjs
//
// Writes krossi/web/static/{icon-180,icon-192,icon-512,icon-512-maskable,og-image,favicon,ball}.png
// and assets/krossi-ball.png (the landing page ball; assets/ball-tight.png stays Koutsi's).
// Re-run only when the brand artwork changes; the PNGs are committed.

import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { ballSvg } from '../src/ui/ballArt.js';

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, '..');
const repo = join(web, '..', '..');
const out = join(web, 'static');

// The brand ball (src/ui/ballArt.js), as SVG so it has a transparent background at any size.
const ballMarkup = ballSvg();
const ball = `data:image/svg+xml;base64,${Buffer.from(ballMarkup).toString('base64')}`;
const court = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 480" fill="none" stroke="white" stroke-width="3"><rect x="10" y="10" width="340" height="460" rx="2"/><path d="M52 10v460M308 10v460M52 132h256M52 348h256M180 132v216"/><path d="M0 240h360" stroke-dasharray="3 7"/></svg>`;

const iconHtml = (size, pad) => `<!doctype html><html><body style="margin:0">
<div style="width:${size}px;height:${size}px;background:radial-gradient(120% 120% at 30% 20%, #1E6B52 0%, #0E3B2C 55%, #0A2C20 100%);display:grid;place-items:center;overflow:hidden;position:relative">
  <div style="position:absolute;inset:-10%;opacity:.12;transform:rotate(-14deg);background:url('data:image/svg+xml;utf8,${encodeURIComponent(court)}') center/70% no-repeat"></div>
  <img src="${ball}" style="width:${Math.round(size * (1 - pad * 2))}px;height:auto;position:relative;filter:drop-shadow(0 ${size * 0.02}px ${size * 0.04}px rgba(0,0,0,.35))">
</div></body></html>`;

const ogHtml = `<!doctype html><html><body style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display','Helvetica Neue',Arial,sans-serif">
<div style="width:1200px;height:630px;background:radial-gradient(110% 130% at 85% 10%, #1E6B52 0%, #0E3B2C 50%, #0A2C20 100%);position:relative;overflow:hidden;color:#fff">
  <div style="position:absolute;right:-60px;top:-120px;width:620px;height:860px;opacity:.13;transform:rotate(-14deg);background:url('data:image/svg+xml;utf8,${encodeURIComponent(court)}') center/contain no-repeat"></div>
  <img src="${ball}" style="position:absolute;right:120px;top:150px;width:330px;filter:drop-shadow(0 30px 40px rgba(0,0,0,.35))">
  <div style="position:absolute;left:90px;top:120px">
    <div style="font-size:150px;font-weight:800;letter-spacing:-6px;color:#CFE414;line-height:1">Krossi</div>
    <div style="margin-top:28px;font-size:46px;font-weight:750;letter-spacing:-1px;line-height:1.15;max-width:640px">Löydä pelikaveri.<br>Sovi peli. Pelaa.</div>
    <div style="margin-top:34px;display:inline-flex;align-items:center;gap:12px;background:#CFE414;color:#101A08;font-size:26px;font-weight:800;padding:16px 28px;border-radius:999px">krossi.app 🎾</div>
  </div>
</div></body></html>`;

const chrome = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((p) => existsSync(p));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
const shoot = async (html, w, h, file, { transparent = false, dir = out } = {}) => {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.screenshot({ path: join(dir, file), clip: { x: 0, y: 0, width: w, height: h }, omitBackground: transparent });
  await page.close();
  console.log(join(dir, file).replace(repo + '/', ''));
};
const ballOnly = (size) => `<!doctype html><html><body style="margin:0;background:transparent"><img src="${ball}" style="display:block;width:${size}px;height:${size}px"></body></html>`;
try {
  await shoot(iconHtml(180, 0.17), 180, 180, 'icon-180.png');
  await shoot(iconHtml(192, 0.17), 192, 192, 'icon-192.png');
  await shoot(iconHtml(512, 0.17), 512, 512, 'icon-512.png');
  await shoot(iconHtml(512, 0.26), 512, 512, 'icon-512-maskable.png');
  await shoot(ogHtml, 1200, 630, 'og-image.png');
  await shoot(iconHtml(64, 0.1), 64, 64, 'favicon.png');
  await shoot(ballOnly(160), 160, 160, 'ball.png', { transparent: true });
  await shoot(ballOnly(800), 800, 800, 'krossi-ball.png', { transparent: true, dir: join(repo, 'assets') });
} finally {
  await browser.close();
}
