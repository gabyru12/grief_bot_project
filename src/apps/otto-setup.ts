import { el, img, sleep } from '../dom';
import type { GameEvent } from '../engine/bus';
import { playSound } from '../os/sound';
import { STAGE_W } from '../os/stage';
import type { Game } from '../game';
import { glitch } from '../os/glitch';
import { OttoIntro } from '../cutscene/otto-intro';
import { openOttoSite, SITE_ID } from './otto-site';

const AD_ID = 'otto_ad';
const INSTALLER_ID = 'otto_installer';
const AD_W = 440;
const INSTALLER_W = 420;
const INSTALL_MS = 2400;
const DONE_MS = 1200;

/**
 * Themes A and B, coded (all text comes from ads.yaml, decisions.yaml and ui.yaml):
 *
 * - The ads: one at a time. "Visit Site" and "Ignore" look the same and are never disabled.
 *   The first comes after the will; each later one after a file is decided. Ignoring the last
 *   ad, or any ad once every file is decided, is decision A → A_refuse.
 * - "Visit Site" hides the ad and opens OTTO's website (otto-site.ts), a window that must be answered.
 *   Its Install button is decision A → A_install. Leaving the site (Not now, or closing it) counts
 *   as ignoring the ad. Install opens the installer, which asks decision B once (Photos, Notes and
 *   Music as one group) in the dialogue box. Either answer plays OTTO's introduction (cutscene),
 *   which can be skipped as far as its questions, and then installs OTTO ("otto_installed");
 *   triggers.yaml picks the opening conversation from B.
 *
 * After a refresh, the saved event plays again, so a due ad or the installer comes back.
 */
export class OttoSetup {
  constructor(private game: Game) {}

  /** `open_app: otto_ad`: shows the current ad, unless theme A is already decided. */
  showAds(): void {
    const g = this.game;
    if (g.state.decisions.A || g.content.ads.length === 0) return;
    if (g.wm.has(AD_ID)) g.wm.restore(AD_ID);
    else this.showAd(Math.min(g.state.adsIgnored, g.content.ads.length - 1));
  }

  /** The coded part of the story, run before the writers' triggers for the same event. */
  handle(e: GameEvent): void {
    if (e.event === 'decision_made' && String(e.decision).startsWith('file_')) this.afterFileDecision();
    else if (e.event === 'decision_made' && e.decision === 'A' && e.option === 'A_install') this.openInstaller();
    else if (e.event === 'decision_made' && e.decision === 'B') void this.finishInstall();
    else if (e.event === 'decision_made' && e.decision === 'E' && e.option === 'E_uninstall') this.game.uninstallOtto();
  }

  // ─── the ads (theme A) ────────────────────────────────────────────────────

  private showAd(index: number): void {
    const g = this.game;
    const ad = g.content.ads[index];
    if (!ad || g.state.decisions.A) return;

    const root = el('div', 'otto-ad');
    const brand = el('div', 'otto-ad-brand');
    brand.append(img(g.ottoLogo(), 'otto-ad-logo'), el('span', 'otto-ad-name', g.content.theme.otto_name), el('span', 'otto-ad-tag', g.ui('ad_label')));
    root.append(brand);
    if (ad.title) root.append(el('h2', 'otto-ad-title', g.fill(ad.title)));
    root.append(el('p', 'otto-ad-text', g.fill(ad.text)));
    const buttons = el('div', 'otto-ad-buttons');
    const visit = el('button', 'otto-ad-btn', g.fill(ad.visit));
    const ignore = el('button', 'otto-ad-btn', g.fill(ad.ignore));
    visit.addEventListener('click', () => this.visit(index));
    ignore.addEventListener('click', () => this.ignore(index));
    buttons.append(visit, ignore);
    root.append(buttons);

    g.wm.open({
      id: AD_ID,
      title: g.content.theme.otto_name,
      icon: g.ottoLogo(),
      width: AD_W,
      x: Math.round((STAGE_W - AD_W) / 2),
      y: 150,
      content: root,
      className: 'win-otto-ad',
      closable: false,
      minimisable: false,
    });
    playSound(ad.glitch ? 'glitch' : 'chime');
    if (ad.glitch) glitch(root, 1.5);
  }

