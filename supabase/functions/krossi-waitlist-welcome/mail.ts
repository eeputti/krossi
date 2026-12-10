// mail.ts — the odotuslista mails, built from blocks (2026-12-07, the user's wish: "sähköpostit
// rakentuu blokeista", logo top-left, pictures and icons instead of plain text, the main prize and
// the 10 tubes always visible, Eelis's face + phone at the end, replies go to Eelis).
//
// Every mail = logo + white card of blocks + footer. Pictures are PNGs on krossi.app/krossi/static/mail
// (drawn in krossi/web/scripts/mail-assets/boards.html, `node render.mjs` there); mail clients don't
// show SVG. Layout uses tables where things sit side by side, so Gmail / Outlook / iOS Mail agree.
// No Deno APIs here: `node` can import this file for previews (strip-types).

export type Mail = { subject: string; html: string; text: string };

export const APP_ORIGIN = "https://krossi.app";
export const LOT_GOAL = 100;
export const PHONE_DISPLAY = "050 326 0441";
export const PHONE_TEL = "+358503260441";
const IMG = `${APP_ORIGIN}/krossi/static/mail`;
// Same Instagram line as _shared/krossiMail.ts (this file stays self-contained).
const INSTAGRAM_URL = "https://www.instagram.com/krossi.app/";
const INSTAGRAM_LABEL = "Seuraa Krossia Instagramissa";
function instagramFootHtml(ink: string, muted: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto 14px"><tr>
        <td style="padding:0 8px 0 0;vertical-align:middle"><a href="${INSTAGRAM_URL}" style="text-decoration:none"><img src="${IMG}/ikoni-instagram.png" width="22" height="22" alt="Instagram" style="display:block;border:0"></a></td>
        <td style="vertical-align:middle;font-size:13px;line-height:1.4;color:${muted}"><a href="${INSTAGRAM_URL}" style="color:${muted};text-decoration:none">${INSTAGRAM_LABEL}</a> <a href="${INSTAGRAM_URL}" style="color:${ink};font-weight:800;text-decoration:none">@krossi.app</a></td>
      </tr></table>`;
}
const INK = "#121212";
const LIME = "#CFE414";
const PALE = "#F3F8CC";
const MUTED = "#6A6A6A";
const FONT = "-apple-system,BlinkMacSystemFont,'SF Pro Display','Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif";

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}
const e = escapeHtml;

export const inviteUrl = (code: string) => `${APP_ORIGIN}/?ref=${encodeURIComponent(code)}`;
// open = the launch mail (sent after the opening): no "aukeaa 7.1." any more (launch audit 7.12.)
const inviteText = (code: string, open = false) => open
  ? `Moi! Krossi on nyt auki Helsingissä. Se löytää oman tasoisen tennispelikaverin. Liity sinäkin ilmaiseksi, niin saadaan kunnon pelit aikaiseksi: ${inviteUrl(code)}`
  : `Moi! Liityin Krossiin. Se löytää oman tasoisen tennispelikaverin, ja aukeaa Helsingissä 7.1. Liity sinäkin ilmaiseksi ja tee profiili, niin saadaan kunnon pelit aikaiseksi: ${inviteUrl(code)}`;
const whatsappUrl = (code: string, open = false) => `https://wa.me/?text=${encodeURIComponent(inviteText(code, open))}`;
export const lotWord = (n: number) => (n === 1 ? "1 arpa" : `${n} arpaa`);

// ── Blocks ───────────────────────────────────────────────────────────────────
export type Block =
  | { t: "hero"; src: string; alt: string }
  | { t: "prize"; src: string; alt: string }
  | { t: "title"; text: string }
  | { t: "text"; lines: string[] }
  | { t: "lots"; lots: number; note?: string }
  | { t: "rows"; label?: string; items: Row[]; arrow?: boolean }
  | { t: "button"; label: string; href: string }
  | { t: "prizes"; date?: boolean } // date: false leaves the "Arvonta 7.1." strip out
  | { t: "meter"; total: number | null }
  | { t: "invite"; lead: string; title?: string; open?: boolean }
  | { t: "eelis"; sign: string };

type Row = { icon: string; head: string; sub: string };
type Ctx = { inviteCode: string };

export const APP_URL = `${APP_ORIGIN}/pelaa`;
// "Viimeistele profiilisi" link: profile_token is the row's own secret (not the public ref code).
export const finishUrl = (profileToken: string) => `${APP_ORIGIN}/pelaa/liity?t=${encodeURIComponent(profileToken)}`;
// Shown as plain text to copy, never a link: every ".", "/", "?" and "=" sits in its own span,
// so Gmail/Outlook/Apple Mail don't auto-link it (the user 7.12.: "iha vaa perus copy").
const plainLink = (text: string) =>
  e(text).replace(/([./?=])/g, '<span style="color:inherit;text-decoration:none">$1</span>');

// The draw in three short steps (the user 7.12.: logical, and "tekstit mahollisimma simppeleiks").
// The reader already has a profile when this shows, so it doesn't explain the own lot again.
const CHAIN: Row[] = [
  { icon: "ikoni-liity.png", head: "Kutsu kavereita", sub: "Kaverikin saa Krossin ilmaiseksi." },
  { icon: "ikoni-voita.png", head: "Jokainen kaveri = yksi arpa", sub: "Kun kaveri tekee profiilin." },
  { icon: "ikoni-tuubi.png", head: "Arvonta 7.1.", sub: "Tässä palkinnot:" },
];
const chain = (): Block => ({ t: "rows", items: CHAIN, arrow: true });

// the phone number is always a link (the user, 7.12.)
const PHONE_LINK = `<a href="tel:${PHONE_TEL}" style="color:${INK};font-weight:800;white-space:nowrap">${PHONE_DISPLAY}</a>`;
const rich = (s: string) => e(s).split(PHONE_DISPLAY).join(PHONE_LINK);

const pad = (inner: string, top = 0, bottom = 22) => `<tr><td style="padding:${top}px 26px ${bottom}px">${inner}</td></tr>`;
const para = (line: string) =>
  `<p style="margin:0 0 12px;font-size:16px;line-height:1.55;color:${INK}">${rich(line)}</p>`;
const eyebrow = (text: string) =>
  `<span style="display:inline-block;background:${LIME};color:${INK};font-weight:800;font-size:12px;letter-spacing:.2px;padding:5px 11px;border-radius:999px">${e(text)}</span>`;

function html(b: Block, ctx: Ctx): string {
  switch (b.t) {
    case "hero":
      return `<tr><td style="padding:0"><img src="${IMG}/${b.src}" width="520" alt="${e(b.alt)}" style="display:block;width:100%;max-width:520px;height:auto;border:0;background:${INK}"></td></tr>`;
    // the won prize on the lime ball (voitto-*.png, 520 × 260, transparent): sits on the white card
    case "prize":
      return `<tr><td style="padding:18px 0 0"><img src="${IMG}/${b.src}" width="520" alt="${e(b.alt)}" style="display:block;width:100%;max-width:520px;height:auto;border:0"></td></tr>`;
    case "title":
      return pad(`<h1 style="margin:0;font-size:32px;line-height:1.08;font-weight:800;letter-spacing:-0.8px;color:${INK}">${e(b.text)}</h1>`, 26, 14);
    case "text":
      return pad(b.lines.map((l) => para(l)).join(""), 0, 10);
    case "lots":
      return pad(`<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:separate"><tr>
        <td style="background:${INK};border-radius:18px;padding:14px 22px"><img src="${IMG}/ikoni-voita.png" width="40" height="40" alt="" style="display:inline-block;vertical-align:middle;border:0;margin-right:12px"><span style="vertical-align:middle;font-weight:800;font-size:28px;letter-spacing:-0.6px;color:${LIME}">${e(lotWord(b.lots))}</span></td>
      </tr></table>${b.note ? `<div style="font-size:15px;line-height:1.5;color:${INK};margin:10px 0 0">${rich(b.note)}</div>` : ""}`, 2, 18);
    case "rows": {
      const row = (r: Row, last: boolean) => `<tr>
        <td width="62" valign="middle" style="padding:0 14px ${last ? 4 : 14}px 0"><img src="${IMG}/${r.icon}" width="52" height="52" alt="" style="display:block;border:0"></td>
        <td valign="middle" style="padding:0 0 ${last ? 4 : 14}px"><div style="font-size:18px;font-weight:800;letter-spacing:-0.3px;color:${INK};line-height:1.25">${e(r.head)}</div>
        ${r.sub ? `<div style="font-size:15px;color:${MUTED};line-height:1.45">${e(r.sub)}</div>` : ""}</td></tr>`;
      return pad(`${b.label ? `<div style="margin:0 0 12px">${eyebrow(b.label)}</div>` : ""}<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${b.items.map((r, i) => row(r, i === b.items.length - 1)).join("")}
        </table>${b.arrow ? `<div style="text-align:center;font-size:26px;line-height:1;color:${INK};font-weight:800;margin:6px 0 0">↓</div>` : ""}`, 4, b.arrow ? 10 : 12);
    }
    case "button":
      return pad(`<a href="${e(b.href)}" style="display:block;background:${LIME};color:${INK};text-decoration:none;font-weight:800;font-size:19px;text-align:center;padding:17px 24px;border-radius:999px">${e(b.label)}</a>`, 2, 22);
    case "prizes":
      return `<tr><td style="padding:0 18px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border:2px solid ${LIME};border-radius:20px;border-collapse:separate;overflow:hidden">
        <tr><td style="padding:18px 20px 0">${eyebrow("Palkinnot")}
          <div style="margin:10px 0 4px;font-size:24px;font-weight:800;letter-spacing:-0.5px;line-height:1.15;color:${INK}">Kymppikortti halliin + 10 pallotuubia!</div>
          <div style="font-size:15px;line-height:1.5;color:${INK}">Kymppikortti arvotaan, kun mukana on ${LOT_GOAL} pelaajaa.</div></td></tr>
        <tr><td style="padding:4px 0 0"><img src="${IMG}/palkinnot.png" width="480" alt="Kymppikortti ja pallotuubi" style="display:block;width:100%;max-width:480px;height:auto;border:0"></td></tr>
        ${b.date === false ? "" : `<tr><td style="padding:0 20px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:${INK};border-radius:14px;padding:12px 16px;color:#FFFFFF;font-size:15px;line-height:1.4"><b style="color:${LIME}">Arvonta 7.1.</b></td></tr></table></td></tr>`}
      </table></td></tr>`;
    case "meter": {
      if (b.total == null) return "";
      const n = Math.max(0, b.total);
      const full = n >= LOT_GOAL;
      const pct = full ? 100 : Math.max(4, Math.round((n / LOT_GOAL) * 100));
      const bar = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;background:#E6E6E6;border-radius:999px"><tr>
        <td width="${pct}%" style="background:${LIME};border-radius:999px;height:14px;font-size:0;line-height:0">&nbsp;</td>${full ? "" : `<td style="height:14px;font-size:0;line-height:0">&nbsp;</td>`}</tr></table>`;
      return pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PALE};border-radius:18px;border-collapse:separate"><tr><td style="padding:18px 20px 20px">
        <div style="font-size:14px;font-weight:700;color:${INK};margin:0 0 4px">Pelaajia mukana</div>
        <div style="margin:0 0 12px"><span style="font-size:40px;font-weight:800;letter-spacing:-1.2px;color:${INK};line-height:1">${n}</span><span style="font-size:22px;font-weight:800;color:${MUTED}">/${LOT_GOAL}</span></div>
        ${bar}
        <div style="font-size:14px;line-height:1.45;color:${INK};margin:12px 0 0">${full ? "Tavoite täynnä! Kymppikortti arvotaan 7.1." : `Vielä ${LOT_GOAL - n}, niin kymppikortti arvotaan.`}</div>
      </td></tr></table>`, 0, 20);
    }
    case "invite": {
      const link = inviteUrl(ctx.inviteCode);
      return pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${INK};border-radius:20px;border-collapse:separate"><tr><td style="padding:22px 22px 22px">
        <div style="font-size:22px;font-weight:800;letter-spacing:-0.4px;color:#FFFFFF;line-height:1.2;margin:0 0 6px">${e(b.title ?? "Kutsu kavereita")}</div>
        <div style="font-size:15px;line-height:1.5;color:#D6D6D6;margin:0 0 16px">${e(b.lead)}</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;background:#2A2A2A;border-radius:14px;margin:0 0 8px"><tr>
          <td style="padding:14px 16px;font-size:15px;font-weight:700;color:${LIME};word-break:break-all;-webkit-user-select:all;user-select:all">${plainLink(link.replace("https://", ""))}</td>
        </tr></table>
        <div style="font-size:13px;line-height:1.45;color:#A8A8A8;margin:0 0 16px">Paina linkkiä pitkään ja kopioi, niin voit lähettää sen kaverille.</div>
        <a href="${e(whatsappUrl(ctx.inviteCode, b.open))}" style="display:block;background:${LIME};color:${INK};text-decoration:none;font-weight:800;font-size:16px;text-align:center;padding:14px 24px;border-radius:999px">Kutsu WhatsAppilla</a>
      </td></tr></table>`, 0, 22);
    }
    case "eelis":
      return pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #EDEDED"><tr>
        <td width="124" valign="middle" style="padding:18px 10px 0 0"><img src="${IMG}/eelis.png" width="114" alt="Eelis Puro" style="display:block;border:0;width:114px;height:auto"></td>
        <td valign="middle" style="padding:18px 0 0">
          <div style="font-size:18px;font-weight:800;color:${INK};letter-spacing:-0.3px">Eelis, Krossi</div>
          <div style="font-size:14px;line-height:1.45;color:${MUTED};margin:4px 0 10px">Kysyttävää? Soita tai vastaa tähän viestiin.</div>
          <a href="tel:${PHONE_TEL}" style="display:inline-block;background:${INK};color:#FFFFFF;text-decoration:none;font-weight:800;font-size:15px;padding:10px 16px;border-radius:999px;white-space:nowrap">📞 ${PHONE_DISPLAY}</a>
        </td></tr></table>
        <div style="font-size:16px;line-height:1.5;color:${INK};margin:18px 0 0">${rich(b.sign)}</div>`, 4, 26);
  }
}

