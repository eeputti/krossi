// Icon — the Krossi line-icon set (24×24 grid, 2px round strokes).
//
//   <Icon name="calendar" />            size 20 by default, inherits currentColor
//   <Icon name="flame" size={16} />
//   <Icon name="check" strokeWidth={2.6} />
//
// ICON_NAMES lists every available name. Unknown names render nothing (and warn in dev).

const P = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  calendar: <><rect x="3" y="4.5" width="18" height="17" rx="2.5" /><path d="M16 2.5v4M8 2.5v4M3 10h18" /></>,
  'calendar-plus': <><rect x="3" y="4.5" width="18" height="17" rx="2.5" /><path d="M16 2.5v4M8 2.5v4M3 10h18M12 13v6M9 16h6" /></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  chat: <path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3.5 20.5l1.4-4.9A8.5 8.5 0 1 1 21 11.5z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  map: <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />,
  list: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  sliders: <path d="M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.6-3.6" /></>,
  'chevron-right': <path d="m9 6 6 6-6 6" />,
  'chevron-left': <path d="m15 6-6 6 6 6" />,
  'chevron-down': <path d="m6 9 6 6 6-6" />,
  'chevron-up': <path d="m6 15 6-6 6 6" />,
  close: <path d="M18 6 6 18M6 6l12 12" />,
  check: <path d="M20 6 9 17l-5-5" />,
  'check-circle': <><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.8 2.8L16.5 9" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.2 2" /></>,
  pin: <><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" /><circle cx="12" cy="10" r="3" /></>,
  trophy: <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5.5h2.5V7a3 3 0 0 1-3 3M7 5.5H4.5V7a3 3 0 0 0 3 3" />,
  flame: <path d="M12 22c4.2 0 7-2.8 7-6.8 0-3.4-2.1-5.6-3.7-7.4-.3 2.1-1.4 3.4-2.8 4 .3-3.7-1.3-6.9-4.6-9.3-.1 3.3-1.8 5.4-3.3 7.4C3.4 11.5 5 22 12 22z" />,
  share: <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13" />,
  link: <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2.5" /><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>,
  bell: <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" />,
  image: <><rect x="3" y="3" width="18" height="18" rx="2.5" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" /></>,
  send: <path d="M21.5 2.5 11 13M21.5 2.5 15 21l-4-8-8-4z" />,
  'thumbs-up': <path d="M7 10v11M15 5.9 14 10h5.8a2 2 0 0 1 1.9 2.6l-2.3 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8a2 2 0 0 0 1.8-1.1L12 2a3.1 3.1 0 0 1 3 3.9z" />,
  logout: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13M10 11v6M14 11v6" />,
  archive: <><rect x="3" y="4" width="18" height="5" rx="1.5" /><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4" /></>,
  undo: <path d="M3 9h11a5 5 0 0 1 0 10h-2M3 9l5-5M3 9l5 5" />,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2.5" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  star: <path d="m12 2.8 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3-4.6-4.5 6.4-.9z" />,
  sparkles: <path d="m12 3 1.7 5.1L19 10l-5.3 1.9L12 17l-1.7-5.1L5 10l5.3-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8zM5 2.5l.6 1.6 1.6.6-1.6.6L5 6.9l-.6-1.6-1.6-.6 1.6-.6z" />,
  bolt: <path d="M13 2 3 14h9l-1 8 10-12h-9z" />,
  edit: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />,
  instagram: <><rect x="3" y="3" width="18" height="18" rx="5.2" /><circle cx="12" cy="12" r="4.1" /><path d="M17.2 6.8h.01" /></>,
  camera: <><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6H7l2-3h6l2 3h1.5A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z" /><circle cx="12" cy="13" r="3.8" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 16v-4.5M12 8h.01" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9.4a2.5 2.5 0 0 1 4.9.7c0 1.7-2.5 2.2-2.5 3.7M12 17h.01" /></>,
  alert: <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01" />,
  more: <><circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" /></>,
  'arrow-right': <path d="M5 12h14M13 6l6 6-6 6" />,
  'arrow-left': <path d="M19 12H5M11 18l-6-6 6-6" />,
  'arrow-up-right': <path d="M7 17 17 7M8 7h9v9" />,
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  download: <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />,
  refresh: <path d="M21 12a9 9 0 0 1-15.4 6.4L3 16M3 12a9 9 0 0 1 15.4-6.4L21 8M21 3v5h-5M3 21v-5h5" />,
  repeat: <path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3" />,
  ball: <><circle cx="12" cy="12" r="9.5" /><path d="M5.3 5.4C7.9 7.7 9.2 10.3 9.2 12s-1.3 4.3-3.9 6.6M18.7 5.4c-2.6 2.3-3.9 4.9-3.9 6.6s1.3 4.3 3.9 6.6" /></>,
  racket: <><path d="M11.46 12.54A6.47 4.95-45 0 1 20.62 3.38a6.47 4.95-45 0 1-9.16 9.16zM10.33 8.69 7.18 15.27 2.2 20.25l1.55 1.55 4.98-4.98 6.58-3.15M7.18 15.27l1.55 1.55" /><path d="M11.31 10.34l7.1-7.1M13.66 12.69l7.1-7.1M11.99 6.74l5.27 5.27M14.81 3.91l5.28 5.28" strokeWidth="1.3" /></>,
  court: <><rect x="3" y="3.5" width="18" height="17" rx="1.5" /><path d="M6.5 3.5v17M17.5 3.5v17M6.5 8.5h11M6.5 15.5h11M12 8.5v7" /></>,
  medal: <><circle cx="12" cy="15" r="6" /><path d="M8.5 2h7L14 9.4M8.5 2 10 9.4M12 12.5v5" /></>,
  award: <><circle cx="12" cy="9" r="6" /><path d="m8.6 13.9-1.4 8.1 4.8-2.9 4.8 2.9-1.4-8.1" /></>,
  crown: <path d="m3 7 4.5 4L12 4l4.5 7L21 7l-2 12H5z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
  sunrise: <path d="M17 18a5 5 0 0 0-10 0M12 2v7M4.2 10.2l1.4 1.4M1 18h2M21 18h2M18.4 11.6l1.4-1.4M23 22H1M8 6l4-4 4 4" />,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" fill="currentColor" /></>,
  heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />,
  gift: <><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5" /></>,
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  flag: <path d="M4 22V3.5M4 4h13.5l-2.5 4.5 2.5 4.5H4" />,
  compass: <><circle cx="12" cy="12" r="9" /><path d="m16 8-2.2 5.8L8 16l2.2-5.8z" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  'eye-off': <path d="m3 3 18 18M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6A17.4 17.4 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m3.5 7 8.5 6 8.5-6" /></>,
  euro: <path d="M18 7a6.5 6.5 0 1 0 0 10M4 10h10M4 14h10" />,
  play: <path d="M7 4v16l13-8z" />,
  grid: <><rect x="3" y="3" width="7.5" height="7.5" rx="1.5" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" /></>,
  'log-in': <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />,
  // Tennis set (brändikirja 4.12.2026).
  net: <><path d="M3 7v14M21 7v14M3 8h18" /><path d="M3 8v7h18V8M7.5 8v7M12 8v7M16.5 8v7M3 11.5h18" strokeWidth="1.4" /></>,
  'ball-can': <><rect x="6" y="5.5" width="12" height="16" rx="2" /><path d="M5 2.5h14v3H5z" /><circle cx="12" cy="13.5" r="3.2" /></>,
  level: <path d="M5 20v-4M12 20v-9M19 20V5" />,
  singles: <><rect x="3" y="3.5" width="18" height="17" rx="1.5" /><path d="M3 12h18" /><circle cx="12" cy="7.6" r="1.7" fill="currentColor" stroke="none" /><circle cx="12" cy="16.4" r="1.7" fill="currentColor" stroke="none" /></>,
  doubles: <><rect x="3" y="3.5" width="18" height="17" rx="1.5" /><path d="M3 12h18" /><circle cx="8.2" cy="7.6" r="1.7" fill="currentColor" stroke="none" /><circle cx="15.8" cy="7.6" r="1.7" fill="currentColor" stroke="none" /><circle cx="8.2" cy="16.4" r="1.7" fill="currentColor" stroke="none" /><circle cx="15.8" cy="16.4" r="1.7" fill="currentColor" stroke="none" /></>,
  indoor: <><path d="M2.5 11.5a9.5 7 0 0 1 19 0V21h-19z" /><path d="M6.5 21v-6h11v6M12 15v6" /></>,
  outdoor: <><path d="M4 21 7 12h10l3 9zM5.5 16.5h13M12 12v9" /><circle cx="18" cy="5" r="2.2" /><path d="M18 1v.6M22 5h-.6M14.6 5H14M20.8 2.2l-.4.4" /></>,
  score: <><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M12 5v14M6.5 10.5 8 9.5v5.5M15 10a1.6 1.6 0 0 1 3 .6c0 1.4-3 2.4-3 4.4h3" /></>,
  rackets: <><ellipse cx="8.5" cy="8" rx="4" ry="5" transform="rotate(-40 8.5 8)" /><ellipse cx="15.5" cy="8" rx="4" ry="5" transform="rotate(40 15.5 8)" /><path d="M11.3 11.6 19.5 21M12.7 11.6 4.5 21" /></>,
  ticket: <><path d="M3 7a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a2 2 0 0 0 0 4v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a2 2 0 0 0 0-4z" /><path d="M15 6v2.5M15 10.8v2.4M15 15.5V18" /></>,
  switch: <><rect x="2" y="6.5" width="20" height="11" rx="5.5" /><circle cx="16.5" cy="12" r="3.3" fill="currentColor" stroke="none" /></>,
  queue: <><circle cx="5" cy="8" r="2.3" /><circle cx="12" cy="8" r="2.3" /><circle cx="19" cy="8" r="2.3" /><path d="M1.5 18a3.5 3.5 0 0 1 7 0M8.5 18a3.5 3.5 0 0 1 7 0M15.5 18a3.5 3.5 0 0 1 7 0" /></>,
  google: null,

  // Filled twins of the navigation icons, shown for the active tab (outline = inactive).
  'home-fill': <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" fill="currentColor" />,
  'calendar-fill': <><path d="M5.5 4h13A3 3 0 0 1 21.5 7v12a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM5 10.6v8.4c0 .3.2.5.5.5h13c.3 0 .5-.2.5-.5v-8.4z" fill="currentColor" fillRule="evenodd" stroke="none" /><path d="M16 2.5v3.5M8 2.5v3.5" /><path d="M7 13h2.4v2.4H7zM10.8 13h2.4v2.4h-2.4zM14.6 13H17v2.4h-2.4zM7 16.6h2.4V19H7zM10.8 16.6h2.4V19h-2.4z" fill="currentColor" stroke="none" /></>,
  // Lines are cut out of the court (evenodd), so they show the background on light and dark alike.
  'court-fill': <path d="M4.5 2.5h15A2.5 2.5 0 0 1 22 5v14a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 19V5a2.5 2.5 0 0 1 2.5-2.5zM5.7 4.8h1.6v2.9h9.4V4.8h1.6v14.4h-1.6v-2.9H7.3v2.9H5.7zM7.3 9.3h3.9v5.4H7.3zM12.8 9.3h3.9v5.4h-3.9z" fill="currentColor" fillRule="evenodd" stroke="none" />,
  'users-fill': <><circle cx="9" cy="7" r="4" fill="currentColor" /><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2z" fill="currentColor" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
  'chat-fill': <path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3.5 20.5l1.4-4.9A8.5 8.5 0 1 1 21 11.5z" fill="currentColor" />,
  'user-fill': <><circle cx="12" cy="8" r="4" fill="currentColor" /><path d="M4 21a8 8 0 0 1 16 0z" fill="currentColor" /></>,
};

