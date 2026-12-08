// _shared/krossiMail.ts — one look for every Krossi app mail (krossi-notify, krossi-reminders,
// guestMail), the same family as the odotuslista mails (krossi-waitlist-welcome/mail.ts):
// ball logo top-left, white card, a drawn picture on top of the social mails, big heading,
// facts in a pale-lime box, faces + names of the players, a full-width lime button.
// The user, 7.12.2026: "ota mallia launch-viesteistä", pictures, no racket or shoe, game-day mail
// says where, when and who against + "Hyviä pelejä!", finished games go straight to the calendar.
// Booking, payment and report mails use the same card without a picture (matter-of-fact).
//
// Pictures are PNGs on krossi.app/krossi/static/mail (drawn in
// krossi/web/scripts/mail-assets/boards-app.html, `node render-app.mjs` there); mail clients don't
// show SVG. Tables where things sit side by side, so Gmail / Outlook / iOS Mail agree.
// No Deno APIs here: `node` can import this file for previews (strip-types).

export const MAIL_ORIGIN = "https://krossi.app";
const IMG = `${MAIL_ORIGIN}/krossi/static/mail`;
export const INSTAGRAM_URL = "https://www.instagram.com/krossi.app/";
export const INSTAGRAM_LABEL = "Seuraa Krossia Instagramissa";
// Small "Seuraa Krossia Instagramissa @krossi.app" line at the foot of every Krossi mail.
export function instagramFootHtml(ink: string, muted: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto 14px"><tr>
        <td style="padding:0 8px 0 0;vertical-align:middle"><a href="${INSTAGRAM_URL}" style="text-decoration:none"><img src="${IMG}/ikoni-instagram.png" width="22" height="22" alt="Instagram" style="display:block;border:0"></a></td>
        <td style="vertical-align:middle;font-size:13px;line-height:1.4;color:${muted}"><a href="${INSTAGRAM_URL}" style="color:${muted};text-decoration:none">${INSTAGRAM_LABEL}</a> <a href="${INSTAGRAM_URL}" style="color:${ink};font-weight:800;text-decoration:none">@krossi.app</a></td>
      </tr></table>`;
}
const INK = "#121212";
const LIME = "#CFE414";
const PALE = "#F3F8CC";
const PALE_LINE = "#E3EBA8";
const MUTED = "#6A6A6A";
const FONT = "-apple-system,BlinkMacSystemFont,'SF Pro Display','Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif";

export type Hero =
  | "hero-kutsu" | "hero-uusi-peli" | "hero-paikka" | "hero-pelipaiva" | "hero-huomenna" | "hero-viesti"
  | "hero-liittyi-1" | "hero-liittyi-2" | "hero-liittyi-3";

export interface MailPerson {
  name: string;
  sub?: string | null; // "Keskitaso, Helsinki"
  photo?: string | null; // https only
}

export interface ScoreSide {
  names: string; // "Eelis" or "Eelis & Aino"
  photo?: string | null;
  won: boolean;
}

export interface MailCalendar {
  uid: string;
  title: string;
  start: string; // ISO
  end: string; // ISO
  location: string;
  description: string;
  url: string;
}

export interface MailContent {
  subject: string;
  preheader: string;
  hero?: Hero | null;
  heading: string;
  paragraphs: string[];
  quote?: string | null;
  facts?: [string, string][];
  peopleLabel?: string;
  people?: MailPerson[];
  score?: { top: ScoreSide; bottom: ScoreSide; sets: [number, number][]; note: string } | null;
  calendar?: MailCalendar | null;
  cta: { label: string; url: string } | null;
  outro?: string | null;
}

export interface MailFooter {
  reason: string; // "Saat tämän, koska käytät Krossia."
  link?: { label: string; url: string } | null;
}

export interface RenderedMail {
  subject: string;
  html: string;
  text: string;
  attachments?: { filename: string; content: string; content_type?: string }[];
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}
const e = escapeHtml;

export function mailFirstName(name: unknown, fallback = "Pelaaja"): string {
  return (typeof name === "string" ? name.trim().split(/\s+/)[0] : "") || fallback;
}

// "keskitaso" -> "Keskitaso", "kilpapelaaja,D1" -> "Kilpapelaaja"
const LEVELS: Record<string, string> = {
  aloittelija: "Aloittelija",
  keskitaso: "Keskitaso",
  edistynyt: "Edistynyt",
  kilpapelaaja: "Kilpapelaaja",
};
export function personSub(skillLevel: unknown, area: unknown): string | null {
  const level = typeof skillLevel === "string" ? LEVELS[skillLevel.split(",")[0]?.trim()] ?? "" : "";
  const place = typeof area === "string" ? area.split(",")[0]?.trim() ?? "" : "";
  return [level, place].filter(Boolean).join(", ") || null;
}

export const safePhoto = (url: unknown) => (typeof url === "string" && /^https:\/\/[^\s"'<>]+$/.test(url) ? url : null);

// The old mails wrote details as emoji lines ("🗓 to 10.12. klo 22"); these become label + value rows.
const LINE_LABELS: [string, string][] = [["🗓", "Milloin"], ["📍", "Missä"], ["🎾", "Peli"], ["👋", "Paikkoja"], ["✅", "Paikkoja"], ["💳", "Hinta"]];
export function factsFromLines(lines: string[] | undefined): [string, string][] {
  return (lines ?? []).map((line) => {
    for (const [icon, label] of LINE_LABELS) {
      if (line.startsWith(icon)) return [label, line.slice(icon.length).replace(/^\uFE0F?\s*/, "")] as [string, string];
    }
    return ["", line] as [string, string];
  });
}

// ── Calendar ─────────────────────────────────────────────────────────────────

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsEsc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (m) => `\\${m}`);

export function buildIcs(c: MailCalendar): string {
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Krossi//krossi.app//FI", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${c.uid}@krossi.app`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(c.start)}`,
    `DTEND:${stamp(c.end)}`,
    `SUMMARY:${icsEsc(c.title)}`,
    `LOCATION:${icsEsc(c.location)}`,
    `DESCRIPTION:${icsEsc([c.description, c.url].filter(Boolean).join("\n"))}`,
    `URL:${c.url}`,
    "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", "DESCRIPTION:Tennispeli kahden tunnin päästä", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}

export function googleCalendarUrl(c: MailCalendar): string {
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: c.title,
    dates: `${stamp(c.start)}/${stamp(c.end)}`,
    location: c.location,
    details: [c.description, c.url].filter(Boolean).join("\n"),
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

export function outlookCalendarUrl(c: MailCalendar): string {
  const q = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: c.title,
    startdt: new Date(c.start).toISOString(),
    enddt: new Date(c.end).toISOString(),
    location: c.location,
    body: [c.description, c.url].filter(Boolean).join("\n"),
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${q}`;
}

