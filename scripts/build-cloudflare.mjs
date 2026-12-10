// Stages only browser-facing files for Cloudflare Workers Static Assets.
// Keeping the deployment output explicit prevents internal docs, environment files,
// Supabase migrations, and source-only files from becoming public web assets.

import { copyFile, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const output = join(root, 'cloudflare-dist');

// Krossi Koutsi and shared files, published at the same path they have in the repo.
const publicFiles = [
  'koutsi.html',
  'koutsi-demo.html',
  'koutsi-valmentaja.html',
  'koutsi-pelaaja.html',
  'koutsi-valmentaja-demo.html',
  'koutsi-pelaaja-demo.html',
  'koutsi-tietosuoja.html',
  'koutsi-kayttoehdot.html',
  'koutsi-tilausehdot.html',
  'koutsi-kasittelysopimus.html',
  'koutsi-yhteys.html',
  'koutsi.webmanifest',
  'lib/koutsi-shared.css',
  'lib/cookie-consent.js',
  'dist/koutsi-landing.js',
  'dist/koutsi-valmentaja.js',
  'dist/koutsi-pelaaja.js',
  'dist/koutsi-valmentaja-demo.js',
  'dist/koutsi-pelaaja-demo.js',
];

// Krossi (krossi/web): [source in the repo, published path]. The landing page HTML is
// published unchanged and still loads its scripts from /lib/…; the web app bundle comes
// from `npm run build:krossi` and lives under /krossi/.
const KROSSI_WEB_DIST = 'krossi/web/dist';
const krossiFiles = [
  ['krossi/web/landing/index.html', 'index.html'],
  ['dist/krossi-landing.js', 'dist/krossi-landing.js'],
  ['krossi/web/landing/arvonta.html', 'krossi-arvonta.html'],
  ['krossi/web/landing/tietosuoja.html', 'krossi-tietosuoja.html'],
  ['krossi/web/landing/kutsu.html', 'krossi-kutsu.html'],
  [`${KROSSI_WEB_DIST}/app.html`, 'app.html'],
  [`${KROSSI_WEB_DIST}/krossi-demo.html`, 'krossi-demo.html'],
  // krossi-varaa.html (the /varaa booking site) is left out while VARAA_SITE_OPEN is false in src/worker.js.
  [`${KROSSI_WEB_DIST}/krossi.webmanifest`, 'krossi.webmanifest'],
  [`${KROSSI_WEB_DIST}/app.js`, 'krossi/app.js'],
  [`${KROSSI_WEB_DIST}/demo.js`, 'krossi/demo.js'],
  [`${KROSSI_WEB_DIST}/app.css`, 'krossi/app.css'],
];

// The renewed Koutsi (koutsi/web, the default since 25.10.2026 — see src/worker.js): its build
// output already mirrors the published layout, four HTML shells at the top level and
// everything else under koutsi-uusi/.
const KOUTSI_WEB_DIST = 'koutsi/web/dist';
const koutsiWebShells = [
  'koutsi-uusi-valmentaja.html',
  'koutsi-uusi-pelaaja.html',
  'koutsi-uusi-valmentaja-demo.html',
  'koutsi-uusi-pelaaja-demo.html',
];

async function listFiles(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const source = join(directory, entry.name);
    const destination = join(prefix, entry.name);
    if (entry.isDirectory()) files.push(...await listFiles(source, destination));
    else if (entry.isFile()) files.push(destination);
  }
  return files;
}

async function copy(sourcePath, publishedPath) {
  const destination = join(output, publishedPath);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(join(root, sourcePath), destination);
}

