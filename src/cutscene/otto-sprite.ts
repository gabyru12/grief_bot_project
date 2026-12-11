import { customAsset } from '../content/load';
import { el } from '../dom';
import type { OttoPose } from '../content/types';
import type { Game } from '../game';

/**
 * OTTO's pictures. Until the real sprites exist these are simple placeholder drawings made in code.
 * To use a real picture, put it in customization/ and list it under "otto_sprites" in theme.yaml;
 * a pose without a picture keeps its placeholder, so sprites can be added one at a time.
 */
export function ottoArt(game: Game, pose: OttoPose): HTMLElement {
  const file = game.content.theme.otto_sprites?.[pose];
  const wrap = el('div', `otto-art otto-art-${pose}`);
  if (file) {
    const image = el('img', 'otto-art-img');
    image.src = customAsset(file);
    image.alt = '';
    image.draggable = false;
    wrap.append(image);
  } else {
    wrap.innerHTML = placeholderSvg(pose); // fixed drawings written below: no player text goes in here
  }
  return wrap;
}

const INK = '#1c1830';
const COAT = '#6b5cff';
const COAT_DARK = '#4b3fd0';
const HAT = '#2a2442';
const HAT_TOP = '#3b3358';
const BAND = '#ff8fb1';
const SKIN = '#f3d6bd';
const HAIR = '#3b3552';
const SHIRT = '#fffaf0';
const BOOT = '#231f35';

const line = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

function placeholderSvg(pose: OttoPose): string {
  if (pose === 'portrait') return portrait();
  return fullBody(pose);
}

/** Top hat on a 200-wide body (crown 32 to 84, brim at 84). */
const bodyHat = `
  <ellipse cx="100" cy="84" rx="56" ry="11" fill="${HAT}" ${line}/>
  <path d="M68 84 L72 32 Q100 24 128 32 L132 84 Z" fill="${HAT}" ${line}/>
  <path d="M69.5 68 L130.5 68 L131.4 82 L68.6 82 Z" fill="${BAND}" ${line}/>
  <ellipse cx="100" cy="32" rx="28" ry="6" fill="${HAT_TOP}" ${line}/>`;

function fullBody(pose: OttoPose): string {
  const legs = `
    <rect x="78" y="290" width="18" height="92" fill="${COAT_DARK}" ${line}/>
    <rect x="104" y="290" width="18" height="92" fill="${COAT_DARK}" ${line}/>
    <rect x="68" y="376" width="32" height="20" rx="7" fill="${BOOT}" ${line}/>
    <rect x="100" y="376" width="32" height="20" rx="7" fill="${BOOT}" ${line}/>`;

  const arm = (x1: number, y1: number, x2: number, y2: number) => `
    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="22" stroke-linecap="round"/>
    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${COAT}" stroke-width="16" stroke-linecap="round"/>
    <circle cx="${x2}" cy="${y2}" r="9" fill="${SKIN}" ${line}/>`;

  if (pose === 'back') {
    return `<svg viewBox="0 0 200 420" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      ${legs}
      <path d="M62 160 Q100 150 138 160 L152 300 L118 330 L100 296 L82 330 L48 300 Z" fill="${COAT}" ${line}/>
      <path d="M100 162 L100 296" fill="none" ${line}/>
      ${arm(62, 168, 76, 252)}${arm(138, 168, 124, 252)}
      <circle cx="100" cy="262" r="9" fill="${SKIN}" ${line}/>
      <path d="M64 112 Q56 168 74 184 L94 140 Z M136 112 Q144 168 126 184 L106 140 Z" fill="${HAIR}" ${line}/>
      <circle cx="100" cy="110" r="34" fill="${HAIR}" ${line}/>
      ${bodyHat}
    </svg>`;
  }

  const celebrate = pose === 'celebrate';
  const arms = celebrate ? arm(62, 168, 14, 98) + arm(138, 168, 186, 98) : arm(62, 168, 46, 262) + arm(138, 168, 154, 262);
  return `<svg viewBox="0 0 200 420" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    ${legs}
    <path d="M62 160 Q100 150 138 160 L152 300 L118 330 L100 296 L82 330 L48 300 Z" fill="${COAT}" ${line}/>
    <path d="M88 158 L100 252 L112 158 Z" fill="${SHIRT}" ${line}/>
    <circle cx="100" cy="196" r="2.5" fill="${INK}"/><circle cx="100" cy="216" r="2.5" fill="${INK}"/>
    <path d="M100 170 L82 158 L82 182 Z M100 170 L118 158 L118 182 Z" fill="${BAND}" ${line}/>
    <circle cx="100" cy="170" r="4.5" fill="${BAND}" ${line}/>
    ${arms}
    <path d="M64 112 Q56 168 74 184 L94 140 Z M136 112 Q144 168 126 184 L106 140 Z" fill="${HAIR}" ${line}/>
    <circle cx="100" cy="108" r="34" fill="${SKIN}" ${line}/>
    <path d="M67 104 Q100 70 133 104 Q118 90 100 94 Q82 90 67 104 Z" fill="${HAIR}" ${line}/>
    <ellipse class="eye" cx="88" cy="112" rx="3" ry="4.5" fill="${INK}"/>
    <ellipse class="eye" cx="112" cy="112" rx="3" ry="4.5" fill="${INK}"/>
    <ellipse class="mouth" cx="100" cy="128" rx="${celebrate ? 8 : 6}" ry="${celebrate ? 5 : 3.5}" fill="#7a2c3b" ${line.replace('stroke-width="3"', 'stroke-width="2"')}/>
    ${bodyHat}
  </svg>`;
}

