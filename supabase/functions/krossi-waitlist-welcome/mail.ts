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
const inviteText = (code: string) =>
  `Moi! Liityin Krossiin. Se löytää oman tasoisen tennispelikaverin, ja aukeaa Helsingissä 7.1. Liity sinäkin ilmaiseksi ja tee profiili, niin saadaan kunnon pelit aikaiseksi: ${inviteUrl(code)}`;
const whatsappUrl = (code: string) => `https://wa.me/?text=${encodeURIComponent(inviteText(code))}`;
const mailtoUrl = (code: string) =>
  `mailto:?subject=${encodeURIComponent("Lähdetään pelaamaan tennistä!")}&body=${encodeURIComponent(inviteText(code))}`;
export const lotWord = (n: number) => (n === 1 ? "1 arpa" : `${n} arpaa`);

// ── Blocks ───────────────────────────────────────────────────────────────────
export type Block =
  | { t: "hero"; src: string; alt: string }
  | { t: "title"; text: string }
  | { t: "text"; lines: string[] }
  | { t: "lots"; lots: number; note?: string }
  | { t: "rows"; label?: string; items: Row[]; arrow?: boolean }
  | { t: "button"; label: string; href: string }
  | { t: "prizes" }
  | { t: "meter"; total: number | null }
  | { t: "invite"; lead: string; title?: string }
  | { t: "eelis"; sign: string };

type Row = { icon: string; head: string; sub: string };
type Ctx = { inviteCode: string };

export const APP_URL = `${APP_ORIGIN}/pelaa`;
// "Viimeistele profiilisi" link: profile_token is the row's own secret (not the public ref code).
export const finishUrl = (profileToken: string) => `${APP_ORIGIN}/pelaa/liity?t=${encodeURIComponent(profileToken)}`;

// The logic of the draw, one step leading to the next (the user, 7.12.: "jotenki et tää ois oikeest
// looginen"): free Krossi → own profile = lot → invite friends → more invites, more lots → prizes ↓.
// Since 7.12. evening a lot comes from a finished profile, not from the e-mail alone (profile plan).
const CHAIN: Row[] = [
  { icon: "ikoni-maila.png", head: "Saat Krossin ilmaiseksi", sub: "Olet perustajajäsen. Krossi aukeaa Helsingissä 7.1." },
  { icon: "ikoni-pallo.png", head: "Oma profiili = yksi arpa", sub: "Kun profiilisi on valmis, olet mukana arvonnassa." },
  { icon: "ikoni-liity.png", head: "Kutsu kavereita", sub: "Jokainen kaveri, joka tekee profiilin sun linkillä, on sulle yksi arpa lisää." },
  { icon: "ikoni-voita.png", head: "Mitä enemmän kutsuja, sitä enemmän arpoja", sub: "Kutsuja ei ole rajattu. 5 kaveria = 5 arpaa." },
  { icon: "ikoni-tuubi.png", head: "Arvoilla voitetaan palkintoja", sub: "Arvonta suoritetaan 7.1. Tässä palkinnot:" },
];
const chain = (): Block => ({ t: "rows", items: CHAIN, arrow: true });

const pad = (inner: string, top = 0, bottom = 22) => `<tr><td style="padding:${top}px 26px ${bottom}px">${inner}</td></tr>`;
const para = (line: string, extra = "") =>
  `<p style="margin:0 0 12px;font-size:16px;line-height:1.55;color:${INK}${extra}">${e(line)}</p>`;
const eyebrow = (text: string) =>
  `<span style="display:inline-block;background:${LIME};color:${INK};font-weight:800;font-size:12px;letter-spacing:.2px;padding:5px 11px;border-radius:999px">${e(text)}</span>`;

