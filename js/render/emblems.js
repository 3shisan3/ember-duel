/**
 * 元素徽记 / 类型图标：自绘 SVG（渐变在高光与体积上，不是占位方块）
 * 渐变定义在 index.html 的 <svg id="svg-defs"> 中，供全站复用。
 */

const EMBLEMS = {
  fire: `
    <circle cx="32" cy="34" r="29" fill="url(#halo-fire)"/>
    <path d="M32 5c4.2 8.2 2.1 12.4 7.1 17.5 5.2 5.3 10 9.2 10 17.2 0 10.1-7.7 18-17.1 18S15 50 15 39.8c0-8.2 5-12.4 9.2-17.5 3-3.5 6-8.1 7.8-17.3Z"
      fill="url(#g-fire)" stroke="rgba(255,224,190,.6)" stroke-width="1.1"/>
    <path d="M32 23c2.6 4.2 1.1 7.2 4.6 10.9 3.1 3.1 5.7 5.7 5.7 10.2 0 5.7-4.6 9.8-10.2 9.8s-9.8-4.1-9.8-9.3c0-5.1 3.1-8.2 6.1-11.3 2.6-2.7 3.7-5.2 3.6-10.3Z"
      fill="#ffc46b" opacity=".78"/>
    <path d="M32 39c1.3 2.1.5 3.6 2.3 5.4 1.5 1.5 2.9 2.9 2.9 5.1 0 2.9-2.4 5-5.2 5s-5.1-2.1-5.1-4.8c0-2.6 1.6-4.1 3.1-5.7 1.3-1.3 1.9-2.6 2-5Z"
      fill="#fff0b8" opacity=".92"/>
  `,
  water: `
    <circle cx="32" cy="34" r="29" fill="url(#halo-water)"/>
    <path d="M32 5.5c8.6 12.2 16.2 20.9 16.2 31A16.2 16.2 0 0 1 32 52.8 16.2 16.2 0 0 1 15.8 36.5c0-10.1 7.6-18.8 16.2-31Z"
      fill="url(#g-water)" stroke="rgba(214,241,255,.65)" stroke-width="1.1"/>
    <path d="M25 18.5c-4.6 7.3-7.4 11.8-7.4 17.8" stroke="rgba(255,255,255,.55)" stroke-width="2.3" stroke-linecap="round" fill="none"/>
    <ellipse cx="38.5" cy="42.5" rx="3.1" ry="4.4" fill="#e8f8ff" opacity=".55" transform="rotate(-24 38.5 42.5)"/>
    <path d="M20 46.5c2.2 2.4 5.1 3.7 8.2 4.1" stroke="rgba(120,205,255,.55)" stroke-width="1.6" stroke-linecap="round" fill="none"/>
  `,
  thunder: `
    <circle cx="32" cy="32" r="29" fill="url(#halo-thunder)"/>
    <path d="M37.5 4 14.5 35.8h12.2L22.5 60 49.5 27.2H35.2L37.5 4Z"
      fill="url(#g-thunder)" stroke="rgba(255,246,190,.7)" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M36.6 11.5 21.6 34.4h9.3l-3.4 15.6 14.9-22.7h-9.7l3.9-15.8Z"
      fill="#fff7c8" opacity=".42"/>
  `,
  earth: `
    <circle cx="32" cy="34" r="29" fill="url(#halo-earth)"/>
    <path d="M32 5 54.5 18.5v23L32 59 9.5 41.5v-23L32 5Z"
      fill="url(#g-earth)" stroke="rgba(214,255,205,.6)" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M32 5v54M9.5 18.5 32 32l22.5-13.5M9.5 41.5 32 32l22.5 9.5"
      stroke="rgba(18,60,26,.45)" stroke-width="1.3" fill="none"/>
    <path d="M32 12 47.5 21v17L32 47 16.5 38V21L32 12Z" fill="rgba(210,255,190,.16)"/>
    <path d="M32 20 41 25.5v10L32 41l-9-5.5v-10L32 20Z" fill="url(#g-earth-light)" opacity=".75"/>
  `,
  neutral: `
    <circle cx="32" cy="34" r="29" fill="url(#halo-neutral)"/>
    <path d="M32 4.5 40.8 24.2 61 32l-20.2 7.8L32 59.5l-8.8-19.7L3 32l20.2-7.8L32 4.5Z"
      fill="url(#g-neutral)" stroke="rgba(245,247,255,.65)" stroke-width="1.1" stroke-linejoin="round"/>
    <circle cx="32" cy="32" r="8" fill="#20222c" opacity=".55"/>
    <path d="M32 20 36.5 29.5 46 32l-9.5 2.5L32 44l-4.5-9.5L18 32l9.5-2.5L32 20Z" fill="#f4f5fc" opacity=".85"/>
  `,
};

const ICONS = {
  sword: `
    <path d="M4.2 19.3 6.4 14 17.7 2.7l3.6 3.6L9.9 17.6l-5.7 1.7Z" fill="currentColor"/>
    <path d="m7.8 16.2 2.4 2.3M4 21l1.5-2.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  `,
  shield: `
    <path d="M12 1.8 20.5 5v6.6c0 5.3-3.5 8.7-8.5 10.6-5-1.9-8.5-5.3-8.5-10.6V5L12 1.8Z"
      fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
    <path d="M12 6v11" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".65"/>
  `,
  spark: `
    <path d="M12 1.5 14.8 9.2 22.5 12l-7.7 2.8L12 22.5l-2.8-7.7L1.5 12l7.7-2.8L12 1.5Z"
      fill="currentColor"/>
    <circle cx="12" cy="12" r="2.1" fill="#131521" opacity=".45"/>
  `,
  cycle: `
    <path d="M5 12a7 7 0 0 1 12-4.9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <path d="m15 2.4 2.5 5-5.4 1.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M19 12a7 7 0 0 1-12 4.9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <path d="m9 21.6-2.5-5 5.4-1.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  copy: `
    <rect x="7" y="7" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/>
    <path d="M5 15V5a2 2 0 0 1 2-2h9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  `,
};

export function elementEmblem(element) {
  return `<svg class="emblem emblem-${element}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${
    EMBLEMS[element] || EMBLEMS.neutral
  }</svg>`;
}

export function typeIcon(type) {
  const path = ICONS[type] || ICONS.spark;
  return `<svg class="type-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${path}</svg>`;
}

export function uiIcon(name) {
  const path = ICONS[name] || ICONS.spark;
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${path}</svg>`;
}
