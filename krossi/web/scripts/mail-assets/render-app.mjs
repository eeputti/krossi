// node krossi/web/scripts/mail-assets/render-app.mjs
// Shoots every [data-out] board of boards-app.html (the pictures of the Krossi app mails:
// supabase/functions/_shared/krossiMail.ts) at 2× into krossi/web/static/mail/<name>.png.
// OUT=<dir> writes somewhere else (previews).
import { createRequire } from 'node:module';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../../..');
const puppeteer = createRequire(import.meta.url)(join(repo, 'node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js'));
const out = process.env.OUT ?? resolve(here, '../../static/mail');
mkdirSync(out, { recursive: true });


// ES modules need http, not file://
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp' };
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
await page.goto(`http://localhost:${port}/krossi/web/scripts/mail-assets/boards-app.html`, { waitUntil: 'networkidle0' });
await page.waitForFunction('window.ready === true');
await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
await page.evaluate(() => { document.body.style.background = 'transparent'; });
for (const el of await page.$$('[data-out]')) {
  const name = await el.evaluate((e) => e.dataset.out);
  await el.screenshot({ path: join(out, `${name}.png`), omitBackground: true });
  console.log(name);
}
await browser.close();
server.close();