function text(b: Block, ctx: Ctx): string[] {
  switch (b.t) {
    case "hero": case "prize": return [];
    case "title": return [b.text, ""];
    case "text": return b.lines.flatMap((l) => [l, ""]);
    case "lots": return [`Sulla on ${lotWord(b.lots)} arvonnassa.`, ...(b.note ? [b.note] : []), ""];
    case "rows": return [...(b.label ? [b.label + ":"] : []), ...b.items.map((r) => (r.sub ? `${r.head}: ${r.sub}` : r.head)), ""];
    case "button": return [`${b.label}: ${b.href}`, ""];
    case "prizes": return [`Palkinnot: kymppikortti halliin (arvotaan, kun mukana on ${LOT_GOAL} pelaajaa) + 10 pallotuubia joka tapauksessa.${b.date === false ? "" : " Arvonta 7.1."}`, ""];
    case "meter": return b.total == null ? [] : [`Pelaajia mukana: ${b.total}/${LOT_GOAL}`, ""];
    case "invite": return [b.title ?? "Kutsu kavereita", b.lead, `Sun kutsulinkki: ${inviteUrl(ctx.inviteCode)}`, ""];
    case "eelis": return ["Eelis, Krossi", `Kysyttävää? Soita ${PHONE_DISPLAY} tai vastaa tähän viestiin.`, "", b.sign, ""];
  }
}

