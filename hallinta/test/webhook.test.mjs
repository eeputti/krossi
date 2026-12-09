// Svix signature check of the Resend webhook (supabase/functions/krossi-resend-webhook), run in Node.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../../supabase/functions/krossi-resend-webhook/index.ts', import.meta.url), 'utf8');
// Take just the pure helpers (above the Deno.serve block) and strip the TypeScript.
const pure = src.slice(src.indexOf('function base64ToBytes'), src.indexOf('if (import.meta.main)'))
  .replace(/: Uint8Array|: ArrayBuffer|: string|: boolean|: number|: Promise<boolean>|: CryptoKey|: Record<string, string>|: unknown|\bnow = Date\.now\(\)/g, (m) => (m.startsWith('now') ? 'now = Date.now()' : ''))
  .replace(/export /g, '');
const TOLERANCE_SECONDS = 300;
const mod = new Function('TOLERANCE_SECONDS', `${pure}; return { verifySvix, tagsOf };`)(TOLERANCE_SECONDS);

const secretBytes = Buffer.from('test-secret-not-real');
const secret = `whsec_${secretBytes.toString('base64')}`;
const sign = (id, ts, body) => createHmac('sha256', secretBytes).update(`${id}.${ts}.${body}`).digest('base64');
const NOW = 1_800_000_000_000;
const ts = String(NOW / 1000);

test('valid signature passes, tampering and old timestamps fail', async () => {
  const body = '{"type":"email.opened"}';
  const good = `v1,${sign('msg_1', ts, body)}`;
  assert.equal(await mod.verifySvix(secret, 'msg_1', ts, good, body, NOW), true);
  assert.equal(await mod.verifySvix(secret, 'msg_1', ts, `v1,bad v1,${sign('msg_1', ts, body)}`, body, NOW), true); // any listed v1
  assert.equal(await mod.verifySvix(secret, 'msg_1', ts, good, body + ' ', NOW), false);
  assert.equal(await mod.verifySvix(secret, 'msg_2', ts, good, body, NOW), false);
  assert.equal(await mod.verifySvix(secret, 'msg_1', String(NOW / 1000 - 3600), `v1,${sign('msg_1', String(NOW / 1000 - 3600), body)}`, body, NOW), false);
  assert.equal(await mod.verifySvix('whsec_AAAA', 'msg_1', ts, good, body, NOW), false);
  assert.equal(await mod.verifySvix(secret, 'msg_1', ts, '', body, NOW), false);
});

test('tags: object and array shapes', () => {
  assert.deepEqual(mod.tagsOf({ waitlist_id: '7', kind: 'welcome' }), { waitlist_id: '7', kind: 'welcome' });
  assert.deepEqual(mod.tagsOf([{ name: 'kind', value: 'xmas' }]), { kind: 'xmas' });
  assert.deepEqual(mod.tagsOf(null), {});
});