export const ICON_NAMES = Object.keys(P).filter((k) => P[k]);

export function Icon({ name, size = 20, strokeWidth = 2, className, title, ...rest }) {
  const body = P[name];
  if (!body) {
    if (process.env.NODE_ENV !== 'production') console.warn(`Icon: unknown name "${name}"`);
    return null;
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className ? `icon ${className}` : 'icon'}
      aria-hidden={title ? undefined : 'true'}
      role={title ? 'img' : undefined}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {body}
    </svg>
  );
}

/** Brand marks for the OAuth buttons (multi-colour, not part of the line set). */
export function GoogleMark({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24.0 24.0 0 0 0 0 21.56l7.98-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
export function AppleMark({ size = 18 }) {
  return (
    <svg width={size * 0.84} height={size} viewBox="0 0 20 24" fill="currentColor" aria-hidden="true">
      <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.7-3-2-3.7-2-1.6-.2-3 .9-3.8.9s-2-.9-3.3-.9c-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.5 1.3-.1 1.8-.8 3.3-.8s2 .8 3.3.8c1.4 0 2.2-1.2 3.1-2.5.7-1 1-2 1-2-.1 0-2-.8-2-3.3zM13.9 3.5c.7-.9 1.2-2.1 1-3.3-1 0-2.3.7-3 1.5-.7.8-1.3 2-1.1 3.2 1.1.1 2.3-.6 3.1-1.4z" />
    </svg>
  );
}
