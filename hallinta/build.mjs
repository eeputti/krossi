// build.mjs — bundles krossi.app/hallinta into hallinta/dist/hallinta/{index.html,app.js,app.css}.
//
//   npm run build:hallinta
//   HALLINTA_SUPABASE_URL=… HALLINTA_SUPABASE_ANON_KEY=… node hallinta/build.mjs   (local test backend)
//
// Its own Cloudflare Worker serves the result (hallinta/wrangler.jsonc), so publishing the admin
// page never rebuilds or redeploys the Krossi and Koutsi apps.

import { build } from 'esbuild';
import { copyFile, mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist', 'hallinta');

await rm(join(here, 'dist'), { recursive: true, force: true });
await mkdir(out, { recursive: true });

await build({
  entryPoints: [join(here, 'src/main.jsx')],
  outfile: join(out, 'app.js'),
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020', 'safari15'],
  jsx: 'automatic',
  legalComments: 'none',
  define: {
    'process.env.NODE_ENV': '"production"',
    'process.env.HALLINTA_SUPABASE_URL': JSON.stringify(process.env.HALLINTA_SUPABASE_URL || ''),
    'process.env.HALLINTA_SUPABASE_ANON_KEY': JSON.stringify(process.env.HALLINTA_SUPABASE_ANON_KEY || ''),
  },
  logLevel: 'warning',
});

await build({
  entryPoints: [join(here, 'hallinta.css')],
  outfile: join(out, 'app.css'),
  bundle: true,
  minify: true,
  target: ['safari15', 'chrome100'],
  logLevel: 'warning',
});

await copyFile(join(here, 'index.html'), join(out, 'index.html'));
console.log('hallinta/dist/hallinta valmis');
