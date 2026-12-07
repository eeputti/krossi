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
  `Moi! Liityin Krossiin. Se löytää oman tasoisen tennispelikaverin, ja aukeaa Helsingissä 7.1. Liity sinäkin ilmaiseksi, niin saadaan kunnon pelit aikaiseksi: ${inviteUrl(code)}`;
const whatsappUrl = (code: string) => `https://wa.me/?text=${encodeURIComponent(inviteText(code))}`;
const mailtoUrl = (code: string) =>
  `mailto:?subject=${encodeURIComponent("Lähdetään pelaamaan tennistä!")}&body=${encodeURIComponent(inviteText(code))}`;
export const lotWord = (n: number) => (n === 1 ? "1 arpa" : `${n} arpaa`);

// ── Blocks ───────────────────────────────────────────────────────────────────
export type Block =
  | { t: "hero"; src: string; alt: string }
  | { t: "title"; text: string }
  | { t: "text"; lines: string[] }
  | { t: "lots"; lots: number }
  | { t: "steps"; joined: boolean }
  | { t: "prizes" }
  | { t: "meter"; total: number | null }
  | { t: "invite"; lead: string }
  | { t: "eelis"; sign: string };

type Ctx = { inviteCode: string };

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
      </tr></table>`, 2, 18);
    case "steps": {
      const row = (icon: string, n: string, head: string, sub: string, done = false) => `<tr>
        <td width="52" valign="top" style="padding:0 14px 14px 0"><img src="${IMG}/${icon}" width="44" height="44" alt="" style="display:block;border:0"></td>
        <td valign="top" style="padding:2px 0 14px"><div style="font-size:16px;font-weight:800;color:${INK};line-height:1.3">${e(n)} ${e(head)}${done ? ` <span style="display:inline-block;background:${LIME};border-radius:999px;padding:1px 8px;font-size:12px;vertical-align:2px">Tehty ✓</span>` : ""}</div>
        <div style="font-size:14px;color:${MUTED};line-height:1.45">${e(sub)}</div></td></tr>`;
      return pad(`<div style="margin:0 0 12px">${eyebrow("Näin voitat")}</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${row("ikoni-liity.png", "1.", "Liity listalle", "Olet perustajajäsen, Krossi on sulle ilmainen.", b.joined)}
        ${row("ikoni-kutsu.png", "2.", "Kutsu kaverit", "Jokainen kaveri, joka liittyy sun linkillä, on sulle yksi arpa.")}
        ${row("ikoni-voita.png", "3.", "Voita 7.1.", "Arvomme voittajat, kun Krossi aukeaa Helsingissä.")}
        </table>`, 6, 8);
    }
    case "prizes":
      return `<tr><td style="padding:0 18px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border:2px solid ${LIME};border-radius:20px;border-collapse:separate;overflow:hidden">
        <tr><td style="padding:18px 20px 0">${eyebrow("Pääpalkinto")}
          <div style="margin:10px 0 4px;font-size:24px;font-weight:800;letter-spacing:-0.5px;line-height:1.15;color:${INK}">Kymppikortti halliin!</div>
          <div style="font-size:15px;line-height:1.5;color:${INK}">Sun valitsemaan halliin pääkaupunkiseudulla. Arvotaan, kun listalla on ${LOT_GOAL} pelaajaa.</div></td></tr>
        <tr><td style="padding:4px 0 0"><img src="${IMG}/palkinnot.png" width="480" alt="Kymppikortti ja pallotuubi" style="display:block;width:100%;max-width:480px;height:auto;border:0"></td></tr>
        <tr><td style="padding:0 20px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:${INK};border-radius:14px;padding:12px 16px;color:#FFFFFF;font-size:15px;line-height:1.4"><b style="color:${LIME}">+ 10 pallotuubia</b> arvotaan joka tapauksessa!</td></tr></table></td></tr>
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
        <div style="font-size:14px;font-weight:700;color:${INK};margin:0 0 4px">Pelaajia listalla</div>
        <div style="margin:0 0 12px"><span style="font-size:40px;font-weight:800;letter-spacing:-1.2px;color:${INK};line-height:1">${n}</span><span style="font-size:22px;font-weight:800;color:${MUTED}">/${LOT_GOAL}</span></div>
        ${bar}
        <div style="font-size:14px;line-height:1.45;color:${INK};margin:12px 0 0">${full ? "Tavoite täynnä! Kymppikortti arvotaan 7.1." : `Vielä ${left} pelaajaa, niin kymppikortti arvotaan. Jokainen sun kaveri vie meitä lähemmäs!`}</div>
      </td></tr></table>`, 0, 20);
    }
    case "invite": {
      const link = inviteUrl(ctx.inviteCode);
      return pad(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${INK};border-radius:20px;border-collapse:separate"><tr><td style="padding:22px 22px 22px">
        <div style="font-size:22px;font-weight:800;letter-spacing:-0.4px;color:#FFFFFF;line-height:1.2;margin:0 0 6px">Kutsu kaveri, saat arvan</div>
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
    case "lots": return [`Sulla on nyt ${lotWord(b.lots)} arvonnassa.`, ""];
    case "steps": return ["Näin voitat:", "1. Liity listalle", "2. Kutsu kaverit: jokainen kaveri sun linkillä = yksi arpa", "3. Voita 7.1., kun Krossi aukeaa", ""];
    case "prizes": return [`Pääpalkinto: kymppikortti halliin (arvotaan, kun listalla on ${LOT_GOAL} pelaajaa). Lisäksi 10 pallotuubia arvotaan joka tapauksessa.`, ""];
    case "meter": return b.total == null ? [] : [`Pelaajia listalla: ${b.total}/${LOT_GOAL}`, ""];
    case "invite": return [b.lead, `Sun oma kutsulinkki: ${inviteUrl(ctx.inviteCode)}`, ""];
    case "eelis": return [b.sign, "", "Eelis, Krossi", `Kysyttävää? Soita ${PHONE_DISPLAY} tai vastaa tähän viestiin.`, ""];
  }
}

const FOOTER = "Arvonnan säännöt: krossi.app/arvonta. Sait tämän viestin, koska tämä osoite liitettiin Krossin odotuslistalle krossi.app-sivulla. Jos et liittynyt itse, voit jättää viestin huomiotta.";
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

// ── The three player mails ───────────────────────────────────────────────────
export type Kind = "welcome" | "reminder";

export function welcomeContent(total: number | null): Content {
  return {
    subject: "Ui juma, olet Krossin perustajajäsen! 🎾",
    preheader: "Krossi aukeaa Helsingissä 7.1. Kutsu kaveri, niin voit voittaa kymppikortin halliin!",
    blocks: [
      { t: "hero", src: "hero-tervetuloa.png", alt: "Krossi perustajajäsen" },
      { t: "title", text: "Ui juma, tervetuloa!" },
      { t: "text", lines: [
        "Ylensin sut Krossin perustajajäseneksi. Kiitos, että liityit!",
        "Krossi löytää sulle oman tasoisen pelikaverin. Se aukeaa Helsingissä 7.1., saat sen ilmaiseksi, ja laitan sulle viestin heti, kun pääset pelaamaan.",
      ] },
      { t: "steps", joined: true },
      { t: "prizes" },
      { t: "meter", total },
      { t: "invite", lead: "Kaverikin saa Krossin ilmaiseksi, ja mitä useampi liittyy, sitä parempia pelejä heti alussa. Kaikki voittaa!" },
      { t: "eelis", sign: "Hyviä pelejä, ja parempia pelejä tiedossa ;)" },
    ],
  };
}

export function reminderContent(total: number | null): Content {
  return {
    subject: "Haluatko pelata tennistä? 🎾",
    preheader: "Krossi aukeaa 7.1. Kutsu kaveri, niin olet arvonnassa: kymppikortti halliin + 10 pallotuubia.",
    blocks: [
      { t: "hero", src: "hero-muistutus.png", alt: "Kuka lähtee pelaa?" },
      { t: "title", text: "Haluatko pelata tennistä?" },
      { t: "text", lines: [
        "Krossi aukeaa Helsingissä 7.1. Kerätään porukka kasaan, niin Krossi ei aukea tyhjänä ja saadaan kunnon pelit heti alkuun!",
        "Sulla ei vielä ole arpoja. Yksi kaveri riittää, niin olet mukana arvonnassa.",
      ] },
      { t: "prizes" },
      { t: "meter", total },
      { t: "invite", lead: "Jokainen, joka liittyy sun linkillä, saa Krossin ilmaiseksi ja on sulle yksi arpa." },
      { t: "eelis", sign: "Nähdään kentällä!" },
    ],
  };
}

export function lotContent(lots: number, total: number | null): Content {
  return {
    subject: lots === 1 ? "Sait arvan! 🎟️" : `Sait arvan, nyt sulla on ${lots} arpaa! 🎟️`,
    preheader: `Kaveri liittyi Krossiin sun linkillä. Sulla on nyt ${lotWord(lots)} arvonnassa.`,
    blocks: [
      { t: "hero", src: "hero-arpa.png", alt: "+1 arpa" },
      { t: "title", text: "Sait arvan!" },
      { t: "text", lines: ["Kaveri liittyi Krossin odotuslistalle sun kutsulinkillä. Kiitos, että kutsuit!"] },
      { t: "lots", lots },
      { t: "meter", total },
      { t: "prizes" },
      { t: "invite", lead: "Kutsu lisää, niin saat lisää arpoja. Voittajat arvotaan 7.1., kun Krossi aukeaa." },
      { t: "eelis", sign: "Kiitos, että autat saamaan Helsingin pelit käyntiin!" },
    ],
  };
}

export function contentFor(kind: Kind, total: number | null): Content {
  return kind === "reminder" ? reminderContent(total) : welcomeContent(total);
}
