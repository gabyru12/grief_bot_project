import { el, img } from '../dom';
import { playSound } from '../os/sound';
import { STAGE_W } from '../os/stage';
import { ottoArt } from '../cutscene/otto-sprite';
import type { Game } from '../game';

export const SITE_ID = 'otto_site';
const SITE_W = 780;
const SITE_H = 540;

/**
 * OTTO's website, opened by "Visit Site" in an ad. A page in the style of an old Windows browser:
 * it is a movable window that cannot be minimised and stays in front, and everything on the
 * desktop except Shut down waits until the player answers. "Install" calls `onInstall`; closing the
 * window or "Not now" calls `onLeave` (the caller counts that as ignoring the ad).
 * All the text is in ui.yaml (site_*): placeholder copy for the story team.
 */
export function openOttoSite(game: Game, handlers: { onInstall: () => void; onLeave: () => void }): void {
  if (game.wm.has(SITE_ID)) return;
  const g = game;
  let answered = false;
  const leave = () => {
    if (answered) return;
    answered = true;
    handlers.onLeave();
  };

  const root = el('div', 'site98');

  const menu = el('div', 'site98-menu');
  for (const name of g.ui('site_menu').split(',')) menu.append(el('span', undefined, name.trim()));

  const toolbar = el('div', 'site98-toolbar');
  for (const [symbol, key] of [['◀', 'site_back'], ['▶', 'site_forward'], ['✕', 'site_stop'], ['⟳', 'site_refresh']]) {
    const button = el('button', 'site98-nav');
    button.disabled = true;
    button.append(el('span', 'site98-nav-icon', symbol), el('span', undefined, g.ui(key)));
    toolbar.append(button);
  }
  const address = el('div', 'site98-address');
  address.append(el('span', 'site98-address-label', 'Address'), el('div', 'site98-address-box', g.ui('site_address')));
  toolbar.append(address);

  const page = el('div', 'site98-page');

  const banner = el('div', 'site98-banner');
  const logo = img(g.ottoLogo(), 'site98-logo');
  const titles = el('div', 'site98-titles');
  titles.append(el('div', 'site98-brand', g.ui('site_brand')), el('div', 'site98-expansion', g.ui('site_expansion')));
  banner.append(logo, titles);

  const hero = el('div', 'site98-hero');
  const mascot = el('div', 'site98-mascot');
  mascot.append(ottoArt(g, 'portrait'));
  const heroText = el('div', 'site98-hero-text');
  heroText.append(el('h1', undefined, g.ui('site_tagline')), el('p', undefined, g.ui('site_intro')));
  const actions = el('div', 'site98-actions');
  actions.append(el('div', 'site98-download', g.ui('site_download')));
  const install = el('button', 'site98-btn', g.ui('site_install'));
  const notNow = el('button', 'site98-btn', g.ui('site_not_now'));
  const row = el('div', 'site98-btnrow');
  row.append(install, notNow);
  actions.append(row);
  heroText.append(actions);
  hero.append(mascot, heroText);

  const how = el('div', 'site98-panel');
  how.append(el('h2', undefined, g.ui('site_how_title')));
  const steps = el('ol');
  for (const n of [1, 2, 3]) steps.append(el('li', undefined, g.ui(`site_how_${n}`)));
  how.append(steps);

  const features = el('div', 'site98-panel');
  features.append(el('h2', undefined, g.ui('site_features_title')));
  const cols = el('div', 'site98-cols');
  for (const n of [1, 2, 3]) {
    const col = el('div', 'site98-col');
    col.append(el('h3', undefined, g.ui(`site_feature_${n}_title`)), el('p', undefined, g.ui(`site_feature_${n}_text`)));
    cols.append(col);
  }
  features.append(cols);

  const reviews = el('div', 'site98-panel');
  reviews.append(el('h2', undefined, g.ui('site_reviews_title')));
  for (const n of [1, 2, 3, 4]) {
    const quote = el('blockquote', 'site98-review');
    quote.append(el('p', undefined, g.ui(`site_review_${n}`)), el('cite', undefined, g.ui(`site_review_${n}_by`)));
    reviews.append(quote);
  }

  const fine = el('p', 'site98-fine', g.ui('site_fine_print'));
  page.append(banner, hero, how, features, reviews, fine);

  const status = el('div', 'site98-status');
  status.append(el('span', undefined, g.ui('site_status')), el('span', 'site98-zone', g.ui('site_zone')));

  root.append(menu, toolbar, page, status);

  install.addEventListener('click', () => {
    if (answered) return;
    answered = true;
    install.disabled = true;
    notNow.disabled = true;
    playSound('click');
    g.wm.close(SITE_ID, true);
    handlers.onInstall();
  });
  notNow.addEventListener('click', () => g.wm.close(SITE_ID));

  g.wm.open({
    id: SITE_ID,
    title: g.ui('site_window'),
    icon: g.icon('browser'),
    width: SITE_W,
    height: SITE_H,
    x: Math.round((STAGE_W - SITE_W) / 2),
    y: 24,
    content: root,
    modal: true,
    movable: true,
    className: 'win-site98',
    onClose: leave,
  });
}
