// node krossi/web/scripts/mail-assets/render.mjs [prize-ad.png]
// Shoots every [data-out] board of boards.html at 2× into krossi/web/static/mail/<name>.png.
// prize-source.png = the kymppikortti Instagram feed picture (outside the repo, in the brand
// folder); pass its path the first time, it is copied next to boards.html.
import { createRequire } from 'node:module';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../../..');
const puppeteer = createRequire(import.meta.url)(join(repo, 'node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js'));
const out = resolve(here, '../../static/mail');
mkdirSync(out, { recursive: true });
if (process.argv[2]) copyFileSync(process.argv[2], join(here, 'prize-source.png'));
if (!existsSync(join(here, 'prize-source.png'))) throw new Error('prize-source.png missing: pass the kymppikortti feed PNG');

// ES modules need http, not file://
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  try {
    const path = join(repo, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const body = await readFile(path);
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const port = server.address().port;

const exe = `${process.env.HOME}/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const browser = await puppeteer.launch({ executablePath: exe, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 900, height: 2400, deviceScaleFactor: 2 });
await page.goto(`http://localhost:${port}/krossi/web/scripts/mail-assets/boards.html`, { waitUntil: 'networkidle0' });
await page.waitForFunction('window.ready === true');
await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
await page.evaluate(() => { document.body.style.background = 'transparent'; });
// ONLY=a,b renders just those boards and leaves the other PNGs untouched
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
for (const el of await page.$$('[data-out]')) {
  const name = await el.evaluate((e) => e.dataset.out);
  if (only && !only.includes(name)) continue;
  await el.screenshot({ path: join(out, `${name}.png`), omitBackground: true });
  console.log(name);
}
await browser.close();
server.close();