function html(b: Block, ctx: Ctx): string {
  switch (b.t) {
    case "hero":
      return `<tr><td style="padding:0"><img src="${IMG}/${b.src}" width="520" alt="${e(b.alt)}" style="display:block;width:100%;max-width:520px;height:auto;border:0;background:${INK}"></td></tr>`;
    case "title":
      return pad(`<h1 style="margin:0;font-size:32px;line-height:1.08;font-weight:800;letter-spacing:-0.8px;color:${INK}">${e(b.text)}</h1>`, 26, 14);
    case "text":
      return pad(b.lines.map((l) => para(l)).join(""), 0, 10);
    case "lots":
      return pad(`<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:separate"><tr>
        <td style="background:${INK};border-radius:18px;padding:14px 22px"><img src="${IMG}/ikoni-voita.png" width="40" height="40" alt="" style="display:inline-block;vertical-align:middle;border:0;margin-right:12px"><span style="vertical-align:middle;font-weight:800;font-size:28px;letter-spacing:-0.6px;color:${LIME}">${e(lotWord(b.lots))}</span></td>
      </tr></table>${b.note ? `<div style="font-size:15px;line-height:1.5;color:${INK};margin:10px 0 0">${e(b.note)}</div>` : ""}`, 2, 18);
    case "rows": {
      const row = (r: Row, last: boolean) => `<tr>
        <td width="62" valign="middle" style="padding:0 14px ${last ? 4 : 14}px 0"><img src="${IMG}/${r.icon}" width="52" height="52" alt="" style="display:block;border:0"></td>
        <td valign="middle" style="padding:0 0 ${last ? 4 : 14}px"><div style="font-size:18px;font-weight:800;letter-spacing:-0.3px;color:${INK};line-height:1.25">${e(r.head)}</div>
        <div style="font-size:15px;color:${MUTED};line-height:1.45">${e(r.sub)}</div></td></tr>`;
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
          <div style="font-size:15px;line-height:1.5;color:${INK}">Pääpalkinto on kymppikortti sun valitsemaan halliin pääkaupunkiseudulla. Se arvotaan, kun mukana on ${LOT_GOAL} pelaajaa. 10 pallotuubia arvotaan joka tapauksessa.</div></td></tr>
        <tr><td style="padding:4px 0 0"><img src="${IMG}/palkinnot.png" width="480" alt="Kymppikortti ja pallotuubi" style="display:block;width:100%;max-width:480px;height:auto;border:0"></td></tr>
        <tr><td style="padding:0 20px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:${INK};border-radius:14px;padding:12px 16px;color:#FFFFFF;font-size:15px;line-height:1.4"><b style="color:${LIME}">Arvonta suoritetaan 7.1.</b> Oma profiili ja jokainen kaveri = arpa.</td></tr></table></td></tr>
      </table></td></tr>`;
    case "meter": {
      if (b.total == null) return "";
      const n = Math.max(0, b.total);
      const full = n >= LOT_GOAL;
      const pct = full ? 100 : Math.max(4, Math.round((n / LOT_GOAL) * 100));
      const bar = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;background:#E6E6E6;border-radius:999px"><tr>
        <td width="${pct}%" style="background:${LIME};border-radius:999px;height:14px;font-size:0;line-height:0">&nbsp;</td>${full ? "" : `<td style="height:14px;font-size:0;line-height:0">&nbsp;</td>`}</tr></table>`;
      const left = LOT_GOAL - n;
      return pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PALE};border-radius:18px;border-collapse:separate"><tr><td style="padding:18px 20px 20px">
        <div style="font-size:14px;font-weight:700;color:${INK};margin:0 0 4px">Pelaajia mukana</div>
        <div style="margin:0 0 12px"><span style="font-size:40px;font-weight:800;letter-spacing:-1.2px;color:${INK};line-height:1">${n}</span><span style="font-size:22px;font-weight:800;color:${MUTED}">/${LOT_GOAL}</span></div>
        ${bar}
        <div style="font-size:14px;line-height:1.45;color:${INK};margin:12px 0 0">${full ? "Tavoite täynnä! Kymppikortti arvotaan 7.1." : `Vielä ${left} pelaajaa, niin kymppikortti arvotaan. Jokainen sun kaveri vie meitä lähemmäs!`}</div>
      </td></tr></table>`, 0, 20);
    }
    case "invite": {
      const link = inviteUrl(ctx.inviteCode);
      return pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${INK};border-radius:20px;border-collapse:separate"><tr><td style="padding:22px 22px 22px">
        <div style="font-size:22px;font-weight:800;letter-spacing:-0.4px;color:#FFFFFF;line-height:1.2;margin:0 0 6px">${e(b.title ?? "Kutsu kaveri, saat arvan")}</div>
        <div style="font-size:15px;line-height:1.5;color:#D6D6D6;margin:0 0 16px">${e(b.lead)}</div>
        <a href="${e(whatsappUrl(ctx.inviteCode))}" style="display:inline-block;background:${LIME};color:${INK};text-decoration:none;font-weight:800;font-size:16px;padding:14px 24px;border-radius:999px;margin:0 6px 8px 0">Kutsu WhatsAppilla</a>
        <a href="${e(mailtoUrl(ctx.inviteCode))}" style="display:inline-block;background:#2A2A2A;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:16px;padding:14px 22px;border-radius:999px;margin:0 0 8px">Sähköpostilla</a>
        <div style="font-size:13px;color:#BDBDBD;margin:10px 0 2px">Tai jaa oma kutsulinkkisi:</div>
        <a href="${e(link)}" style="color:${LIME};font-weight:700;font-size:15px;word-break:break-all;text-decoration:none">${e(link.replace("https://", ""))}</a>
      </td></tr></table>`, 0, 22);
    }
    case "eelis":
      return pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #EDEDED"><tr>
        <td width="124" valign="middle" style="padding:18px 10px 0 0"><img src="${IMG}/eelis.png" width="114" alt="Eelis Puro" style="display:block;border:0;width:114px;height:auto"></td>
        <td valign="middle" style="padding:18px 0 0">
          <div style="font-size:15px;line-height:1.45;color:${INK};margin:0 0 8px">${e(b.sign)}</div>
          <div style="font-size:18px;font-weight:800;color:${INK};letter-spacing:-0.3px">Eelis, Krossi</div>
          <div style="font-size:14px;line-height:1.45;color:${MUTED};margin:6px 0 10px">Kysyttävää? Soita tai laita viesti, tai vastaa suoraan tähän sähköpostiin.</div>
          <a href="tel:${PHONE_TEL}" style="display:inline-block;background:${INK};color:#FFFFFF;text-decoration:none;font-weight:800;font-size:15px;padding:10px 16px;border-radius:999px;white-space:nowrap">📞 ${PHONE_DISPLAY}</a>
        </td></tr></table>`, 4, 26);
  }
}

function text(b: Block, ctx: Ctx): string[] {
  switch (b.t) {
    case "hero": return [];
    case "title": return [b.text, ""];
    case "text": return b.lines.flatMap((l) => [l, ""]);
    case "lots": return [`Sulla on ${lotWord(b.lots)} arvonnassa.`, ...(b.note ? [b.note] : []), ""];
    case "rows": return [...(b.label ? [b.label + ":"] : []), ...b.items.map((r) => `${r.head}: ${r.sub}`), ""];
    case "button": return [`${b.label}: ${b.href}`, ""];
    case "prizes": return [`Palkinnot: kymppikortti halliin (arvotaan, kun mukana on ${LOT_GOAL} pelaajaa) + 10 pallotuubia joka tapauksessa. Arvonta suoritetaan 7.1.`, ""];
    case "meter": return b.total == null ? [] : [`Pelaajia mukana: ${b.total}/${LOT_GOAL}`, ""];
    case "invite": return [b.title ?? "Kutsu kaveri, saat arvan", b.lead, `Sun oma kutsulinkki: ${inviteUrl(ctx.inviteCode)}`, ""];
    case "eelis": return [b.sign, "", "Eelis, Krossi", `Kysyttävää? Soita ${PHONE_DISPLAY} tai vastaa tähän viestiin.`, ""];
  }
}

const FOOTER = "Arvonnan säännöt: krossi.app/arvonta. Sait tämän viestin, koska tämä osoite liitettiin Krossin odotuslistalle krossi.app-sivulla. Jos et liittynyt itse, voit jättää viestin huomiotta.";
// the user's line 7.12.: a safety valve when invites don't show up as lots (e.g. the app's own invite link)
const MISSING_LOTS = `Jos kutsuit kavereita, mutta arpoja ei näy, laita mulle viestiä tai soita ${PHONE_DISPLAY}.`;
const UNSUB_LABEL = "En halua enää viestejä Krossilta";

export type Content = { subject: string; preheader: string; blocks: Block[] };

export function renderBlocks(m: Content, inviteCode: string, unsubUrl: string): Mail {
  const ctx = { inviteCode };
  const body = m.blocks.map((b) => html(b, ctx)).join("\n");
  const htmlDoc = `<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${e(m.subject)}</title></head>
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
    <tr><td style="padding:18px 8px 0;font-size:12px;line-height:1.5;color:${MUTED}">${e(FOOTER)}<br><a href="${e(unsubUrl)}" style="color:${MUTED}">${UNSUB_LABEL}</a></td></tr>
  </table>
