// 星芽学堂 · 图标与插画库（全部为手绘风内联 SVG，无外部图片依赖）
const S = 'stroke="#24304A" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';

export const UI = {
  back: `<svg viewBox="0 0 24 24" fill="none" ${S} stroke-width="2.6"><path d="M15 5l-7 7 7 7"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" fill="none" ${S} stroke-width="2.2"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="#fff"/><path d="M16 8.5a5 5 0 010 7M18.7 6a8.5 8.5 0 010 12"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" fill="none" ${S} stroke-width="2.2"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="#fff"/><path d="M17 9l4 6M21 9l-4 6"/></svg>`,
  star: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9L12 2.6z"/></svg>`,
  starLine: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17.1 6.6 20l1.1-6.1L3.2 9.6l6.1-.8L12 3.2z"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.3-9.2C1.2 8 3.5 4.5 7 4.5c2 0 3.6 1 5 2.8 1.4-1.8 3-2.8 5-2.8 3.5 0 5.8 3.5 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg>`,
  heartLine: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20.2s-6.8-4.2-8.4-8.3C2.3 8.4 4.4 5.3 7.5 5.3c1.8 0 3.3.9 4.5 2.5 1.2-1.6 2.7-2.5 4.5-2.5 3.1 0 5.2 3.1 3.9 6.6-1.6 4.1-8.4 8.3-8.4 8.3z"/></svg>`,
  fire: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2c.5 3-2 4.4-2 7 0 1.3.9 2.2 2 2.2 1.3 0 2-1.1 2-2.4 2.2 1.6 3.5 3.8 3.5 6.2 0 3.9-3 6.5-6.5 6.5S5.5 19 5.5 15c0-4.7 5.1-6.3 7.5-13z"/><path d="M12 21c-1.8 0-3.2-1.3-3.2-3 0-1.8 1.4-2.6 2.2-4.2.8 1.3 4.2 2.4 4.2 4.4 0 1.6-1.4 2.8-3.2 2.8z" fill="#FFD166"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2" stroke-linecap="round"/></svg>`,
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M3.5 11L12 3.8 20.5 11"/><path d="M5.5 9.8V20h13V9.8M9.7 20v-5.4h4.6V20"/></svg>`,
  chart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12.5 16V8M17 16v-6"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.2v13.6c0 .8.9 1.3 1.6.9l10-6.8c.6-.4.6-1.4 0-1.8l-10-6.8c-.7-.4-1.6.1-1.6.9z"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12.5l5 5 10-11"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
  refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 10-2.3 6.3"/><path d="M20 4.5V11h-6.3"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 01-10 0V4z"/><path d="M7 6H4v1.5A3.5 3.5 0 007.5 11M17 6h3v1.5A3.5 3.5 0 0116.5 11M12 14v4M8.5 20.5h7M9.5 18h5v2.5h-5z"/></svg>`,
  sparkle: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z"/></svg>`,
  arrowRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6"/></svg>`,
  target: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>`,
  book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M3.5 5.5c3-1 6-.6 8.5 1 2.5-1.6 5.5-2 8.5-1v13c-3-1-6-.6-8.5 1-2.5-1.6-5.5-2-8.5-1v-13z"/><path d="M12 6.5v13"/></svg>`,
  info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/></svg>`,
};

// 首页品牌标志：发芽的小星星
export const LOGO = `<svg viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="20" fill="url(#lg)"/>
  <circle cx="32" cy="37" r="16" fill="#FFF7E6" stroke="#24304A" stroke-width="3"/>
  <path d="M32 22c0-8 7-12 13-11-1 7-5 12-13 11z" fill="#4FC36B" stroke="#24304A" stroke-width="3" stroke-linejoin="round"/>
  <path d="M32 22c-1-6-6-9-12-8 1 6 5 9 12 8z" fill="#7DDC7D" stroke="#24304A" stroke-width="3" stroke-linejoin="round"/>
  <circle cx="26" cy="37" r="2.4" fill="#24304A"/><circle cx="38" cy="37" r="2.4" fill="#24304A"/>
  <path d="M27 43c3 3 7 3 10 0" stroke="#24304A" stroke-width="3" stroke-linecap="round"/>
  <circle cx="21.5" cy="42.5" r="2.6" fill="#FF9AA2"/><circle cx="42.5" cy="42.5" r="2.6" fill="#FF9AA2"/>
  <path d="M47 12l1.3 3.7L52 17l-3.7 1.3L47 22l-1.3-3.7L42 17l3.7-1.3L47 12z" fill="#FFE27A"/>
  <defs><linearGradient id="lg" x1="0" y1="0" x2="64" y2="64"><stop stop-color="#FFB84D"/><stop offset="1" stop-color="#FF7A59"/></linearGradient></defs>
</svg>`;

// 品牌吉祥物“芽芽”
export const MASCOT = `<svg viewBox="0 0 180 180" fill="none">
  <ellipse cx="90" cy="164" rx="54" ry="9" fill="#0B1530" opacity=".25"/>
  <path d="M90 56C90 30 112 16 136 20c-3 22-18 38-46 36z" fill="#55C96B" stroke="#24304A" stroke-width="5" stroke-linejoin="round"/>
  <path d="M90 56C86 34 66 22 42 26c4 20 19 33 48 30z" fill="#8BE184" stroke="#24304A" stroke-width="5" stroke-linejoin="round"/>
  <path d="M90 58c0-12 7-21 19-25M90 58c-3-11-10-18-21-21" stroke="#2A8F4B" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="90" cy="108" rx="54" ry="50" fill="#FFF8E8" stroke="#24304A" stroke-width="5"/>
  <ellipse cx="66" cy="104" rx="7" ry="8.5" fill="#24304A"/><ellipse cx="114" cy="104" rx="7" ry="8.5" fill="#24304A"/>
  <circle cx="68.5" cy="101" r="2.4" fill="#fff"/><circle cx="116.5" cy="101" r="2.4" fill="#fff"/>
  <ellipse cx="52" cy="120" rx="9" ry="6" fill="#FFA6AE" opacity=".9"/><ellipse cx="128" cy="120" rx="9" ry="6" fill="#FFA6AE" opacity=".9"/>
  <path d="M78 122c6 8 18 8 24 0" stroke="#24304A" stroke-width="5" stroke-linecap="round"/>
  <path d="M54 140c-8 6-10 14-8 20M126 140c8 6 10 14 8 20" stroke="#24304A" stroke-width="5" stroke-linecap="round"/>
  <circle cx="44" cy="162" r="6" fill="#FFD166" stroke="#24304A" stroke-width="4"/><circle cx="136" cy="162" r="6" fill="#FFD166" stroke="#24304A" stroke-width="4"/>
  <path d="M28 76l3.2 8.8L40 88l-8.8 3.2L28 100l-3.2-8.8L16 88l8.8-3.2L28 76z" fill="#FFE27A" stroke="#24304A" stroke-width="3" stroke-linejoin="round"/>
  <path d="M154 54l2.4 6.6L163 63l-6.6 2.4L154 72l-2.4-6.6L145 63l6.6-2.4L154 54z" fill="#8FE3FF" stroke="#24304A" stroke-width="3" stroke-linejoin="round"/>
</svg>`;

const artSvg = (inner) => `<svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

export const GAME_ART = {
  frog: artSvg(`
    <ellipse cx="60" cy="98" rx="46" ry="12" fill="#0B7A75" opacity=".25"/>
    <ellipse cx="60" cy="90" rx="46" ry="20" fill="#5BD6C8" stroke="#24304A" stroke-width="3"/>
    <path d="M22 91c10 5 18 5 27 1M70 96c10 3 20 2 28-3" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>
    <ellipse cx="36" cy="84" rx="24" ry="8" fill="#69C96B" stroke="#24304A" stroke-width="3"/>
    <path d="M36 84l-8-5M36 84l9-6" stroke="#24304A" stroke-width="3" stroke-linecap="round"/>
    <circle cx="63" cy="58" r="30" fill="#6FD36F" stroke="#24304A" stroke-width="3"/>
    <circle cx="48" cy="41" r="12" fill="#6FD36F" stroke="#24304A" stroke-width="3"/><circle cx="80" cy="41" r="12" fill="#6FD36F" stroke="#24304A" stroke-width="3"/>
    <circle cx="48" cy="42" r="7" fill="#fff"/><circle cx="80" cy="42" r="7" fill="#fff"/>
    <circle cx="50" cy="43" r="3.2" fill="#24304A"/><circle cx="78" cy="43" r="3.2" fill="#24304A"/>
    <path d="M49 64c8 9 20 9 28 0" stroke="#24304A" stroke-width="3.5" stroke-linecap="round"/>
    <ellipse cx="40" cy="62" rx="6" ry="3.6" fill="#FF9AA2"/><ellipse cx="86" cy="62" rx="6" ry="3.6" fill="#FF9AA2"/>
    <path d="M18 46c4-4 9-4 13 0M91 22c4-4 9-4 13 0" stroke="#FFE27A" stroke-width="3.5" stroke-linecap="round"/>
  `),
  mole: artSvg(`
    <path d="M8 102c12-22 32-30 52-30s40 8 52 30H8z" fill="#8FD46A" stroke="#24304A" stroke-width="3"/>
    <ellipse cx="60" cy="84" rx="34" ry="11" fill="#5B3A29" stroke="#24304A" stroke-width="3"/>
    <path d="M38 82c0-26 8-42 22-42s22 16 22 42" fill="#B87B52" stroke="#24304A" stroke-width="3"/>
    <ellipse cx="60" cy="66" rx="19" ry="17" fill="#D9A273" stroke="#24304A" stroke-width="3"/>
    <circle cx="52" cy="62" r="3" fill="#24304A"/><circle cx="68" cy="62" r="3" fill="#24304A"/>
    <ellipse cx="60" cy="69" rx="5.5" ry="4" fill="#FF8E9B" stroke="#24304A" stroke-width="2.5"/>
    <path d="M60 73v5M52 78c5 4 11 4 16 0" stroke="#24304A" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M28 40h64a8 8 0 018 8v14H20V48a8 8 0 018-8z" fill="#FFF7E6" stroke="#24304A" stroke-width="3"/>
    <path d="M60 45v17M52 51c4 3 12 3 16 0" stroke="#FF6B5E" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M18 100c4-8 10-12 18-14M102 100c-4-8-10-12-18-14" stroke="#3C9C4B" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M17 22l3 8 8 3-8 3-3 8-3-8-8-3 8-3 3-8z" fill="#FFE27A" stroke="#24304A" stroke-width="2.6" stroke-linejoin="round"/>
  `),
  pacman: artSvg(`
    <rect x="8" y="8" width="104" height="104" rx="28" fill="#14224A" stroke="#24304A" stroke-width="3"/>
    <path d="M22 34h24M70 34h28M22 58h34M70 58h28M22 82h16M58 82h40" stroke="#4D7DFF" stroke-width="7" stroke-linecap="round" opacity=".55"/>
    <path d="M60 60L86 38A34 34 0 1086 82L60 60z" fill="#FFD43B" stroke="#24304A" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="48" cy="43" r="4" fill="#24304A"/>
    <circle cx="94" cy="58" r="5" fill="#FFF7E6"/><circle cx="80" cy="84" r="4" fill="#FFF7E6"/><circle cx="28" cy="72" r="4" fill="#FFF7E6"/>
    <path d="M82 72c0-8 6-15 14-15 4 0 7 2 9 5 3-1 7 0 9 3 3 4 2 10-2 14-3 4-8 6-14 6h-8l-4 8-4-8-4-5 4-8z" fill="#5CC8FF" stroke="#24304A" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="92" cy="70" r="3" fill="#24304A"/><circle cx="102" cy="70" r="3" fill="#24304A"/>
    <path d="M92 78c3 3 7 3 10 0" stroke="#24304A" stroke-width="2.6" stroke-linecap="round"/>
  `),
  bee: artSvg(`
    <circle cx="26" cy="28" r="14" fill="#FFE27A" stroke="#24304A" stroke-width="3"/>
    <path d="M18 28h16M26 20v16" stroke="#FFB84D" stroke-width="3" stroke-linecap="round"/>
    <path d="M38 56C22 38 6 54 24 68c8 6 16 2 22-4M76 46c4-24 28-22 22-2-3 10-12 12-20 12" fill="#DFF6FF" stroke="#24304A" stroke-width="3" stroke-linejoin="round"/>
    <ellipse cx="58" cy="64" rx="30" ry="23" fill="#FFD43B" stroke="#24304A" stroke-width="3"/>
    <path d="M46 43c-3 13-3 29 0 42M64 42c-2 14-2 30 0 44" stroke="#24304A" stroke-width="8" opacity=".85"/>
    <path d="M48 44c-2 12-2 28 0 40M66 43c-2 14-2 28 0 42" stroke="#FFD43B" stroke-width="4"/>
    <circle cx="82" cy="56" r="3.5" fill="#24304A"/><circle cx="88" cy="66" r="3.5" fill="#24304A"/>
    <path d="M80 74c5 3 10 2 13-2" stroke="#24304A" stroke-width="3" stroke-linecap="round"/>
    <path d="M80 44l8-12M88 48l12-8" stroke="#24304A" stroke-width="3" stroke-linecap="round"/>
    <circle cx="90" cy="30" r="4" fill="#24304A"/><circle cx="102" cy="38" r="4" fill="#24304A"/>
    <path d="M32 92c-2 8-8 12-14 14M58 92c0 8-4 14-10 18M84 88c4 8 2 14-2 20" stroke="#3C9C4B" stroke-width="3.5" stroke-linecap="round"/>
  `),
  brick: artSvg(`
    <rect x="10" y="14" width="100" height="72" rx="16" fill="#1C2A52" stroke="#24304A" stroke-width="3"/>
    <rect x="18" y="22" width="30" height="15" rx="4" fill="#FF6B5E" stroke="#24304A" stroke-width="2.5"/>
    <rect x="52" y="22" width="22" height="15" rx="4" fill="#FFD43B" stroke="#24304A" stroke-width="2.5"/>
    <rect x="78" y="22" width="24" height="15" rx="4" fill="#5CC8FF" stroke="#24304A" stroke-width="2.5"/>
    <rect x="18" y="41" width="20" height="15" rx="4" fill="#8BE184" stroke="#24304A" stroke-width="2.5"/>
    <rect x="42" y="41" width="30" height="15" rx="4" fill="#C7A6FF" stroke="#24304A" stroke-width="2.5"/>
    <rect x="76" y="41" width="26" height="15" rx="4" fill="#FF9F43" stroke="#24304A" stroke-width="2.5"/>
    <path d="M38 68l10-9M42 60h8v8" stroke="#24304A" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="72" cy="76" r="7" fill="#FFF7E6" stroke="#24304A" stroke-width="3"/>
    <circle cx="84" cy="82" r="2.5" fill="#FFE27A"/>
    <rect x="34" y="94" width="52" height="11" rx="5.5" fill="#FFD43B" stroke="#24304A" stroke-width="3"/>
    <path d="M48 88l8-3M66 88l-8-3" stroke="#24304A" stroke-width="3" stroke-linecap="round"/>
  `),
  bubble: artSvg(`
    <circle cx="34" cy="44" r="20" fill="#FF8E9B" stroke="#24304A" stroke-width="3"/><circle cx="27" cy="37" r="5" fill="#fff" opacity=".65"/>
    <circle cx="62" cy="30" r="17" fill="#FFD43B" stroke="#24304A" stroke-width="3"/><circle cx="56" cy="24" r="4" fill="#fff" opacity=".65"/>
    <circle cx="86" cy="52" r="21" fill="#5CC8FF" stroke="#24304A" stroke-width="3"/><circle cx="79" cy="44" r="5.5" fill="#fff" opacity=".65"/>
    <circle cx="42" cy="76" r="19" fill="#8BE184" stroke="#24304A" stroke-width="3"/><circle cx="36" cy="69" r="5" fill="#fff" opacity=".65"/>
    <circle cx="72" cy="84" r="16" fill="#C7A6FF" stroke="#24304A" stroke-width="3"/><circle cx="67" cy="78" r="4" fill="#fff" opacity=".65"/>
    <text x="34" y="50" text-anchor="middle" font-size="18" font-weight="900" fill="#24304A">A</text>
    <text x="86" y="59" text-anchor="middle" font-size="18" font-weight="900" fill="#24304A">+</text>
    <text x="42" y="83" text-anchor="middle" font-size="17" font-weight="900" fill="#24304A">3</text>
    <path d="M92 14l3 8 8 3-8 3-3 8-3-8-8-3 8-3 3-8z" fill="#FFE27A" stroke="#24304A" stroke-width="2.6" stroke-linejoin="round"/>
  `),
  tetris: artSvg(`
    <rect x="14" y="12" width="92" height="96" rx="18" fill="#1C2A52" stroke="#24304A" stroke-width="3"/>
    <rect x="24" y="22" width="22" height="22" rx="5" fill="#FF6B5E" stroke="#24304A" stroke-width="2.6"/><text x="35" y="38" text-anchor="middle" font-size="15" font-weight="900" fill="#fff">C</text>
    <rect x="48" y="22" width="22" height="22" rx="5" fill="#FFD43B" stroke="#24304A" stroke-width="2.6"/><text x="59" y="38" text-anchor="middle" font-size="15" font-weight="900" fill="#24304A">A</text>
    <rect x="72" y="22" width="22" height="22" rx="5" fill="#5CC8FF" stroke="#24304A" stroke-width="2.6"/><text x="83" y="38" text-anchor="middle" font-size="15" font-weight="900" fill="#24304A">T</text>
    <rect x="48" y="46" width="22" height="22" rx="5" fill="#8BE184" stroke="#24304A" stroke-width="2.6"/>
    <rect x="72" y="46" width="22" height="22" rx="5" fill="#C7A6FF" stroke="#24304A" stroke-width="2.6"/>
    <rect x="24" y="70" width="22" height="22" rx="5" fill="#FF9F43" stroke="#24304A" stroke-width="2.6"/>
    <rect x="48" y="70" width="22" height="22" rx="5" fill="#FF6B5E" stroke="#24304A" stroke-width="2.6"/>
    <rect x="72" y="70" width="22" height="22" rx="5" fill="#FFD43B" stroke="#24304A" stroke-width="2.6"/>
    <path d="M24 88c0 8 4 12 10 12M94 84c0 8-4 12-10 12" stroke="#FFF7E6" stroke-width="3" stroke-linecap="round" opacity=".7"/>
    <path d="M96 4l2.6 7 7 2.6-7 2.6-2.6 7-2.6-7-7-2.6 7-2.6L96 4z" fill="#FFE27A" stroke="#24304A" stroke-width="2.4" stroke-linejoin="round"/>
  `),
  snake: artSvg(`
    <rect x="10" y="10" width="100" height="100" rx="26" fill="#E9F9DF" stroke="#24304A" stroke-width="3"/>
    <path d="M30 84c-12 0-16-8-16-15 0-12 10-16 22-16h34c10 0 14-5 14-11s-6-10-13-10H44c-8 0-13-4-13-9" stroke="#24304A" stroke-width="17" stroke-linecap="round" fill="none"/>
    <path d="M30 84c-12 0-16-8-16-15 0-12 10-16 22-16h34c10 0 14-5 14-11s-6-10-13-10H44c-8 0-13-4-13-9" stroke="#6FD36F" stroke-width="11" stroke-linecap="round" fill="none"/>
    <circle cx="31" cy="47" r="10" fill="#6FD36F" stroke="#24304A" stroke-width="3"/>
    <circle cx="27" cy="44" r="3" fill="#24304A"/><circle cx="36" cy="44" r="3" fill="#24304A"/>
    <path d="M27 51c3 3 6 3 9 0" stroke="#24304A" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M32 55l-2 8 5-4" fill="#FF6B5E" stroke="#24304A" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="86" cy="78" r="13" fill="#FF6B5E" stroke="#24304A" stroke-width="3"/>
    <path d="M86 66c0-5 4-8 8-8" stroke="#3C9C4B" stroke-width="3" stroke-linecap="round"/>
    <path d="M82 70c4 2 8 2 12-1" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>
  `),
  link: artSvg(`
    <rect x="10" y="20" width="42" height="34" rx="11" fill="#FFD43B" stroke="#24304A" stroke-width="3"/>
    <path d="M19 32h24M19 41h15" stroke="#24304A" stroke-width="3.2" stroke-linecap="round"/>
    <rect x="68" y="66" width="42" height="34" rx="11" fill="#8BE184" stroke="#24304A" stroke-width="3"/>
    <path d="M77 78h24M77 87h15" stroke="#24304A" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M50 48c14 0 10 24 22 30" stroke="#24304A" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 8"/>
    <circle cx="50" cy="48" r="5" fill="#FF6B5E" stroke="#24304A" stroke-width="2.5"/><circle cx="72" cy="78" r="5" fill="#FF6B5E" stroke="#24304A" stroke-width="2.5"/>
    <rect x="68" y="18" width="38" height="34" rx="11" fill="#5CC8FF" stroke="#24304A" stroke-width="3"/>
    <path d="M77 30h20M77 39h12" stroke="#24304A" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M18 74h28M24 84h16" stroke="#24304A" stroke-width="3.2" stroke-linecap="round" opacity=".5"/>
  `),
  zuma: artSvg(`
    <path d="M10 74c0-22 22-28 42-28h28c18 0 28-8 28-20" stroke="#C79A62" stroke-width="15" stroke-linecap="round" fill="none"/>
    <path d="M10 74c0-22 22-28 42-28h28c18 0 28-8 28-20" stroke="#F1D3A4" stroke-width="10" stroke-linecap="round" fill="none" stroke-dasharray="1 16"/>
    <circle cx="30" cy="66" r="12" fill="#FF8E9B" stroke="#24304A" stroke-width="3"/><circle cx="26" cy="62" r="3.5" fill="#fff" opacity=".65"/>
    <circle cx="55" cy="52" r="12" fill="#FFD43B" stroke="#24304A" stroke-width="3"/><circle cx="51" cy="48" r="3.5" fill="#fff" opacity=".65"/>
    <circle cx="80" cy="46" r="12" fill="#5CC8FF" stroke="#24304A" stroke-width="3"/><circle cx="76" cy="42" r="3.5" fill="#fff" opacity=".65"/>
    <circle cx="104" cy="32" r="11" fill="#8BE184" stroke="#24304A" stroke-width="3"/>
    <path d="M52 98c0-12 8-18 18-18s18 6 18 18v8H52v-8z" fill="#6FD36F" stroke="#24304A" stroke-width="3"/>
    <circle cx="61" cy="88" r="6" fill="#fff" stroke="#24304A" stroke-width="2.5"/><circle cx="79" cy="88" r="6" fill="#fff" stroke="#24304A" stroke-width="2.5"/>
    <circle cx="62" cy="89" r="2.5" fill="#24304A"/><circle cx="78" cy="89" r="2.5" fill="#24304A"/>
    <circle cx="70" cy="80" r="10" fill="#FF6B5E" stroke="#24304A" stroke-width="3"/>
    <path d="M63 80c4 3 10 3 14 0" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>
  `),
  down: artSvg(`
    <rect x="8" y="8" width="104" height="104" rx="26" fill="#16244B" stroke="#24304A" stroke-width="3"/>
    <path d="M24 28h30M24 50h22M66 68h30M72 90h24" stroke="#4D7DFF" stroke-width="7" stroke-linecap="round" opacity=".45"/>
    <rect x="18" y="78" width="26" height="9" rx="4.5" fill="#8BE184" stroke="#24304A" stroke-width="2.8"/>
    <rect x="76" y="78" width="26" height="9" rx="4.5" fill="#FF8E9B" stroke="#24304A" stroke-width="2.8"/>
    <circle cx="60" cy="44" r="17" fill="#FFF7E6" stroke="#24304A" stroke-width="3"/>
    <path d="M43 42c0-12 7-20 17-20s17 8 17 20c-6-4-11-6-17-6s-11 2-17 6z" fill="#FFD43B" stroke="#24304A" stroke-width="3"/>
    <circle cx="54" cy="46" r="2.8" fill="#24304A"/><circle cx="66" cy="46" r="2.8" fill="#24304A"/>
    <path d="M55 53c3 3 7 3 10 0" stroke="#24304A" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M60 72v22M60 94l-8-8M60 94l8-8" stroke="#FFE27A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M38 34l-6 6M82 34l6 6" stroke="#FF8E9B" stroke-width="3.5" stroke-linecap="round"/>
  `),
  mine: artSvg(`
    <rect x="12" y="12" width="96" height="96" rx="22" fill="#E7EEFF" stroke="#24304A" stroke-width="3"/>
    <rect x="22" y="22" width="22" height="22" rx="6" fill="#fff" stroke="#24304A" stroke-width="2.6"/>
    <rect x="49" y="22" width="22" height="22" rx="6" fill="#FFD43B" stroke="#24304A" stroke-width="2.6"/>
    <rect x="76" y="22" width="22" height="22" rx="6" fill="#fff" stroke="#24304A" stroke-width="2.6"/>
    <rect x="22" y="49" width="22" height="22" rx="6" fill="#fff" stroke="#24304A" stroke-width="2.6"/>
    <rect x="49" y="49" width="22" height="22" rx="6" fill="#fff" stroke="#24304A" stroke-width="2.6"/>
    <rect x="76" y="49" width="22" height="22" rx="6" fill="#FF8E9B" stroke="#24304A" stroke-width="2.6"/>
    <rect x="22" y="76" width="22" height="22" rx="6" fill="#FFD43B" stroke="#24304A" stroke-width="2.6"/>
    <rect x="49" y="76" width="22" height="22" rx="6" fill="#fff" stroke="#24304A" stroke-width="2.6"/>
    <rect x="76" y="76" width="22" height="22" rx="6" fill="#8BE184" stroke="#24304A" stroke-width="2.6"/>
    <text x="60" y="40" text-anchor="middle" font-size="17" font-weight="900" fill="#24304A">?</text>
    <text x="60" y="67" text-anchor="middle" font-size="17" font-weight="900" fill="#24304A">3</text>
    <path d="M87 62v18M80 66h14M87 62l9 6" stroke="#24304A" stroke-width="3" stroke-linecap="round"/>
    <path d="M82 85l3 3 6-7" stroke="#24304A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  `),
};

export function ui(name, cls = '') {
  return `<span class="ui-icon ${cls}">${UI[name] || ''}</span>`;
}

export function art(name) {
  return GAME_ART[name] || '';
}
