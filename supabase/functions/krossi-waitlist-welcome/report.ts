// report.ts — "Krossin viikko", the Monday 9.00 report to the owner (2026-12-07, launch plan: "liittyjät,
// mistä mainoksesta ne tuli ja mitä yksi liittyjä maksoi"). Data = krossi_weekly_report_data() (migration
// krossi_weekly_report); ad spend is typed in Ylläpito → Viikkoraportti. No Deno APIs: node can import it.
import { escapeHtml as e } from "./mail.ts";

export type ReportSource = { source: string; joined: number; profiles: number; eur: number | null };
export type Report = {
  weekStart: string; weekEnd: string; joined: number; profiles: number; adJoined: number; spend: number;
  total: number | null; helsinki: number | null; sources: ReportSource[];
};
type Mail = { subject: string; html: string; text: string };

export const ADMIN_URL = "https://krossi.app/pelaa/yllapito";
const GOAL = 100;
const INK = "#121212";
const MUTED = "#6A6A6A";
const PALE = "#F3F8CC";
const LIME = "#CFE414";

// Same names as Ylläpito (krossi/web/src/screens/admin/adminReport.js).
const LABELS: Record<string, string> = {
  "meta-peruu": "Mainos: kaveri perui",
  "meta-arvonta": "Mainos: arvonta",
  "meta-taso": "Mainos: oma taso",
  insta: "Instagram",
  tiktok: "TikTok",
  kaveri: "Kaverin kutsulinkki",
  suora: "Suoraan krossi.app",
  muu: "Muu linkki",
};
export const sourceLabel = (s: string) => LABELS[s] ?? (s.startsWith("meta-") ? `Mainos: ${s.slice(5)}` : s);
export const isAd = (s: string) => s.startsWith("meta-");

export const day = (iso: string) => {
  const [, m, d] = iso.split("-").map(Number);
  return `${d}.${m}.`;
};
export const euro = (n: number) => {
  const r = Math.round(n * 100) / 100;
  return `${Number.isInteger(r) ? r : r.toFixed(2).replace(".", ",")} €`;
};
export const perJoin = (eur: number | null, joined: number) => (eur && joined > 0 ? eur / joined : null);

function costText(s: ReportSource): string {
  if (!isAd(s.source)) return "";
  if (s.eur == null) return "kulut puuttuu";
  const per = perJoin(s.eur, s.joined);
  return per == null ? `${euro(s.eur)}, ei liittyjiä` : `${euro(s.eur)}, ${euro(per)}/liittyjä`;
}

export function renderReportMail(r: Report): Mail {
  const range = `${day(r.weekStart)}–${day(r.weekEnd)}`;
  const subject = `Krossin viikko ${range}: ${r.joined} ${r.joined === 1 ? "uusi liittyjä" : "uutta liittyjää"}`;
  const adPer = perJoin(r.spend, r.adJoined);
  const missing = r.sources.some((s) => isAd(s.source) && s.eur == null);
  const summary = r.spend > 0
    ? (adPer == null
      ? `Mainoksiin ${euro(r.spend)}, mutta niistä ei tullut liittyjiä.`
      : `Mainoksiin ${euro(r.spend)}, yksi liittyjä mainoksista maksoi ${euro(adPer)}.`)
    : "Mainoskuluja ei ole vielä lisätty tälle viikolle.";
  const shown = r.sources.filter((s) => s.joined > 0 || isAd(s.source));

  const tile = (label: string, value: string) =>
    `<td width="33%" valign="top" style="padding:0 4px"><div style="background:${PALE};border-radius:14px;padding:12px 12px 14px">
      <div style="font-size:12px;font-weight:700;color:${MUTED}">${e(label)}</div>
      <div style="font-size:28px;font-weight:800;letter-spacing:-0.8px;color:${INK};line-height:1.1;margin-top:4px">${e(value)}</div></div></td>`;
  const row = (s: ReportSource) => `<tr>
      <td style="padding:9px 0;border-bottom:1px solid #EDEDED;font-size:15px;font-weight:700;color:${INK}">${e(sourceLabel(s.source))}${
        costText(s) ? `<div style="font-size:13px;font-weight:500;color:${s.eur == null ? "#B4231A" : MUTED}">${e(costText(s))}</div>` : ""}</td>
      <td align="right" style="padding:9px 0 9px 8px;border-bottom:1px solid #EDEDED;font-size:18px;font-weight:800;color:${INK};white-space:nowrap">${s.joined}</td>
      <td align="right" style="padding:9px 0 9px 12px;border-bottom:1px solid #EDEDED;font-size:15px;color:${MUTED};white-space:nowrap">${s.profiles}</td>
    </tr>`;

  const html = `<!doctype html><html lang="fi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#F1F1F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Helvetica Neue',Helvetica,Arial,sans-serif;color:${INK}">
  <div style="max-width:560px;margin:0 auto;padding:24px 12px">
    <div style="background:#FFFFFF;border-radius:18px;padding:22px 18px 24px">
      <div style="font-size:13px;font-weight:800;color:${MUTED};margin:0 0 4px">Viikkoraportti</div>
      <h1 style="margin:0 0 16px;font-size:26px;line-height:1.15;font-weight:800;letter-spacing:-0.5px">Krossin viikko ${e(range)}</h1>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 -4px 18px"><tr>
        ${tile("Uusia liittyjiä", String(r.joined))}${tile("Teki profiilin", String(r.profiles))}${tile("Helsinki", `${r.helsinki ?? 0}/${GOAL}`)}
      </tr></table>
      <p style="margin:0 0 16px;font-size:16px;font-weight:700;line-height:1.45">${e(summary)}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td style="font-size:12px;font-weight:700;color:${MUTED};padding:0 0 4px">Mistä tuli</td>
          <td align="right" style="font-size:12px;font-weight:700;color:${MUTED};padding:0 0 4px 8px">Liittyi</td>
          <td align="right" style="font-size:12px;font-weight:700;color:${MUTED};padding:0 0 4px 12px">Profiili</td></tr>
        ${shown.map(row).join("")}
      </table>
      ${missing ? `<p style="margin:16px 0 10px;font-size:14px;line-height:1.45;color:${MUTED}">Lisää mainosten kulut Ads Managerista Ylläpitoon, niin näet hinnan per liittyjä.</p>
      <a href="${ADMIN_URL}" style="display:inline-block;background:${LIME};color:${INK};text-decoration:none;font-weight:800;font-size:15px;padding:12px 18px;border-radius:999px">Lisää mainoskulut</a>` : ""}
    </div>
  </div>
</body></html>`;

  const text = [
    `Krossin viikko ${range}`, "",
    `Uusia liittyjiä ${r.joined}, teki profiilin ${r.profiles}, Helsinki ${r.helsinki ?? 0}/${GOAL}.`,
    summary, "",
    ...shown.map((s) => `${sourceLabel(s.source)}: ${s.joined} liittyi, ${s.profiles} profiilia${costText(s) ? ` (${costText(s)})` : ""}`),
    ...(missing ? ["", `Lisää mainoskulut: ${ADMIN_URL}`] : []),
  ].join("\n");
  return { subject, html, text };
}
