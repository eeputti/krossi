// dev.mjs — local development server for the Krossi web app.
//
//   node krossi/web/dev.mjs        → http://localhost:4400/demo  (demo, no account needed)
//                                    http://localhost:4400/pelaa (real backend)
//                                    http://localhost:4400/varaa (booking site, on the demo backend)
//
// Rebuilds on change (build.mjs --watch) and serves the same URL layout as production:
// /pelaa/*, /demo/* and /varaa/* fall back to their HTML shells, /krossi/* is the bundle, /assets and
// /lib/cookie-consent.js come from the repo root, / is the landing page.

import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');
const dist = process.env.KROSSI_OUT || join(here, 'dist');
const port = Number(process.env.PORT || 4400);

const watcher = spawn(process.execPath, [join(here, 'build.mjs'), '--watch'], { stdio: 'inherit' });
process.on('exit', () => watcher.kill());
process.on('SIGINT', () => process.exit(0));

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.jsx': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.avif': 'image/avif', '.webp': 'image/webp', '.ico': 'image/x-icon',
};

function resolve(pathname) {
  if (/^\/pelaa(\/.*)?$/.test(pathname)) return join(dist, 'app.html');
  if (/^\/demo(\/.*)?$/.test(pathname)) return join(dist, 'krossi-demo.html');
  if (/^\/varaa(\/.*)?$/.test(pathname)) return join(dist, 'krossi-varaa.html');
  if (pathname.startsWith('/krossi/')) return join(dist, pathname.slice('/krossi/'.length));
  if (pathname === '/krossi.webmanifest') return join(dist, 'krossi.webmanifest');
  if (pathname.startsWith('/assets/')) return join(repo, pathname);
  if (pathname === '/lib/cookie-consent.js') return join(repo, 'lib/cookie-consent.js');
  if (pathname === '/dist/krossi-landing.js') return join(repo, 'dist/krossi-landing.js');
  // The landing page's React: scripts/build-cloudflare.mjs stages the same two files under /vendor/.
  if (pathname === '/vendor/react.production.min.js') return join(repo, 'node_modules/react/umd/react.production.min.js');
  if (pathname === '/vendor/react-dom.production.min.js') return join(repo, 'node_modules/react-dom/umd/react-dom.production.min.js');
  if (pathname === '/' || pathname === '/index.html') return join(here, 'landing/index.html');
  if (pathname === '/arvonta') return join(here, 'landing/arvonta.html');
  if (pathname === '/tietosuoja') return join(here, 'landing/tietosuoja.html');
  if (pathname === '/kutsu') return join(here, 'landing/kutsu.html');
  if (pathname.startsWith('/lib/')) return join(here, 'landing', pathname.slice('/lib/'.length));
  return null;
}

createServer(async (req, res) => {
  let pathname;
  try { pathname = normalize(decodeURIComponent(req.url.split('?')[0])); } catch { pathname = normalize(req.url.split('?')[0]); }
  const file = resolve(pathname);
  if (!file || !(file.startsWith(repo) || file.startsWith(dist))) { res.writeHead(404).end('Not found'); return; }
  try {
    let body = await readFile(file);
    // Local test backend (launch.json krossi-testi): the landing page's own fetches go there too.
    if (process.env.KROSSI_SUPABASE_URL && pathname === '/dist/krossi-landing.js') {
      body = body.toString('utf8').replaceAll('https://hhybjpgrvlbazbqiaaao.supabase.co', process.env.KROSSI_SUPABASE_URL)
        .replace(/sb_publishable_[A-Za-z0-9_]+/g, process.env.KROSSI_SUPABASE_ANON_KEY || '');
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, () => console.log(`krossi/web dev: http://localhost:${port}/demo and http://localhost:${port}/pelaa`));