// Without this check a missing or half-finished web build would quietly ship the wrong app.
const requiredBuildOutputs = [
  ...krossiFiles.map(([source]) => source).filter((source) => source.startsWith(`${KROSSI_WEB_DIST}/`)),
  `${KROSSI_WEB_DIST}/static`,
];
const missingBuildOutputs = requiredBuildOutputs.filter((path) => !existsSync(join(root, path)));
if (missingBuildOutputs.length) {
  console.error(
    `Krossin selainversion build puuttuu tai on keskeneräinen (${KROSSI_WEB_DIST}).\n` +
      `Puuttuu: ${missingBuildOutputs.join(', ')}\n` +
      'Aja ensin: npm run build:krossi',
  );
  process.exit(1);
}
const requiredKoutsiOutputs = [
  ...koutsiWebShells.map((file) => `${KOUTSI_WEB_DIST}/${file}`),
  ...['valmentaja.js', 'pelaaja.js', 'valmentaja-demo.js', 'pelaaja-demo.js', 'koutsi.css', 'drills.json'].map((file) => `${KOUTSI_WEB_DIST}/koutsi-uusi/${file}`),
];
const missingKoutsiOutputs = requiredKoutsiOutputs.filter((path) => !existsSync(join(root, path)));
if (missingKoutsiOutputs.length) {
  console.error(
    `Uuden Koutsin build puuttuu tai on keskeneräinen (${KOUTSI_WEB_DIST}).\n` +
      `Puuttuu: ${missingKoutsiOutputs.join(', ')}\n` +
      'Aja ensin: npm run build:koutsi',
  );
  process.exit(1);
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

const assetFiles = (await listFiles(join(root, 'assets'), 'assets')).sort();
const krossiStatic = (await listFiles(join(root, KROSSI_WEB_DIST, 'static'))).sort()
  .map((file) => [join(KROSSI_WEB_DIST, 'static', file), join('krossi/static', file)]);
const koutsiWebFiles = [
  ...koutsiWebShells.map((file) => [join(KOUTSI_WEB_DIST, file), file]),
  ...(await listFiles(join(root, KOUTSI_WEB_DIST, 'koutsi-uusi'))).sort()
    .map((file) => [join(KOUTSI_WEB_DIST, 'koutsi-uusi', file), join('koutsi-uusi', file)]),
];

// React for the krossi.app landing page, served from our own domain instead of unpkg.com:
// one connection less before the page becomes interactive, and no third party that can be slow or down.
const vendorFiles = [
  ['node_modules/react/umd/react.production.min.js', 'vendor/react.production.min.js'],
  ['node_modules/react-dom/umd/react-dom.production.min.js', 'vendor/react-dom.production.min.js'],
];

const files = [
  ...publicFiles.map((file) => [file, file]),
  ...assetFiles.map((file) => [file, file]),
  ...krossiFiles,
  ...krossiStatic,
  ...koutsiWebFiles,
  ...vendorFiles,
];
for (const [source, published] of files) await copy(source, published);

// krossi.app/lahti: the front page with Lahti's texts. One source (krossi/web/landing/index.html):
// window.KROSSI_CITY tells krossi-landing.jsx which city it is, and the share tags get Lahti's own
// words (no arvonta, no 7.1.). scripts/prerender.mjs then bakes the Lahti markup into it.
const LAHTI_META = {
  title: 'Krossi tulee Lahteen! Löydä pelikaveri',
  description: 'Löydä oman tasoisesi tennispelikaveri Lahdesta. Liity listalle, niin saat viestin, kun Krossi aukeaa Lahdessa alkuvuodesta 2027.',
  image: 'https://krossi.app/assets/og-image.jpg',
  imageAlt: 'Krossi. Löydä pelikaveri, sovi peli, pelaa.',
};
{
  const swaps = [
    ['<html lang="fi">\n<head>', '<html lang="fi">\n<head>\n<script>window.KROSSI_CITY = \'lahti\';</script>'],
    ['<title>Krossi — Löydä uusia pelikavereita</title>', '<title>Krossi Lahti — Löydä uusia pelikavereita</title>'],
    ['<link rel="canonical" href="https://krossi.app/" />', '<link rel="canonical" href="https://krossi.app/lahti" />'],
    ['<meta property="og:url" content="https://krossi.app/" />', '<meta property="og:url" content="https://krossi.app/lahti" />'],
  ];
  const contents = [
    [/(<meta name="description" content=")[^"]*"/, LAHTI_META.description],
    [/(<meta property="og:title" content=")[^"]*"/, LAHTI_META.title],
    [/(<meta property="og:description" content=")[^"]*"/, LAHTI_META.description],
    [/(<meta property="og:image" content=")[^"]*"/, LAHTI_META.image],
    [/(<meta property="og:image:alt" content=")[^"]*"/, LAHTI_META.imageAlt],
    [/(<meta name="twitter:title" content=")[^"]*"/, LAHTI_META.title],
    [/(<meta name="twitter:description" content=")[^"]*"/, LAHTI_META.description],
    [/(<meta name="twitter:image" content=")[^"]*"/, LAHTI_META.image],
  ];
  let html = await readFile(join(root, 'krossi/web/landing/index.html'), 'utf8');
  for (const [from, to] of swaps) {
    if (!html.includes(from)) { console.error(`lahti.html: kohtaa ei löytynyt: ${from}`); process.exit(1); }
    html = html.replace(from, to);
  }
  for (const [pattern, value] of contents) {
    if (!pattern.test(html)) { console.error(`lahti.html: kohtaa ei löytynyt: ${pattern}`); process.exit(1); }
    html = html.replace(pattern, (_, start) => `${start}${value}"`);
  }
  await writeFile(join(output, 'lahti.html'), html, 'utf8');
}

let totalBytes = 0;
for (const [, published] of files) totalBytes += (await stat(join(output, published))).size;

console.log(
  `${relative(root, output)}/  ${files.length} tiedostoa, ${(totalBytes / 1024 / 1024).toFixed(1)} Mt`,
);
