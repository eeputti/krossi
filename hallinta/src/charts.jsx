// charts.jsx — the two hand-drawn SVG charts of the hallinta page. One colour code everywhere:
// blue = gave an e-mail, no profile yet; green = finished profile (validated pair, both pass
// 3:1 on white and stay apart for colour-blind readers). Hover/focus shows the exact numbers.

import { useEffect, useRef, useState } from 'react';
import { dayLabel, sourceLabel } from './format.js';

export const SERIES = [
  { key: 'profile', label: 'Valmis profiili', color: 'var(--s-profile)' },
  { key: 'rest', label: 'Ei vielä profiilia', color: 'var(--s-rest)' },
];

export function Legend({ labels = {} }) {
  return (
    <div className="c-legend">
      {SERIES.map((s) => (
        <span key={s.key}><i style={{ background: s.color }} />{labels[s.key] || s.label}</span>
      ))}
    </div>
  );
}

function niceMax(n) {
  if (n <= 4) return 4;
  if (n <= 10) return 10;
  const step = 10 ** Math.floor(Math.log10(n));
  return Math.ceil(n / step) * step;
}

/** Bars from the baseline with a rounded data end; the lower segment gets the base rounding. */
function barPath(x, y, w, h, roundTop) {
  if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  if (!roundTop) return `M${x},${y}h${w}v${h}h${-w}z`;
  return `M${x},${y + h}V${y + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${y + h}z`;
}

/** New addresses per day, stacked: finished profiles at the bottom, the rest on top. */
/** Width of an element in CSS px, so the SVG is drawn 1:1 and its text stays readable. */
function useWidth(fallback) {
  const ref = useRef(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export function DailyChart({ days, labels = {}, title = 'Uudet sähköpostit päivittäin', noun = 'sähköpostia' }) {
  const lp = labels.profile || 'Valmis profiili';
  const lr = labels.rest || 'Ei vielä profiilia';
  const [hover, setHover] = useState(null);
  const [ref, W] = useWidth(720);
  const H = W < 500 ? 180 : 220;
  const pad = { l: 28, r: 8, t: 10, b: 26 };
  const max = niceMax(Math.max(1, ...days.map((d) => d.profile + d.rest)));
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const slot = plotW / Math.max(1, days.length);
  const bw = Math.max(3, Math.min(28, slot * 0.62));
  const y = (v) => pad.t + plotH - (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const labelEvery = Math.max(1, Math.ceil(days.length / Math.max(3, Math.floor(plotW / 56))));
  const total = days.reduce((a, d) => a + d.profile + d.rest, 0);

  return (
    <figure className="c-figure">
      <div className="c-plot" ref={ref} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}, yhteensä ${total}`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className={t === 0 ? 'c-base' : 'c-grid'} />
              <text x={pad.l - 6} y={y(t) + 4} className="c-tick" textAnchor="end">{Number.isInteger(t) ? t : t.toFixed(1)}</text>
            </g>
          ))}
          {days.map((d, i) => {
            const cx = pad.l + slot * i + slot / 2;
            const x = cx - bw / 2;
            const hp = (d.profile / max) * plotH;
            const hr = (d.rest / max) * plotH;
            const gap = d.profile && d.rest ? 2 : 0;
            const yp = pad.t + plotH - hp;
            const yr = yp - gap - hr;
            return (
              <g key={d.day}>
                <path d={barPath(x, yp, bw, hp, !d.rest)} fill="var(--s-profile)" />
                <path d={barPath(x, yr, bw, hr, true)} fill="var(--s-rest)" />
                {i % labelEvery === 0 && (
                  <text x={cx} y={H - 8} className="c-tick" textAnchor="middle">{dayLabel(d.day)}</text>
                )}
                <rect
                  x={pad.l + slot * i} y={pad.t} width={slot} height={plotH} fill="transparent"
                  tabIndex={0} aria-label={`${dayLabel(d.day)}: ${d.profile + d.rest} ${noun}, ${lp} ${d.profile}, ${lr} ${d.rest}`}
                  onMouseEnter={() => setHover({ d, cx })} onFocus={() => setHover({ d, cx })} onBlur={() => setHover(null)}
                />
              </g>
            );
          })}
          {hover && <line x1={hover.cx} x2={hover.cx} y1={pad.t} y2={pad.t + plotH} className="c-cross" />}
        </svg>
        {hover && (
          <div className="c-tip" style={{ left: `${(hover.cx / W) * 100}%` }}>
            <strong>{dayLabel(hover.d.day)}</strong>
            <span><i style={{ background: 'var(--s-rest)' }} />{lr} {hover.d.rest}</span>
            <span><i style={{ background: 'var(--s-profile)' }} />{lp} {hover.d.profile}</span>
          </div>
        )}
      </div>
      <Legend labels={labels} />
    </figure>
  );
}

/** One horizontal stacked bar per source: finished profiles, then the rest; totals at the end. */
export function SourceChart({ sources }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...sources.map((s) => s.emails));
  return (
    <figure className="c-figure">
      <ul className="c-hbars">
        {sources.map((s) => {
          const rest = s.emails - s.profiles;
          return (
            <li
              key={s.source}
              tabIndex={0}
              onMouseEnter={() => setHover(s.source)} onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(s.source)} onBlur={() => setHover(null)}
              aria-label={`${sourceLabel(s.source)}: ${s.emails} sähköpostia, ${s.profiles} profiilia`}
            >
              <span className="c-hlabel">{sourceLabel(s.source)}</span>
              <span className="c-htrack">
                <span className="c-hbar" style={{ width: `${(s.emails / max) * 100}%` }}>
                  {s.profiles > 0 && <span className="c-hseg is-profile" style={{ flexGrow: s.profiles }} />}
                  {rest > 0 && <span className="c-hseg is-rest" style={{ flexGrow: rest }} />}
                </span>
                <span className="c-hval">{s.emails}{hover === s.source ? `, ${s.profiles} profiilia` : ''}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <Legend />
    </figure>
  );
}

/** Plain horizontal bars, one hue (the ink), for a few labelled counts: [{ key, label, n }]. */
export function CountBars({ rows, unit = '' }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className="c-hbars">
      {rows.map((r) => (
        <li key={r.key} aria-label={`${r.label}: ${r.n}${unit}`}>
          <span className="c-hlabel">{r.label}</span>
          <span className="c-htrack">
            <span className="c-hbar" style={{ width: `${(r.n / max) * 100}%` }}>
              <span className="c-hseg is-plain" style={{ flexGrow: 1 }} />
            </span>
            <span className="c-hval">{r.n}{unit}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