function portrait(): string {
  return `<svg viewBox="0 0 360 460" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M20 462 Q30 352 112 332 L248 332 Q330 352 340 462 Z" fill="${COAT}" ${line}/>
    <path d="M148 332 L180 450 L212 332 Z" fill="${SHIRT}" ${line}/>
    <path d="M180 352 L146 330 L146 376 Z M180 352 L214 330 L214 376 Z" fill="${BAND}" ${line}/>
    <circle cx="180" cy="352" r="9" fill="${BAND}" ${line}/>
    <rect x="152" y="296" width="56" height="44" fill="${SKIN}" ${line}/>
    <path d="M92 230 Q76 330 112 350 L150 270 Z M268 230 Q284 330 248 350 L210 270 Z" fill="${HAIR}" ${line}/>
    <ellipse cx="180" cy="232" rx="88" ry="92" fill="${SKIN}" ${line}/>
    <path d="M94 214 Q180 130 266 214 Q226 176 180 184 Q134 176 94 214 Z" fill="${HAIR}" ${line}/>
    <ellipse class="eye" cx="146" cy="244" rx="8" ry="12" fill="${INK}"/>
    <ellipse class="eye" cx="214" cy="244" rx="8" ry="12" fill="${INK}"/>
    <circle cx="149" cy="239" r="3" fill="#fff"/><circle cx="217" cy="239" r="3" fill="#fff"/>
    <ellipse cx="124" cy="274" rx="14" ry="8" fill="${BAND}" opacity="0.45"/>
    <ellipse cx="236" cy="274" rx="14" ry="8" fill="${BAND}" opacity="0.45"/>
    <ellipse class="mouth" cx="180" cy="290" rx="15" ry="9" fill="#7a2c3b" stroke="${INK}" stroke-width="3"/>
    <ellipse cx="180" cy="150" rx="132" ry="22" fill="${HAT}" ${line}/>
    <path d="M118 150 L126 30 Q180 16 234 30 L242 150 Z" fill="${HAT}" ${line}/>
    <path d="M120 126 L240 126 L241.6 148 L118.4 148 Z" fill="${BAND}" ${line}/>
    <ellipse cx="180" cy="30" rx="54" ry="11" fill="${HAT_TOP}" ${line}/>
  </svg>`;
}