</td></tr></table>
</body></html>`;
  const plain = [...m.blocks.flatMap((b) => text(b, ctx)), "—", FOOTER, `${UNSUB_LABEL}: ${unsubUrl}`].join("\n");
  return { subject: m.subject, html: htmlDoc, text: plain };
}

// ── The player mails ─────────────────────────────────────────────────────────
export type Kind = "welcome" | "reminder" | "launch" | "profile_nudge";

// "Sait arpasi!": sent when the player's own profile is finished (that profile = their first lot).
export function welcomeContent(total: number | null, lots = 1): Content {
  return {
    subject: "Sait arpasi! Olet Krossin perustajajäsen 🎾",
    preheader: "Profiilisi on valmis ja olet mukana arvonnassa. Kutsu kavereita, niin saat lisää arpoja!",
    blocks: [
      { t: "hero", src: "hero-tervetuloa.png", alt: "Krossi perustajajäsen" },
      { t: "title", text: "Sait arpasi!" },
      { t: "text", lines: ["Ui juma, profiilisi on valmis! Ylensin sut Krossin perustajajäseneksi, ja olet mukana arvonnassa."] },
      { t: "lots", lots: Math.max(1, lots), note: MISSING_LOTS },
      chain(),
      { t: "prizes" },
      { t: "meter", total },
      { t: "invite", lead: "Kaverikin saa Krossin ilmaiseksi, ja mitä useampi liittyy, sitä parempia pelejä heti alussa. Kaikki voittaa!" },
      { t: "eelis", sign: "Krossi löytää sulle oman tasoisen pelikaverin. Laitan viestin heti, kun pääset pelaamaan!" },
    ],
  };
}

// "Joko oot kutsunut kavereita?" (the user, 7.12.): three days after joining, only to those whose
// link nobody has used yet. The invite link first, then why (the chain) and the prizes.
export function reminderContent(total: number | null): Content {
  return {
    subject: "Joko oot kutsunut kavereita? 🎾",
    preheader: "Laita oma linkki kavereille: jokainen kaveri, joka tekee profiilin, on sulle yksi arpa lisää.",
    blocks: [
      { t: "hero", src: "hero-muistutus.png", alt: "Kuka lähtee pelaa?" },
      { t: "title", text: "Joko oot kutsunut kavereita?" },
      { t: "text", lines: ["Sulla on yksi arpa omasta profiilista. Laita tää linkki kavereille, niin jokainen, joka tekee profiilin, on sulle yksi arpa lisää. Kaverikin saa Krossin ilmaiseksi!"] },
      { t: "invite", title: "Sun oma kutsulinkki", lead: "Yksi viesti kaveriporukkaan riittää." },
      chain(),
      { t: "prizes" },
      { t: "meter", total },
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
    preheader: "Nyt pääset pelaamaan. Löydä oman tasoinen pelikaveri Helsingistä, ja arvonta suoritetaan tänään!",
    blocks: [
      { t: "hero", src: "hero-auki.png", alt: "Krossi on auki!" },
      { t: "title", text: "Krossi on auki!" },
      { t: "text", lines: ["Nyt mennään! Krossi löytää sulle oman tasoisen pelikaverin Helsingistä. Perustajajäsenenä käytät sitä ilmaiseksi."] },
      { t: "button", label: "Avaa Krossi", href: APP_URL },
      { t: "rows", label: "Näin pääset pelaamaan", items: [
        { icon: "ikoni-maila.png", head: "Tee profiili", sub: "Kerro tasosi ja missä tykkäät pelata." },
        { icon: "ikoni-pallo.png", head: "Löydä pelikaveri", sub: "Krossi ehdottaa sulle oman tasoisia pelaajia." },
        { icon: "ikoni-kengat.png", head: "Sovi peli ja lähde kentälle", sub: "Sovitte ajan ja paikan suoraan Krossissa." },
      ] },
      lots > 0
        ? { t: "lots", lots, note: "Arvonta suoritetaan tänään. Voittajille ilmoitetaan sähköpostilla. Kiitos, että kutsuit!" }
        : { t: "text", lines: ["Arvonta suoritetaan tänään, ja voittajille ilmoitetaan sähköpostilla."] },
      ...(full
        ? [{ t: "prizes" } as Block, { t: "meter", total } as Block]
        : [{ t: "text", lines: [`Listalle ehti ${total ?? "monta"} pelaajaa. Tänään arvomme 10 pallotuubia kaikkien kutsujien kesken!`] } as Block]),
      { t: "invite", title: "Kutsu kaverit pelaamaan", lead: "Mitä useampi on mukana, sitä helpommin löytyy peli. Kaverikin saa Krossin ilmaiseksi." },
      { t: "eelis", sign: "Nähdään kentällä! Jos jokin ei toimi, kerro heti, niin korjaan." },
    ],
  };
}

export function lotContent(lots: number, total: number | null): Content {
  return {
    subject: lots === 1 ? "Sait arvan! 🎟️" : `Sait arvan, nyt sulla on ${lots} arpaa! 🎟️`,
    preheader: `Kaveri teki profiilin sun linkillä. Sulla on nyt ${lotWord(lots)} arvonnassa.`,
    blocks: [
      { t: "hero", src: "hero-arpa.png", alt: "+1 arpa" },
      { t: "title", text: "Sait arvan!" },
      { t: "text", lines: ["Kaveri teki Krossi-profiilin sun kutsulinkillä. Kiitos, että kutsuit!"] },
      { t: "lots", lots, note: "Mitä enemmän kutsuja, sitä enemmän arpoja. Arvoilla voitetaan palkintoja, ja arvonta suoritetaan 7.1." },
      { t: "text", lines: [MISSING_LOTS] },
      { t: "invite", title: "Kutsu lisää, saat lisää arpoja", lead: "Jokainen kaveri, joka tekee profiilin sun linkillä, on sulle yksi arpa." },
      { t: "prizes" },
      { t: "meter", total },
      { t: "eelis", sign: "Kiitos, että autat saamaan Helsingin pelit käyntiin!" },
    ],
  };
}

// "Viimeistele profiilisi" (profile plan, 7.12.): once, an hour after an e-mail-only join, and to
// everyone already on the list without a profile. One job: finish the profile.
export function profileNudgeContent(total: number | null, profileToken: string): Content {
  return {
    subject: "Viimeistele profiilisi, niin olet arvonnassa 🎾",
    preheader: "Vielä yksi askel: tee profiili, niin saat arvan ja olet mukana palkintojen arvonnassa 7.1.",
    blocks: [
      { t: "hero", src: "hero-tervetuloa.png", alt: "Krossi perustajajäsen" },
      { t: "title", text: "Vielä yksi askel!" },
      { t: "text", lines: ["Olet Krossin listalla, mutta profiilisi puuttuu vielä. Arpa tulee vasta valmiista profiilista, ja se vie pari minuuttia."] },
      { t: "button", label: "Viimeistele profiili", href: finishUrl(profileToken) },
      { t: "rows", label: "Profiiliin tulee", items: [
        { icon: "ikoni-maila.png", head: "Nimi ja kuva", sub: "Niin pelikaveri tunnistaa sut kentällä." },
        { icon: "ikoni-pallo.png", head: "Tasosi", sub: "Krossi ehdottaa sulle oman tasoisia pelaajia." },
        { icon: "ikoni-kentta.png", head: "Missä pelaat", sub: "Krossi aukeaa ensin Helsingissä 7.1." },
      ] },
      { t: "prizes" },
      { t: "meter", total },
      { t: "eelis", sign: "Profiilin kanssa pääset pelaamaan heti, kun Krossi aukeaa. Nähdään kentällä!" },
    ],
  };
}

export function contentFor(kind: Kind, total: number | null, lots = 0, profileToken = ""): Content {
  switch (kind) {
    case "reminder": return reminderContent(total);
    case "launch": return launchContent(lots, total);
    case "profile_nudge": return profileNudgeContent(total, profileToken);
    default: return welcomeContent(total, lots);
  }
}
