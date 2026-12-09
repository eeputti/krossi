// Cloudflare Worker "krossi-hallinta": krossi.app/hallinta and hallinta.krossi.app.
//
// krossi.app/hallinta* is a more specific route than the main worker's krossi.app/*, so these
// paths come here and everything else on krossi.app stays with the "krossi" worker. The page
// lives on krossi.app itself (not on its own host) so it shares the Krossi app's sign-in;
// hallinta.krossi.app is only a short address that redirects there.
//
// The page holds no data: it calls Supabase functions that check krossi_is_admin() themselves.

const HOME = 'https://krossi.app/hallinta';

const SECURITY_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Cache-Control': 'no-store',
};

function withHeaders(response) {
  const res = new Response(response.body, response);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.headers.set(k, v);
  return res;
}

export function route(url) {
  if (url.hostname === 'hallinta.krossi.app') return { redirect: HOME };
  if (url.hostname === 'www.krossi.app') return { redirect: `https://krossi.app${url.pathname}` };
  const p = url.pathname;
  if (p === '/hallinta/app.js' || p === '/hallinta/app.css') return { asset: p };
  if (p === '/hallinta' || p === '/hallinta/' || p.startsWith('/hallinta/')) return { asset: '/hallinta/index.html' };
  // e.g. /hallintaX: not ours, but this worker answers for the whole pattern
  return { redirect: HOME };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const r = route(url);
    if (r.redirect) return Response.redirect(r.redirect, 302);
    const res = await env.ASSETS.fetch(new Request(new URL(r.asset, url.origin), request));
    return withHeaders(res);
  },
};