function base64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

// ── Blocks ───────────────────────────────────────────────────────────────────

const row = (inner: string, top = 0, bottom = 22) => `<tr><td style="padding:${top}px 26px ${bottom}px">${inner}</td></tr>`;

function avatar(name: string, photo: string | null | undefined, size: number): string {
  const src = safePhoto(photo);
  if (src) {
    return `<img src="${e(src)}" width="${size}" height="${size}" alt="" style="display:block;width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;border:0;background:${PALE}">`;
  }
  const initial = e((name.trim()[0] ?? "K").toUpperCase());
  return `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${LIME};color:${INK};font-weight:800;font-size:${Math.round(size * 0.42)}px;line-height:${size}px;text-align:center">${initial}</div>`;
}

const pillLink = (label: string, url: string) =>
  `<a href="${e(url)}" style="display:inline-block;border:2px solid ${INK};color:${INK};text-decoration:none;font-weight:800;font-size:14px;padding:9px 14px;border-radius:999px;white-space:nowrap">${e(label)}</a>`;

function factsBlock(facts: [string, string][]): string {
  const rows = facts.map(([label, value], i) => {
    const line = i ? `border-top:1px solid ${PALE_LINE};` : "";
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      ${label ? `<td width="92" valign="top" style="padding:10px 10px 10px 0;font-size:14px;color:${MUTED};${line}">${e(label)}</td>` : ""}
      <td valign="top" style="padding:10px 0;font-size:17px;font-weight:800;letter-spacing:-0.2px;color:${INK};${line}">${e(value)}</td></tr></table>`;
  }).join("");
  return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PALE};border-radius:18px;border-collapse:separate"><tr><td style="padding:8px 18px">${rows}</td></tr></table>`);
}

function peopleBlock(label: string | undefined, people: MailPerson[]): string {
  const list = people.map((p, i) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${i ? "border-top:1px solid #EDEDED;" : ""}"><tr>
    <td width="66" valign="middle" style="padding:12px 14px 12px 0">${avatar(p.name, p.photo, 52)}</td>
    <td valign="middle" style="padding:12px 0"><div style="font-size:18px;font-weight:800;letter-spacing:-0.3px;color:${INK}">${e(p.name)}</div>
    ${p.sub ? `<div style="font-size:14px;color:${MUTED}">${e(p.sub)}</div>` : ""}</td></tr></table>`).join("");
  return row(`${label ? `<div style="font-size:14px;font-weight:800;color:${INK};margin:0 0 2px">${e(label)}</div>` : ""}${list}`, 0, 18);
}

function scoreBlock(score: NonNullable<MailContent["score"]>): string {
  const cols = 3 + score.sets.length;
  const side = (s: ScoreSide, mine: 0 | 1, top: boolean) => {
    const pad = top ? "18px 0 10px" : "10px 0 18px";
    return `<tr>
      <td width="58" style="padding:${top ? "18px" : "10px"} 12px ${top ? "10px" : "18px"} 18px">${avatar(s.names, s.photo, 44)}</td>
      <td style="padding:${pad};font-size:19px;font-weight:800;color:#FFFFFF;letter-spacing:-0.3px">${e(s.names)}${s.won ? ` <span style="color:${LIME};font-size:15px">✓</span>` : ""}</td>
      ${score.sets.map((set) => `<td width="40" align="center" style="padding:${pad};font-size:28px;font-weight:800;color:${set[mine] > set[1 - mine] ? LIME : "#8A8A8A"}">${set[mine]}</td>`).join("")}
      <td width="14"></td></tr>`;
  };
  return `<tr><td style="padding:22px 18px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${INK};border-radius:20px;border-collapse:separate">
    <tr><td colspan="${cols}" style="padding:16px 18px 0"><span style="display:inline-block;background:${LIME};color:${INK};font-weight:800;font-size:12px;padding:5px 11px;border-radius:999px">Ottelun tulos</span>${score.note ? ` <span style="font-size:13px;color:#BDBDBD;margin-left:6px">${e(score.note)}</span>` : ""}</td></tr>
    ${side(score.top, 0, true)}
    <tr><td colspan="${cols}" style="padding:0 18px"><div style="border-top:1px solid #2E2E2E;font-size:0;line-height:0">&nbsp;</div></td></tr>
    ${side(score.bottom, 1, false)}
  </table></td></tr>`;
}

function calendarBlock(c: MailCalendar): string {
  return row(`<div style="font-size:14px;font-weight:800;color:${INK};margin:0 0 10px">Lisää kalenteriin</div>
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td style="padding:0 8px 0 0">${pillLink("Google-kalenteri", googleCalendarUrl(c))}</td>
      <td style="padding:0">${pillLink("Outlook", outlookCalendarUrl(c))}</td>
    </tr></table>
    <div style="font-size:13px;line-height:1.45;color:${MUTED};margin:8px 0 0">iPhone ja muut kalenterit: avaa liite peli.ics</div>`);
}

// ── Render ───────────────────────────────────────────────────────────────────

export function renderKrossiMail(m: MailContent, recipientName: string | null, footer: MailFooter): RenderedMail {
  const hi = `Moi ${mailFirstName(recipientName)}!`;
  const parts: string[] = [];
  if (m.score) parts.push(scoreBlock(m.score));
  else if (m.hero) parts.push(`<tr><td style="padding:0"><img src="${IMG}/${m.hero}.png" width="520" alt="" style="display:block;width:100%;max-width:520px;height:auto;border:0;background:${INK}"></td></tr>`);
  parts.push(row(`<div style="font-size:15px;color:${MUTED};margin:0 0 6px">${e(hi)}</div><h1 style="margin:0;font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-0.8px;color:${INK}">${e(m.heading)}</h1>`, m.hero || m.score ? 24 : 28, 8));
  if (m.paragraphs.length) {
    parts.push(row(m.paragraphs.map((p) => `<p style="margin:0 0 10px;font-size:16px;line-height:1.55;color:${INK}">${e(p)}</p>`).join(""), 6, 10));
  } else {
    parts.push(`<tr><td style="padding:0 0 10px;font-size:0;line-height:0">&nbsp;</td></tr>`);
  }
  if (m.quote) {
    parts.push(row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate"><tr><td style="background:${INK};color:#FFFFFF;border-radius:20px 20px 20px 6px;padding:16px 18px;font-size:17px;line-height:1.45">${e(m.quote)}</td></tr></table>`));
  }
  if (m.facts?.length) parts.push(factsBlock(m.facts));
  if (m.people?.length) parts.push(peopleBlock(m.peopleLabel, m.people));
  if (m.calendar) parts.push(calendarBlock(m.calendar));
  if (m.cta) {
    parts.push(row(`<a href="${e(m.cta.url)}" style="display:block;background:${LIME};color:${INK};text-decoration:none;font-weight:800;font-size:18px;text-align:center;padding:16px 24px;border-radius:999px">${e(m.cta.label)}</a>`, 4, m.outro ? 18 : 26));
  }
  if (m.outro) parts.push(`<tr><td align="center" style="padding:0 26px 26px"><div style="font-size:24px;font-weight:800;letter-spacing:-0.5px;color:${INK}">${e(m.outro)}</div></td></tr>`);

  const footLink = footer.link
    ? `<br><a href="${e(footer.link.url)}" style="color:${MUTED}">${e(footer.link.label)}</a>`
    : "";
  const html = `<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${e(m.subject)}</title></head>
<body style="margin:0;padding:0;background:#F1F1F1;font-family:${FONT};color:${INK};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${e(m.preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F1F1F1"><tr><td align="center" style="padding:22px 12px 30px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;font-family:${FONT}">
    <tr><td style="padding:0 4px 16px" align="left"><a href="${MAIL_ORIGIN}/pelaa" style="text-decoration:none"><img src="${IMG}/logo.png" width="123" height="38" alt="Krossi" style="display:block;border:0"></a></td></tr>
    <tr><td style="background:#FFFFFF;border-radius:22px;overflow:hidden">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${parts.join("\n")}
      </table>
    </td></tr>
    <tr><td style="padding:24px 8px 0" align="center">
      <a href="${MAIL_ORIGIN}/pelaa" style="text-decoration:none"><img src="${IMG}/logo.png" width="98" height="30" alt="Krossi" style="display:block;border:0;margin:0 auto"></a>
      <div style="font-size:14px;font-weight:700;color:${INK};margin:8px 0 12px">Oman tasoinen tennispelikaveri.</div>
      ${instagramFootHtml(INK, MUTED)}
      <div style="font-size:12px;line-height:1.5;color:${MUTED}">${e(footer.reason)}${footLink}</div>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;

  const text = [
    hi,
    "",
    m.heading,
    ...m.paragraphs,
    ...(m.score ? ["", `${m.score.top.names} ${m.score.sets.map((s) => `${s[0]}–${s[1]}`).join(" ")} ${m.score.bottom.names}`] : []),
    ...(m.quote ? ["", `"${m.quote}"`] : []),
    ...(m.facts?.length ? ["", ...m.facts.map(([l, v]) => (l ? `${l}: ${v}` : v))] : []),
    ...(m.people?.length ? ["", ...(m.peopleLabel ? [`${m.peopleLabel}:`] : []), ...m.people.map((p) => (p.sub ? `${p.name} (${p.sub})` : p.name))] : []),
    ...(m.calendar ? ["", `Lisää Google-kalenteriin: ${googleCalendarUrl(m.calendar)}`, "Muut kalenterit: avaa liite peli.ics"] : []),
    ...(m.cta ? ["", `${m.cta.label}: ${m.cta.url}`] : []),
    ...(m.outro ? ["", m.outro] : []),
    "",
    "—",
    `${INSTAGRAM_LABEL}: ${INSTAGRAM_URL}`,
    footer.reason,
    ...(footer.link ? [`${footer.link.label}: ${footer.link.url}`] : []),
  ].filter((line, i, all) => line !== "" || all[i - 1] !== "").join("\n");

  const out: RenderedMail = { subject: m.subject, html, text };
  if (m.calendar) out.attachments = [{ filename: "peli.ics", content: base64Utf8(buildIcs(m.calendar)), content_type: "text/calendar; charset=utf-8" }];
  return out;
}