const FOOTER = "Sait tämän viestin, koska liityit Krossin listalle krossi.app-sivulla. Jos et liittynyt itse, voit jättää viestin huomiotta.";
const UNSUB_LABEL = "En halua enää viestejä Krossilta";

export type Content = { subject: string; preheader: string; blocks: Block[] };

export function renderBlocks(m: Content, inviteCode: string, unsubUrl: string): Mail {
  const ctx = { inviteCode };
  const body = m.blocks.map((b) => html(b, ctx)).join("\n");
  const footLink = `color:${MUTED};font-weight:700;text-decoration:none`;
  const htmlDoc = `<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no"><style>a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;pointer-events:none!important}</style><title>${e(m.subject)}</title></head>
<body style="margin:0;padding:0;background:#F1F1F1;font-family:${FONT};color:${INK};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${e(m.preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F1F1F1"><tr><td align="center" style="padding:22px 12px 30px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;font-family:${FONT}">
    <tr><td style="padding:0 4px 16px" align="left"><a href="${APP_ORIGIN}" style="text-decoration:none"><img src="${IMG}/logo.png" width="123" height="38" alt="Krossi" style="display:block;border:0"></a></td></tr>
    <tr><td style="background:#FFFFFF;border-radius:22px;overflow:hidden">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${body}
      </table>
    </td></tr>
    <tr><td style="padding:26px 8px 0" align="center">
      <a href="${APP_ORIGIN}" style="text-decoration:none"><img src="${IMG}/logo.png" width="98" height="30" alt="Krossi" style="display:block;border:0;margin:0 auto"></a>
      <div style="font-size:14px;font-weight:700;color:${INK};margin:8px 0 12px">Oman tasoinen tennispelikaveri Helsingistä.</div>
      ${instagramFootHtml(INK, MUTED)}
      <div style="font-size:13px;line-height:1.6;margin:0 0 12px"><a href="${APP_ORIGIN}" style="${footLink}">krossi.app</a>&nbsp;&nbsp;&nbsp;<a href="${APP_ORIGIN}/arvonta" style="${footLink}">Arvonnan säännöt</a>&nbsp;&nbsp;&nbsp;<a href="${APP_ORIGIN}/tietosuoja" style="${footLink}">Tietosuoja</a></div>
      <div style="font-size:12px;line-height:1.5;color:${MUTED}">${e(FOOTER)}<br><a href="${e(unsubUrl)}" style="color:${MUTED}">${UNSUB_LABEL}</a></div>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
  const plain = [...m.blocks.flatMap((b) => text(b, ctx)), "—", "Krossi, oman tasoinen tennispelikaveri Helsingistä. krossi.app", `${INSTAGRAM_LABEL}: ${INSTAGRAM_URL}`, FOOTER, `${UNSUB_LABEL}: ${unsubUrl}`].join("\n");
  return { subject: m.subject, html: htmlDoc, text: plain };
}

// ── The player mails ─────────────────────────────────────────────────────────
// Short on purpose (the user 7.12.: "tekstit mahollisimma simppeleiks eikä todellakaa liia pitkiks").
export type Kind = "welcome" | "reminder" | "launch" | "profile_nudge" | "lastcall" | "xmas";

const SIGN = "Krossi löytää sulle oman tasoisen pelikaverin. Laitan viestin heti, kun pääset pelaamaan!";

// "Sait arpasi!": sent when the player's own profile is finished (that profile = their first lot).
export function welcomeContent(total: number | null, lots = 1): Content {
  return {
    subject: "Sait arpasi! 🎾",
    preheader: "Olet mukana arvonnassa 7.1. Kutsu kavereita, niin saat lisää arpoja!",
    blocks: [
      { t: "hero", src: "hero-tervetuloa.png", alt: "Krossi perustajajäsen" },
      { t: "title", text: "Sait arpasi!" },
      { t: "text", lines: ["Ui juma, olet nyt Krossin perustajajäsen!"] },
      { t: "lots", lots: Math.max(1, lots) },
      chain(),
      { t: "prizes" },
      { t: "meter", total },
      { t: "invite", lead: "Jokainen kaveri, joka tekee profiilin sun linkillä, on yksi arpa lisää." },
      { t: "eelis", sign: SIGN },
    ],
  };
}

// "Viimeistele profiilisi" (profile plan, 7.12.): once, an hour after an e-mail-only join, and to
// everyone already on the list without a profile. One job: finish the profile.
export function profileNudgeContent(total: number | null, profileToken: string): Content {
  return {
    subject: "Viimeistele profiilisi, niin olet arvonnassa 🎾",
    preheader: "Vielä yksi askel: tee profiili, niin saat arvan.",
    blocks: [
      { t: "hero", src: "hero-tervetuloa.png", alt: "Krossi perustajajäsen" },
      { t: "title", text: "Vielä yksi askel!" },
      { t: "text", lines: ["Tee profiili, niin saat arvan."] },
      { t: "button", label: "Viimeistele profiili", href: finishUrl(profileToken) },
      { t: "rows", label: "Profiiliin tulee", items: [
        { icon: "ikoni-maila.png", head: "Nimi ja kuva", sub: "Pelikaveri tunnistaa sut kentällä." },
        { icon: "ikoni-pallo.png", head: "Tasosi", sub: "Saat oman tasoisia pelaajia." },
        { icon: "ikoni-kentta.png", head: "Missä pelaat", sub: "Krossi avataan Helsingissä 7.1." },
      ] },
      { t: "prizes" },
      { t: "meter", total },
      { t: "eelis", sign: SIGN },
    ],
  };
}

// "Kenen kanssa sä yleensä pelaat?" (the user, 10.12.: the people first, the lot only as a bonus, no
// pressure; before that "Joko oot kutsunut kavereita?", 7.12.): three days after the welcome, only to
// those whose link nobody has used yet. No prizes block on purpose.
export function reminderContent(total: number | null): Content {
  return {
    subject: "Kenen kanssa sä yleensä pelaat? 🎾",
    preheader: "Kutsu hänet mukaan, niin kerätään porukka kasaan ennen avausta.",
    blocks: [
      { t: "hero", src: "hero-muistutus.png", alt: "Kuka lähtee pelaa?" },
      { t: "title", text: "Kenen kanssa sä yleensä pelaat?" },
      { t: "text", lines: ["Kutsu hänet Krossiin. Mitä enemmän meitä on 7.1., sitä helpommin jokainen löytää oman tasoisen pelikaverin."] },
      { t: "invite", title: "Sun kutsulinkki", lead: "Laita linkki pelikaverille. Saat samalla arvan lisää, kun hän tekee profiilin." },
      { t: "meter", total },
      // a small reminder of the draw (the user, 10.12.), below everything else on purpose
      { t: "text", lines: ["Muista myös arvonta 7.1.: palkintoina kymppikortti halliin ja 10 pallotuubia."] },
      { t: "eelis", sign: "Kerätään porukka kasaan, niin Krossi ei aukea tyhjänä. Nähdään kentällä!" },
    ],
  };
}

// "Krossi on auki!" (7.1.2027, the user's wish 7.12.): to everyone on the list when Helsinki opens.
export function launchContent(lots: number, total: number | null): Content {
  // the kymppikortti is drawn only if the list reached 100 (krossi.app/arvonta §5): show it only then
  const full = total != null && total >= LOT_GOAL;
  return {
    subject: "Krossi on auki! 🎾",
    preheader: "Nyt pääset pelaamaan. Arvonta on tänään!",
    blocks: [
      { t: "hero", src: "hero-auki.png", alt: "Krossi on auki!" },
      { t: "title", text: "Krossi on auki!" },
      { t: "text", lines: ["Nyt mennään! Löydä oman tasoinen pelikaveri Helsingistä."] },
      { t: "button", label: "Avaa Krossi", href: APP_URL },
      { t: "rows", label: "Näin pääset pelaamaan", items: [
        // most of the list already has a profile (it was their first lot): they just sign in (the user 7.12.)
        lots > 0
          ? { icon: "ikoni-maila.png", head: "Kirjaudu sisään", sub: "Profiilisi odottaa valmiina." }
          : { icon: "ikoni-maila.png", head: "Tee profiili", sub: "Kerro tasosi ja missä pelaat." },
        { icon: "ikoni-pallo.png", head: "Löydä pelikaveri", sub: "Saat oman tasoisia pelaajia." },
        { icon: "ikoni-kengat.png", head: "Sovi peli", sub: "Ja lähde kentälle!" },
      ] },
      lots > 0
        ? { t: "lots", lots, note: "Arvonta on tänään. Voittajille ilmoitetaan sähköpostilla." }
        : { t: "text", lines: ["Arvonta on tänään. Voittajille ilmoitetaan sähköpostilla."] },
      ...(full ? [{ t: "prizes" } as Block, { t: "meter", total } as Block] : []),
      { t: "invite", title: "Kutsu kaverit pelaamaan", lead: "Kaverikin saa Krossin ilmaiseksi.", open: true },
      { t: "eelis", sign: "Nähdään kentällä! Jos jokin ei toimi, kerro heti, niin korjaan." },
    ],
  };
}

// "Hyvää uutta vuotta!" (31.12.2026 10.00, the launch plan 7.12.; the user: the 31.12. mail is the New
// Year mail): once to everyone on the list, a week before the opening and the draw. With a profile:
// your lots + invite; without: finish the profile. Kind stays "lastcall" (migration krossi_waitlist_lastcall).
const NY_SIGN = "Hyvää uutta vuotta toivottaa Eelis. Nähdään kentällä 7.1.!";
export function lastCallContent(lots: number, total: number | null, profileToken: string): Content {
  if (lots > 0) {
    return {
      subject: "Hyvää uutta vuotta! Viikko aikaa 🎾",
      preheader: `Krossi aukeaa 7.1. Sulla on ${lotWord(lots)}. Kutsu kavereita, niin saat lisää.`,
      blocks: [
        { t: "hero", src: "hero-uusivuosi.png", alt: "Hyvää uutta vuotta!" },
        { t: "title", text: "Hyvää uutta vuotta!" },
        { t: "text", lines: ["Viikko aikaa! Krossi aukeaa Helsingissä ja arvonta on to 7.1."] },
        { t: "lots", lots, note: "Arvat lasketaan 6.1. klo 23.59 asti." },
        { t: "invite", title: "Vielä ehdit kutsua", lead: "Jokainen kaveri, joka tekee profiilin sun linkillä, on yksi arpa lisää." },
        { t: "prizes" },
        { t: "meter", total },
        { t: "eelis", sign: NY_SIGN },
      ],
    };
  }
  return {
    subject: "Hyvää uutta vuotta! Viikko aikaa tehdä profiili 🎾",
    preheader: "Tee profiili, niin olet mukana arvonnassa 7.1.",
    blocks: [
      { t: "hero", src: "hero-uusivuosi.png", alt: "Hyvää uutta vuotta!" },
      { t: "title", text: "Hyvää uutta vuotta!" },
      { t: "text", lines: ["Viikko aikaa! Tee profiili, niin olet mukana arvonnassa 7.1."] },
      { t: "button", label: "Tee profiili", href: finishUrl(profileToken) },
      { t: "prizes" },
      { t: "meter", total },
      { t: "eelis", sign: NY_SIGN },
    ],
  };
}

// "Hyvää joulua!" (23.12.2026 10.00, the user 7.12.: "jouluna ei myydä", only a greeting): no invite,
// no prizes, no lots. Migration krossi_waitlist_xmas.
export function xmasContent(): Content {
  return {
    subject: "Hyvää joulua! 🎄",
    preheader: "Kiitos, että olet mukana Krossissa.",
    blocks: [
      { t: "hero", src: "hero-joulu.png", alt: "Hyvää joulua!" },
      { t: "title", text: "Hyvää joulua! 🎄" },
      { t: "text", lines: ["Kiitos, että liityit Krossiin jo ennen avausta.", "Rauhallista joulua ja hyviä tennispelejä!"] },
      { t: "eelis", sign: "Hyvää joulua toivottaa Eelis. Vastaan jouluisin vähän huonommin puhelimeen, mutta kohta joulukin on ohi!" },
    ],
  };
}

// "Kiitti, että kutsuit!" (the user, 10.12.: the thanks first, the new lot said in the same mail;
// before that "Sait arvan!"): to the inviter when a friend finishes a profile with their link.
export function lotContent(lots: number, total: number | null): Content {
  return {
    subject: "Kiitti, että kutsuit! 🎾",
    preheader: `Kaverisi on nyt mukana. Sait samalla arvan, sulla on nyt ${lotWord(lots)}.`,
    blocks: [
      { t: "hero", src: "hero-arpa.png", alt: "+1 arpa" },
      { t: "title", text: "Kiitti, että kutsuit!" },
      { t: "text", lines: ["Kaverisi teki profiilin sun linkillä. Sun ansiosta Krossissa on pian paremmat pelit kaikille.", "Sait samalla arvan lisää. Sulla on nyt:"] },
      { t: "lots", lots },
      { t: "invite", title: "Tuleeko mieleen joku muu?", lead: "Laita linkki hänellekin. Jokainen kaveri on yksi arpa lisää." },
      { t: "prizes", date: false }, // the user, 10.12.: the "Arvonta 7.1." strip sits badly here
      { t: "meter", total },
      { t: "eelis", sign: "Kiitos, että autat saamaan Helsingin pelit käyntiin!" },
    ],
  };
}

export function contentFor(kind: Kind, total: number | null, lots = 0, profileToken = ""): Content {
  switch (kind) {
    case "reminder": return reminderContent(total);
    case "launch": return launchContent(lots, total);
    case "profile_nudge": return profileNudgeContent(total, profileToken);
    case "lastcall": return lastCallContent(lots, total, profileToken);
    case "xmas": return xmasContent();
    default: return welcomeContent(total, lots);
  }
}

// "Voitit!" (2026-12-07, the user's wish): the 7.1.2027 arvonta winner's mail, one per saved winner
// (krossi_claim_draw_mails, migration krossi_draw_winner_mails). Replies reach Eelis; the answer
// time is 14 days from the draw (krossi.app/arvonta §6), so a replacement gets its own date.
export type Prize = "kymppikortti" | "pallotuubi";

/** drawn_at + 14 days as a Helsinki date, "21.1." */
export function answerBy(drawnAt: string | Date): string {
  const d = new Date(new Date(drawnAt).getTime() + 14 * 24 * 3600 * 1000);
  const [day, month] = d.toLocaleDateString("fi-FI", { timeZone: "Europe/Helsinki", day: "numeric", month: "numeric" }).split(".");
  return `${Number(day)}.${Number(month)}.`;
}

export function winContent(prize: Prize, drawnAt: string | Date): Content {
  const by = answerBy(drawnAt);
  if (prize === "kymppikortti") {
    return {
      subject: "Voitit kymppikortin! 🏆",
      preheader: "Voitit Krossin arvonnan pääpalkinnon.",
      blocks: [
        { t: "prize", src: "voitto-kymppikortti.png", alt: "Kymppikortti" },
        { t: "title", text: "Voitit kymppikortin! 🏆" },
        { t: "text", lines: [
          "Onnea! Voitit Krossin arvonnan pääpalkinnon: kymppikortin haluamaasi tennishalliin pääkaupunkiseudulla.",
          "Vastaa tähän viestiin ja kerro, mihin halliin haluat kortin ja kenen nimiin se ostetaan.",
          `Vastaathan viimeistään ${by}, muuten arvomme palkinnolle uuden voittajan.`,
        ] },
        { t: "eelis", sign: "Onnea vielä kerran ja hyviä pelejä! Eelis" },
      ],
    };
  }
  return {
    subject: "Voitit pallotuubin! 🎾",
    preheader: "Voitit Krossin arvonnassa pallotuubin.",
    blocks: [
      { t: "prize", src: "voitto-tuubi.png", alt: "Pallotuubi ja tennispallo" },
      { t: "title", text: "Voitit pallotuubin! 🎾" },
      { t: "text", lines: [
        "Onnea! Voitit Krossin arvonnassa pallotuubin. Saat sen kahdella tavalla:",
      ] },
      // no posting (the user, 7.12.): Eelis leaves the tube at a hall's desk, or MobilePay 10 € (arvonta §5–6)
      { t: "rows", items: [
        { icon: "ikoni-tuubi.png", head: "Hae hallista", sub: "Tuon tuubin sun nimellä Taliin, Taivallahteen, Meilahteen tai Esport Centeriin. Muustakin paikasta voidaan sopia." },
        { icon: "ikoni-puhelin.png", head: "10 € MobilePaylla", sub: "Jos mikään halli ei sovi, laitan tuubin arvon sulle rahana." },
      ] },
      { t: "text", lines: [
        "Vastaa tähän viestiin ja kerro, mistä haluat hakea tuubin. Jos haluat rahat, laita mukaan puhelinnumerosi.",
        `Vastaathan viimeistään ${by}, muuten arvomme tuubille uuden voittajan.`,
      ] },
      { t: "eelis", sign: "Onnea vielä kerran ja hyviä pelejä! Eelis" },
    ],
  };
}
