// TennisBall — the one Krossi tennis ball, used everywhere a ball is drawn (splash, loading,
// wordmark, recaps…). Same artwork as the app icon and the link-preview image
// (scripts/make-icons.mjs): flat lime felt, a hand-cut outline and two pale seams (ballArt.js).
//
//   <TennisBall size={40} />
//   <TennisBall size={56} motion="bounce" />   'bounce' | 'spin' | 'float' | null
import { useId } from 'react';
import { BALL_LIME, BALL_OUTLINE, BALL_SEAM, BALL_SEAMS } from './ballArt.js';

const cx = (...c) => c.filter(Boolean).join(' ');

export function TennisBall({ size = 32, motion = null, shadow = false, className, title }) {
  const id = useId().replace(/:/g, '');
  return (
    <span
      className={cx('tball', motion && `tball-${motion}`, shadow && 'tball-has-shadow', className)}
      style={{ '--tball-size': `${size}px` }}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : 'true'}
    >
      <svg className="tball-svg" width={size} height={size} viewBox="0 0 100 100">
        <defs><clipPath id={`c${id}`}><path d={BALL_OUTLINE} /></clipPath></defs>
        <path d={BALL_OUTLINE} fill={BALL_LIME} />
        <path d={BALL_SEAMS} fill={BALL_SEAM} clipPath={`url(#c${id})`} />
      </svg>
      {shadow && <span className="tball-shadow" />}
    </span>
  );
}