  /** "Visit Site": the ad goes away and OTTO's website must be answered. Closing it is ignoring the ad. */
  private visit(index: number): void {
    const g = this.game;
    if (g.state.decisions.A || g.wm.has(SITE_ID)) return;
    g.wm.close(AD_ID, true);
    openOttoSite(g, {
      onInstall: () => this.install(),
      onLeave: () => this.ignore(index),
    });
  }

  private install(): void {
    const g = this.game;
    if (g.state.decisions.A) return;
    g.setDecision('A', 'A_install');
    g.checkpoint({ event: 'decision_made', decision: 'A', option: 'A_install' });
  }

  private ignore(index: number): void {
    const g = this.game;
    if (g.state.decisions.A) return;
    g.wm.close(AD_ID, true);
    g.state.adsIgnored = index + 1;
    if (g.state.adsIgnored >= g.content.ads.length || g.filesDecided()) {
      g.setDecision('A', 'A_refuse');
      g.checkpoint({ event: 'decision_made', decision: 'A', option: 'A_refuse' });
    } else {
      g.checkpoint({ event: 'ad_ignored', ad: g.state.adsIgnored });
    }
  }

  /** Without OTTO, every file decision brings the next ad. Only ignoring an ad refuses OTTO. */
  private afterFileDecision(): void {
    const g = this.game;
    if (!g.state.ottoInstalled && !g.state.decisions.A) void this.nextAd();
  }

  /** The next ad, once the player's thoughts are read. */
  private async nextAd(): Promise<void> {
    const g = this.game;
    const generation = g.generation;
    await sleep(0); // let the triggers for this event queue their thoughts first
    do {
      await g.dialogue.whenIdle();
      await sleep(1000);
    } while (g.dialogue.busy);
    if (generation !== g.generation || g.state.decisions.A || g.wm.has(AD_ID) || g.wm.has(SITE_ID)) return;
    this.showAd(Math.min(g.state.adsIgnored, g.content.ads.length - 1));
  }

  // ─── the installer (theme B) ──────────────────────────────────────────────

  private status: HTMLElement | null = null;
  private bar: HTMLElement | null = null;

  private openInstaller(): void {
    const g = this.game;
    if (g.state.ottoInstalled || g.state.flags.includes('otto_removed') || g.wm.has(INSTALLER_ID)) return;
    const root = el('div', 'otto-setup');
    root.append(img(g.ottoLogo(), 'otto-setup-logo'), el('div', 'otto-setup-name', g.content.theme.otto_name));
    this.status = el('div', 'otto-setup-status', g.ui('installer_installing'));
    const track = el('div', 'otto-setup-track');
    this.bar = el('div', 'otto-setup-bar');
    track.append(this.bar);
    root.append(this.status, track);
    g.wm.open({
      id: INSTALLER_ID,
      title: g.ui('installer_title'),
      icon: g.ottoLogo(),
      width: INSTALLER_W,
      x: Math.round((STAGE_W - INSTALLER_W) / 2),
      y: 130,
      content: root,
      className: 'win-otto-setup',
      closable: false,
      minimisable: false,
      onClose: () => {
        this.status = null;
        this.bar = null;
      },
    });

    const generation = g.generation;
    const bar = this.bar;
    requestAnimationFrame(() => {
      bar.style.transition = `width ${INSTALL_MS}ms ease-in-out`;
      bar.style.width = '100%';
    });
    void sleep(INSTALL_MS + 200).then(() => {
      if (generation !== g.generation || g.state.decisions.B) return;
      if (this.status) this.status.textContent = g.ui('installer_waiting');
      void g.askDecision('B');
    });
  }

  /** After decision B (either answer): OTTO is installed. */
  private async finishInstall(): Promise<void> {
    const g = this.game;
    if (g.state.ottoInstalled || g.state.flags.includes('otto_removed')) return;
    const generation = g.generation;
    if (g.wm.has(INSTALLER_ID)) {
      if (this.status) this.status.textContent = g.ui('installer_done');
      playSound('chime');
      await sleep(DONE_MS);
      g.wm.close(INSTALLER_ID, true);
    } else {
      await sleep(0); // after the writers' triggers for decision B, as when the installer is open
    }
    if (generation !== g.generation || g.state.ottoInstalled) return;
    // OTTO's introduction (a cutscene), then he is installed (it calls markOttoInstalled itself)
    if (new URLSearchParams(window.location.search).has('skipintro')) g.markOttoInstalled();
    else await new OttoIntro(g, g.content.intro).run();
  }
}
