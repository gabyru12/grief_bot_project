// Builds the game's content.
//
// Reads content/<lang>/ (the laptop's disk, the story YAML files, the UI strings)
// and customization/ (theme, icons, logo), checks every reference, and writes:
//   public/generated/content.<lang>.json   ← what the game loads
//   public/generated/disk/<lang>/…         ← images, audio and video from the disk
//   public/generated/customization/…       ← icons and logo
//   public/generated/manifest.json         ← which languages exist
//
// Problems are reported in plain English. Errors stop "npm run build"; warnings don't.

import fs from 'node:fs/promises';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load as parseYaml } from 'js-yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT_DIR = path.join(ROOT, 'content');
const CUSTOM_DIR = path.join(ROOT, 'customization');
// Flashback background images: a dialogue.yaml entry names one with "image: <file name>".
const FLASHBACK_DIR = 'flashbacks';
const CAPTCHA_DIR = 'captchas';
// The rhythm minigame's songs: <id>.chart.json (notes, look, excerpt) and its mp3 (Rui's, src/minigame/).
const CHART_DIR = 'fnf';
const IMAGE_FILE = /\.(jpe?g|png|webp|svg)$/i;
const OUT_DIR = path.join(ROOT, 'public', 'generated');

const KIND_BY_EXTENSION = {
  '.txt': 'text',
  '.jpg': 'image',
  '.jpeg': 'image',
  '.png': 'image',
  '.webp': 'image',
  '.svg': 'image',
  '.mp3': 'audio',
  '.mp4': 'video',
};
const MEDIA_KINDS = new Set(['image', 'audio', 'video']);
const DEFAULT_CATEGORY = {
  image: 'photos',
  audio: 'voice',
  video: 'video',
  text: 'documents',
  document: 'documents',
  unsupported: 'documents',
};

// The words triggers.yaml may use (DESIGN §3.3). The game understands exactly these.
const EVENTS = [
  'game_started', 'file_opened', 'window_closed', 'idle', 'decision_made', 'puzzle_opened',
  'puzzle_solved', 'ad_ignored', 'otto_installed', 'chat_finished', 'otto_removed', 'captchas_done',
  'flag_set', 'all_fed', 'left_unfed', 'minigame_finished',
];
const ACTIONS = [
  'set_flag', 'set_objective', 'show_dialogue', 'open_app', 'open_file', 'close_app', 'notify',
  'start_chat', 'ask_decision', 'delete_file', 'play_sound', 'wait', 'set_closing_scene', 'end_main_part',
  'guess_code', 'glitch', 'run_captchas', 'corrupt_files',
  'start_claim', 'accuse', 'offer_missing', 'panic', 'shut_down_now', 'play_minigame',
  'play_final_minigame', 'otto_enters', 'otto_leaves',
];
const ACTIONS_WITHOUT_VALUE = ['end_main_part', 'run_captchas', 'corrupt_files', 'offer_missing', 'shut_down_now', 'otto_enters', 'otto_leaves'];
const CONDITIONS = ['flag', 'not_flag', 'decision', 'otto_installed', 'objective', 'files_decided', 'chat_idle', 'main_part_over', 'chose', 'not_chose'];
const BOOLEAN_CONDITIONS = ['otto_installed', 'files_decided', 'chat_idle', 'main_part_over'];
const APPS = ['explorer', 'otto', 'otto_ad', 'rhythm_game'];
// Decisions the game takes itself, not in decisions.yaml: the ads decide A.
const BUILT_IN_DECISIONS = { A: ['A_install', 'A_refuse'] };
// The game itself asks E (OTTO's Uninstall button), so decisions.yaml must have it.
const SOUNDS = ['chime', 'error', 'click', 'tap', 'glitch', 'drone', 'heartbeat'];
// The steps of OTTO's introduction (story/intro.yaml). Timings live in the code; the order lives in the file.
const INTRO_STEPS_ALONE = ['screen_off', 'lights_on', 'otto_turn', 'confetti', 'otto_exit', 'portrait_in', 'portrait_out', 'install_otto'];
const INTRO_STEPS_WITH_VALUE = ['wait', 'music', 'wait_music', 'spotlight', 'pose', 'say', 'ask'];
const MUSIC_TRACKS = ['presentation', 'speaking'];
const SPOTLIGHTS = ['right', 'left', 'center'];
const POSES = ['idle', 'celebrate'];
const TOKEN_KEYS = ['name', 'they', 'them', 'their', 'theirs', 'themself', 'is', 'was', 'has'];
const DIALOGUE_SPEAKERS = ['player', 'friend', 'otto', 'developers', 'imagined'];
const MOODS = ['normal', 'happy', 'annoyed'];
const CHAT_SPEAKERS = ['otto', 'friend', 'player'];
const MAX_ADS = 4;

// Ids the game itself uses, so they must exist in the story files.
const REQUIRED_DIALOGUE = {
  ended_early: 'the developers\' message shown when the player shuts down before the end',
  game_over: 'the protagonist\'s thought shown by "end_main_part" (time to shut down)',
};
const REQUIRED_OBJECTIVES = {
  shut_down: 'the objective set by "end_main_part"',
};
const REQUIRED_DECISIONS = {
  B: 'the folder access OTTO\'s installer asks for (theme B)',
  E: 'asked by OTTO\'s Uninstall button (theme E), with the options E_keep and E_uninstall',
};

/**
 * @param {{ write?: boolean, quiet?: boolean }} [options]
 * @returns {Promise<{ problems: {level: string, where: string, message: string}[], errors: object[] }>}
 */
export async function buildContent({ write = true, quiet = false } = {}) {
  const problems = [];
  const report = (level, where, message) => problems.push({ level, where, message });

  const settings = (await readYaml(path.join(CONTENT_DIR, 'settings.yaml'), report)) ?? {};
  const theme = (await readYaml(path.join(CUSTOM_DIR, 'theme.yaml'), report)) ?? {};
  checkSettings(settings, report);
  checkTheme(theme, report);

  const langs = existsSync(CONTENT_DIR)
    ? (await fs.readdir(CONTENT_DIR, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort()
    : [];
  if (!langs.includes('en')) {
    report('error', 'content/', 'There is no "en" folder. English is the reference language and must exist.');
  }

  if (write) {
    await fs.rm(OUT_DIR, { recursive: true, force: true });
    await fs.mkdir(OUT_DIR, { recursive: true });
  }

  for (const lang of langs) {
    const bundle = await buildLanguage(lang, { settings, theme, report, write });
    if (write) await fs.writeFile(path.join(OUT_DIR, `content.${lang}.json`), JSON.stringify(bundle));
  }

  if (write) {
    await writeAllowlist(langs, problems);
    await fs.cp(CUSTOM_DIR, path.join(OUT_DIR, 'customization'), {
      recursive: true,
      filter: (src) => !src.toLowerCase().endsWith('.yaml'),
    });
    await fs.writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify({ langs }));
  }

  if (!quiet) printReport(problems);
  return { problems, errors: problems.filter((p) => p.level === 'error') };
}

/**
 * shared/allowlist.json: the ids the database accepts (survey questions, decisions and their options,
 * endings, languages), read from the English content. The Cloudflare Function rejects anything else.
 * It is committed, so deploying never depends on a build step having run first.
 */
async function writeAllowlist(langs, problems) {
  const read = async (file) => (existsSync(file) ? parseYaml(await fs.readFile(file, 'utf8')) : null);
  const story = (name) => path.join(CONTENT_DIR, 'en', 'story', name);
  const survey = (await read(story('survey.yaml'))) ?? { questions: [] };
  const decisions = (await read(story('decisions.yaml'))) ?? [];
  const reflection = (await read(story('reflection.yaml'))) ?? { endings: {} };
  const allow = {
    langs,
    survey: survey.questions.map((q) => q.id),
    decisions: {
      ...BUILT_IN_DECISIONS,
      ...Object.fromEntries(
        decisions.map((d) => [d.id, [...(d.options ?? []), ...(d.if_otto ?? []), ...(d.if_no_otto ?? [])].map((o) => o.id).filter((id, i, all) => all.indexOf(id) === i)]),
      ),
    },
    endings: Object.keys(reflection.endings ?? {}),
  };
  if (!problems.some((p) => p.level === 'error')) {
    await fs.mkdir(path.join(ROOT, 'shared'), { recursive: true });
    await fs.writeFile(path.join(ROOT, 'shared', 'allowlist.json'), `${JSON.stringify(allow, null, 2)}\n`);
  }
}

// ─── one language ───────────────────────────────────────────────────────────

async function buildLanguage(lang, { settings, theme, report, write }) {
  const readLang = async (relPath) => {
    const own = path.join(CONTENT_DIR, lang, relPath);
    if (existsSync(own) || lang === 'en') return readYaml(own, report);
    report('warning', `content/${lang}/${relPath}`, `This file is missing, so the English version is used instead.`);
    return readYaml(path.join(CONTENT_DIR, 'en', relPath), report);
  };

  const ui = (await readLang('ui.yaml')) ?? {};
  const storyList = async (file) => asList(await readLang(`story/${file}`), `content/${lang}/story/${file}`, report);
  const triggers = await storyList('triggers.yaml');
  const dialogueList = await storyList('dialogue.yaml');
  const decisionList = await storyList('decisions.yaml');
  const ads = await storyList('ads.yaml');
  const ottoList = await storyList('otto.yaml');
  const intro = (await storyList('intro.yaml'))[0];
  const objectiveList = await storyList('objectives.yaml');
  for (const old of ['chapters.yaml', 'chat.yaml']) {
    if (existsSync(path.join(CONTENT_DIR, lang, 'story', old))) {
      report('warning', `content/${lang}/story/${old}`, 'This file is no longer used and can be deleted (there are no chapters; OTTO\'s chats are in otto.yaml).');
    }
  }

  // The laptop's disk
  let diskLang = lang;
  if (!existsSync(path.join(CONTENT_DIR, lang, 'disk'))) {
    if (lang !== 'en') report('warning', `content/${lang}/disk/`, 'This folder is missing, so the English disk is used instead.');
    diskLang = 'en';
  }
  const disk = {
    '': { type: 'folder', name: ui.this_laptop ?? 'This laptop', path: '', children: [], hidden_until: null },
  };
  const diskRoot = path.join(CONTENT_DIR, diskLang, 'disk');
  if (existsSync(diskRoot)) {
    await walkDisk({ lang: diskLang, absDir: diskRoot, relPath: '', disk, settings, report, write });
  } else {
    report('error', `content/${diskLang}/disk/`, 'The laptop\'s disk folder does not exist.');
  }

  const dialogue = toMap(dialogueList, `content/${lang}/story/dialogue.yaml`, report);
  const decisions = toMap(decisionList, `content/${lang}/story/decisions.yaml`, report);
  const otto = toMap(ottoList, `content/${lang}/story/otto.yaml`, report);
  const objectives = toMap(objectiveList, `content/${lang}/story/objectives.yaml`, report);
  toMap(ads, `content/${lang}/story/ads.yaml`, report); // only checks the ids: the ads keep their order

  const lockscreen = readLockscreen(objectives, disk, `content/${lang}/story/objectives.yaml`, report);

  const captchas = await storyList('captchas.yaml');
  checkCaptchas(captchas, dialogue, `content/${lang}/story/captchas.yaml`, report);
  const survey = (await readLang('story/survey.yaml')) ?? { scale: [], questions: [] };
  const reflection = (await readLang('story/reflection.yaml')) ?? { rows: {}, endings: {} };
  for (const id of Object.values(decisions).flatMap((d) => [...(d.options ?? []), ...(d.if_otto ?? []), ...(d.if_no_otto ?? [])].map((o) => o.id))) {
    if (!reflection.rows?.[id]) report('warning', `content/${lang}/story/reflection.yaml`, `There is no reflection row for the option "${id}".`);
  }

  const story = { triggers, dialogue, decisions, ads, otto, objectives, intro };
  validateIntro(intro, `content/${lang}/story/intro.yaml`, theme, report);
  validateStory({ lang, disk, ...story, report });
  normaliseDialogue(dialogue);
  checkAllTokens({ lang, ui, disk, story: { ...story, lockscreen }, report });

  return { lang, ui, settings, theme, disk, lockscreen, ...story, captchas, survey, reflection };
}

async function walkDisk({ lang, absDir, relPath, disk, settings, report, write }) {
  const where = `content/${lang}/disk/${relPath}`;
  const entries = (await fs.readdir(absDir, { withFileTypes: true }))
    .filter((e) => !e.name.startsWith('.'))
    .sort((a, b) =>
      a.isDirectory() === b.isDirectory() ? a.name.localeCompare(b.name, 'pt') : a.isDirectory() ? -1 : 1,
    );

  let meta = {};
  if (entries.some((e) => e.name === '_meta.yaml')) {
    meta = (await readYaml(path.join(absDir, '_meta.yaml'), report)) ?? {};
  }
  const folder = disk[relPath];
  if (meta.folder?.hidden_until) folder.hidden_until = String(meta.folder.hidden_until);
  if (meta.folder?.unlock) {
    report('warning', `${where}/_meta.yaml`, '"unlock" is now called "hidden_until" (the folder stays hidden until that flag is set).');
  }

  const seen = new Set();
  for (const entry of entries) {
    if (entry.name === '_meta.yaml') continue;
    const name = entry.name.normalize('NFC');
    const abs = path.join(absDir, entry.name);

    if (entry.isDirectory()) {
      const childPath = join(relPath, name);
      disk[childPath] = { type: 'folder', name, path: childPath, children: [], hidden_until: null };
      folder.children.push(childPath);
      await walkDisk({ lang, absDir: abs, relPath: childPath, disk, settings, report, write });
      continue;
    }

    let display = name;
    let kind;
    if (name.toLowerCase().endsWith('.pdf.md')) {
      display = name.slice(0, -3);
      kind = 'document';
    } else {
      kind = KIND_BY_EXTENSION[path.extname(name).toLowerCase()] ?? 'unsupported';
    }
    const childPath = join(relPath, display);
    const fileMeta = meta.files?.[display] ?? meta.files?.[name] ?? {};
    seen.add(display);
    seen.add(name);

    const category = fileMeta.category ? String(fileMeta.category) : DEFAULT_CATEGORY[kind];
    if (category !== 'none' && Array.isArray(settings.categories) && !settings.categories.includes(category)) {
      report('warning', `${where}/_meta.yaml`, `"${display}" has the category "${category}", which is not listed in content/settings.yaml → categories.`);
    }

    const node = {
      type: 'file',
      name: display,
      path: childPath,
      kind,
      category,
      memory: Boolean(fileMeta.memory),
      will: Boolean(fileMeta.will),
      evidence: fileMeta.evidence ? String(fileMeta.evidence) : null,
      hidden_until: fileMeta.hidden_until ? String(fileMeta.hidden_until) : null,
      locked: fileMeta.locked === undefined ? null : readLock(fileMeta.locked, `${where}/_meta.yaml → "${display}" → locked`, report),
    };
    if (fileMeta.unlock) {
      report('warning', `${where}/_meta.yaml`, `"${display}": "unlock" is now called "hidden_until" (the file stays hidden until that flag is set).`);
    }
    if (node.locked && kind === 'unsupported') {
      report('warning', `${where}/_meta.yaml`, `"${display}" is locked, but files of this type can't be opened, so unlocking it shows nothing.`);
    }

    if (kind === 'text') {
      node.text = stripBom(await fs.readFile(abs, 'utf8'));
    } else if (kind === 'document') {
      node.html = markdownToHtml(stripBom(await fs.readFile(abs, 'utf8')));
    } else if (MEDIA_KINDS.has(kind)) {
      const segments = childPath.split('/');
      node.src = ['generated', 'disk', lang, ...segments].map(encodeURIComponent).join('/');
      const stat = await fs.stat(abs);
      if (stat.size > 10 * 1024 * 1024) {
        report('warning', `${where}/${name}`, `This file is ${(stat.size / 1048576).toFixed(1)} MB. Please keep media files under 10 MB so the game loads quickly.`);
      }
      if (write) {
        const out = path.join(OUT_DIR, 'disk', lang, ...segments);
        await fs.mkdir(path.dirname(out), { recursive: true });
        await fs.copyFile(abs, out);
      }
    }

    disk[childPath] = node;
    folder.children.push(childPath);
  }

  for (const key of Object.keys(meta.files ?? {})) {
    if (!seen.has(key.normalize('NFC'))) {
      report('warning', `${where}/_meta.yaml`, `It mentions "${key}", but there is no file with that name in this folder. Check the spelling (accents count).`);
    }
  }
}

// ─── checks ─────────────────────────────────────────────────────────────────

function validateIntro(scene, where, theme, report) {
  if (!scene) {
    report('error', where, 'The introduction is missing: the file needs one scene ("- id: otto_intro", "steps:", "questions:").');
    return;
  }
  const questions = new Map();
  for (const q of scene.questions ?? []) {
    if (!q?.id || !q?.text) report('error', where, 'Every question needs an "id" and a "text".');
    const opts = q?.options ?? [];
    if (opts.length < 2 || opts.length > 4) report('error', where, `Question "${q?.id}" needs between 2 and 4 options.`);
    const seen = new Set();
    for (const o of opts) {
      if (!o?.id || !o?.label) report('error', where, `Every option of "${q?.id}" needs an "id" and a "label".`);
      if (seen.has(o?.id)) report('error', where, `The option id "${o?.id}" is used twice in question "${q?.id}".`);
      seen.add(o?.id);
    }
    questions.set(q?.id, q);
  }
  if (!Array.isArray(scene.steps) || scene.steps.length === 0) {
    report('error', where, 'The scene needs a "steps:" list.');
    return;
  }
  let installs = false;
  let hasPortraitIn = false;
  for (const step of scene.steps) {
    if (typeof step === 'string') {
      if (!INTRO_STEPS_ALONE.includes(step)) report('error', where, `"${step}" is not a step that can stand alone. Allowed on their own: ${INTRO_STEPS_ALONE.join(', ')}.`);
      if (step === 'install_otto') installs = true;
      if (step === 'portrait_in') hasPortraitIn = true;
      continue;
    }
    const keys = step && typeof step === 'object' ? Object.keys(step) : [];
    if (keys.length !== 1) {
      report('error', where, 'Each step line must contain exactly one step. Put each step on its own "- " line.');
      continue;
    }
    const [name] = keys;
    const value = step[name];
    if (!INTRO_STEPS_WITH_VALUE.includes(name)) {
      report('error', where, `"${name}" is not a known step. Known steps: ${[...INTRO_STEPS_ALONE, ...INTRO_STEPS_WITH_VALUE].join(', ')}.`);
      continue;
    }
    if ((name === 'wait' || name === 'wait_music') && (typeof value !== 'number' || value < 0)) report('error', where, `"${name}" needs a number of seconds, e.g. "- ${name}: 2".`);
    if (name === 'music' && !MUSIC_TRACKS.includes(value)) report('error', where, `"music" must be one of: ${MUSIC_TRACKS.join(', ')}.`);
    if (name === 'music' && !theme?.music?.[value]) report('warning', where, `theme.yaml has no music file for "${value}", so that step is silent.`);
    if (name === 'spotlight' && !SPOTLIGHTS.includes(value)) report('error', where, `"spotlight" must be one of: ${SPOTLIGHTS.join(', ')}.`);
    if (name === 'pose' && !POSES.includes(value)) report('error', where, `"pose" must be one of: ${POSES.join(', ')}.`);
    if (name === 'say' && (typeof value !== 'string' || !value.trim())) report('error', where, '"say" needs the text OTTO says, e.g. "- say: Hello!".');
    if (name === 'ask' && !questions.has(value)) report('error', where, `"ask" points to the question "${value}", which is not in the scene's "questions:".`);
  }
  if (!installs) report('warning', where, 'The scene never reaches "install_otto".');
  if (!hasPortraitIn) report('error', where, 'The scene needs a "portrait_in" step: the Skip button jumps to it.');
}

function validateStory({ lang, disk, triggers, dialogue, decisions, ads, otto, objectives, report }) {
  const fileExists = (p) => typeof p === 'string' && disk[p.normalize('NFC')] !== undefined;
  const story = (file) => `content/${lang}/story/${file}`;
  const builtIn = Object.fromEntries(Object.entries(BUILT_IN_DECISIONS).map(([id, ids]) => [id, { id, options: ids.map((o) => ({ id: o })) }]));
  const allDecisions = { ...decisions, ...builtIn };
  const optionsOf = (d) => [...(d?.options ?? []), ...(d?.if_otto ?? []), ...(d?.if_no_otto ?? [])];
  const allOptionIds = new Set(Object.values(allDecisions).flatMap((d) => optionsOf(d).map((o) => o?.id)));
  const lockedFile = (p) => typeof p === 'string' && Boolean(disk[p.normalize('NFC')]?.locked);
  const chartsChecked = new Set();

  const checkAction = (action, where) => {
    if (typeof action === 'string') {
      if (!ACTIONS_WITHOUT_VALUE.includes(action)) {
        report('error', where, `"${action}" is not an action that can stand alone. Actions look like "- wait: 2". Allowed on their own: ${ACTIONS_WITHOUT_VALUE.join(', ')}.`);
      }
      return;
    }
    if (!action || typeof action !== 'object') {
      report('error', where, 'An action line is empty or not understood.');
      return;
    }
    const keys = Object.keys(action);
    if (keys.length !== 1) {
      report('error', where, `Each action line must contain exactly one action (found: ${keys.join(', ') || 'none'}). Put each action on its own "- " line.`);
      return;
    }
    const [name] = keys;
    const value = action[name];
    if (!ACTIONS.includes(name)) {
      report('error', where, `"${name}" is not a known action. Known actions: ${ACTIONS.join(', ')}.`);
      return;
    }
    switch (name) {
      case 'start_claim':
        for (const c of Array.isArray(value) ? value : [{}]) {
          if (!otto[c?.chat]) report('error', where, `"start_claim" points to "${c?.chat}", which is not in otto.yaml.`);
        }
        break;
      case 'accuse':
        for (const p of value?.photos ?? []) if (!fileExists(p)) report('error', where, `"accuse" shows "${p}", which does not exist.`);
        break;
      case 'wait':
        if (typeof value !== 'number' || value < 0) report('error', where, '"wait" needs a number of seconds, e.g. "- wait: 2".');
        break;
      case 'set_flag':
        if (!value) report('error', where, '"set_flag" needs a flag name, e.g. "- set_flag: will_read".');
        break;
      case 'set_objective':
        if (!objectives[value]) report('error', where, `"set_objective" points to "${value}", which is not in objectives.yaml.`);
        break;
      case 'show_dialogue':
      case 'set_closing_scene':
        if (!dialogue[value]) report('error', where, `"${name}" points to "${value}", which is not in dialogue.yaml.`);
        break;
      case 'open_file':
      case 'delete_file':
        if (!fileExists(value)) report('error', where, `"${name}" points to "${value}", which does not exist in content/${lang}/disk/. Check the spelling (accents and capital letters count).`);
        break;
      case 'open_app':
        if (!APPS.includes(value)) report('error', where, `"open_app" must be one of: ${APPS.join(', ')}.`);
        break;
      case 'close_app':
        if (!APPS.includes(value) && !fileExists(value)) report('error', where, `"close_app" must be ${APPS.join(' or ')}, or the path of a file on the disk.`);
        break;
      case 'notify':
        if (!value?.text) report('error', where, '"notify" needs a "text".');
        if (value?.from && !['otto', 'friend', 'system'].includes(value.from)) report('error', where, '"notify" → "from" must be otto, friend or system.');
        if (value?.chat && !otto[value.chat]) report('error', where, `"notify" opens the OTTO conversation "${value.chat}", which is not in otto.yaml.`);
        break;
      case 'start_chat':
        if (!otto[value]) report('error', where, `"start_chat" points to "${value}", which is not in otto.yaml.`);
        break;
      case 'ask_decision':
        if (!decisions[value]) report('error', where, `"ask_decision" points to "${value}", which is not in decisions.yaml.`);
        break;
      case 'guess_code':
        if (!value || typeof value !== 'object' || !value.file || value.code === undefined) {
          report('error', where, '"guess_code" needs a file and a code, e.g. "- guess_code: { file: \"Documents/Important Stuff/Digital_Will_Consent.pdf\", code: \"Blue Hours\" }".');
        } else if (!lockedFile(value.file)) {
          report('error', where, `"guess_code" → "file" is "${value.file}", which is not a locked file (one with "locked:" in its folder's _meta.yaml).`);
        } else if (!normaliseCode(String(value.code))) {
          report('error', where, '"guess_code" → "code" needs letters or numbers.');
        }
        break;
      case 'play_sound':
        if (!SOUNDS.includes(value)) report('warning', where, `"play_sound" knows these sounds: ${SOUNDS.join(', ')}.`);
        break;
      case 'play_minigame':
      case 'play_final_minigame':
        if (!chartsChecked.has(value)) checkChart(value, where, report); // each chart once
        chartsChecked.add(value);
        break;
      default:
        break;
    }
  };

  const checkCondition = (condition, where) => {
    if (!condition || typeof condition !== 'object') {
      report('error', where, '"if" must look like "if: { flag: will_read }".');
      return;
    }
    for (const [key, value] of Object.entries(condition)) {
      if (!CONDITIONS.includes(key)) {
        report('error', where, `"if → ${key}" is not a known condition. Known conditions: ${CONDITIONS.join(', ')}.`);
      } else if (key === 'decision') {
        if (!value?.decision || !allDecisions[value.decision]) report('error', where, `"if → decision" must name a decision in decisions.yaml (or A, the ads), e.g. "{ decision: A, is: A_install }".`);
        else if (!optionsOf(allDecisions[value.decision]).some((o) => o?.id === value.is)) report('error', where, `"if → decision → is" is "${value.is}", which is not an option of decision "${value.decision}".`);
      } else if (key === 'objective' && !objectives[value]) {
        report('error', where, `"if → objective" is "${value}", which is not in objectives.yaml.`);
      } else if (BOOLEAN_CONDITIONS.includes(key) && typeof value !== 'boolean') {
        report('error', where, `"if → ${key}" must be true or false.`);
      }
    }
  };

  // triggers.yaml
  for (const t of triggers) {
    const where = `${story('triggers.yaml')} → trigger "${t?.id ?? '(no id)'}"`;
    if (!t?.id) report('error', where, 'This trigger has no "id".');
    const when = t?.when;
    if (!when?.event) {
      report('error', where, 'This trigger needs "when: { event: … }".');
    } else {
      if (!EVENTS.includes(when.event)) report('error', where, `"${when.event}" is not a known event. Known events: ${EVENTS.join(', ')}.`);
      if (when.file !== undefined && !fileExists(when.file)) report('error', where, `"when → file" is "${when.file}", which does not exist in content/${lang}/disk/. Check the spelling (accents and capital letters count).`);
      if (when.decision !== undefined && !allDecisions[when.decision]) report('error', where, `"when → decision" is "${when.decision}", which is not in decisions.yaml (or A, the ads).`);
      if (when.puzzle !== undefined && when.puzzle !== 'lockscreen' && !lockedFile(when.puzzle)) report('error', where, `"when → puzzle" must be "lockscreen" or the path of a locked file (one with "locked:" in its folder's _meta.yaml).`);
      if (['puzzle_opened', 'puzzle_solved'].includes(when.event) && when.file !== undefined && fileExists(when.file) && !lockedFile(when.file)) report('error', where, `"${when.file}" is not locked (no "locked:" in its folder's _meta.yaml), so "${when.event}" never happens for it.`);
      if (when.ad !== undefined && !(Number.isInteger(when.ad) && when.ad >= 1 && when.ad < Math.max(ads.length, 2))) report('error', where, `"when → ad" must be a number from 1 to ${Math.max(ads.length - 1, 1)}: ignoring the last ad is decision A → A_refuse, not "ad_ignored".`);
      if (when.first !== undefined && typeof when.first !== 'boolean') report('error', where, '"when → first" must be true or false.');
      if (when.option !== undefined && !allOptionIds.has(when.option)) report('error', where, `"when → option" is "${when.option}", which is not an option in decisions.yaml.`);
      if (when.objective !== undefined && !objectives[when.objective]) report('error', where, `"when → objective" is "${when.objective}", which is not in objectives.yaml.`);
      if (when.chat !== undefined && !otto[when.chat]) report('error', where, `"when → chat" is "${when.chat}", which is not in otto.yaml.`);
      if (when.game !== undefined && !existsSync(path.join(CUSTOM_DIR, CHART_DIR, `${when.game}.chart.json`))) report('error', where, `"when → game" is "${when.game}", but customization/${CHART_DIR}/${when.game}.chart.json does not exist.`);
    }
    if (t?.if !== undefined) checkCondition(t.if, where);
    if (!Array.isArray(t?.do) || t.do.length === 0) {
      report('error', where, 'This trigger needs a "do:" list with at least one action.');
    } else {
      t.do.forEach((a) => checkAction(a, where));
      const ask = t.do.findIndex((a) => a && typeof a === 'object' && 'ask_decision' in a);
      if (ask >= 0 && ask < t.do.length - 1) {
        report('warning', where, `Actions after "ask_decision" are lost if the player refreshes the page right after deciding. Put them in their own trigger: "when: { event: decision_made, decision: ${t.do[ask].ask_decision} }".`);
      }
    }
  }

  // dialogue.yaml
  for (const d of Object.values(dialogue)) {
    const where = `${story('dialogue.yaml')} → "${d.id}"`;
    if (d.speaker !== undefined && !DIALOGUE_SPEAKERS.includes(d.speaker)) report('error', where, `"speaker" must be one of: ${DIALOGUE_SPEAKERS.join(', ')}.`);
    if (d.image !== undefined) checkFlashbackImage(d.image, where, report);
    if (!Array.isArray(d.lines) || d.lines.length === 0) {
      report('error', where, 'This needs a "lines:" list with at least one line.');
      continue;
    }
    for (const line of d.lines) {
      if (typeof line === 'string') continue;
      if (line?.mood !== undefined && !MOODS.includes(line.mood)) report('error', where, `"${line.mood}" is not a mood. Moods: ${MOODS.join(', ')}.`);
      if (!line?.text) report('error', where, 'A line has no "text". Lines look like "- { speaker: player, text: "…" }" or just "- "…"".');
      if (line?.speaker !== undefined && !DIALOGUE_SPEAKERS.includes(line.speaker)) report('error', where, `"${line.speaker}" is not a speaker. Speakers: ${DIALOGUE_SPEAKERS.join(', ')}.`);
    }
  }
  for (const [id, what] of Object.entries(REQUIRED_DIALOGUE)) {
    if (!dialogue[id]) report('error', story('dialogue.yaml'), `"${id}" is missing. The game needs it: ${what}.`);
  }

  // decisions.yaml
  for (const d of Object.values(decisions)) {
    const where = `${story('decisions.yaml')} → "${d.id}"`;
    if (BUILT_IN_DECISIONS[d.id]) {
      report('error', where, `"${d.id}" is decided by the game itself (the ads, with options ${BUILT_IN_DECISIONS[d.id].join(' and ')}). Remove it from decisions.yaml.`);
      continue;
    }
    if (!d.title) report('error', where, 'This decision has no "title".');
    if (d.file !== undefined && !fileExists(d.file)) report('error', where, `"file" is "${d.file}", which does not exist in content/${lang}/disk/.`);
    else if (d.file !== undefined && !lockedFile(d.file)) report('warning', where, `"file" is "${d.file}", which is not locked. File decisions are meant for locked files.`);
    const lists = d.options ? { options: d.options } : { if_otto: d.if_otto, if_no_otto: d.if_no_otto };
    if (d.options && (d.if_otto || d.if_no_otto)) report('error', where, 'Use either "options", or "if_otto" and "if_no_otto", not both.');
    if (!d.options && !(d.if_otto && d.if_no_otto)) report('error', where, 'A decision needs "options", or both "if_otto" (OTTO installed) and "if_no_otto".');
    for (const [key, options] of Object.entries(lists)) {
      if (!Array.isArray(options)) continue;
      if (options.length < (d.id === 'B' ? 1 : 2) || options.length > 4) report('error', where, `"${key}" needs between 2 and 4 options.`);
      const ids = new Set();
      for (const o of options) {
        if (!o?.id || !o?.label) report('error', where, `Every option in "${key}" needs an "id" and a "label".`);
        if (ids.has(o?.id)) report('error', where, `The option id "${o.id}" is used twice in "${key}".`);
        ids.add(o?.id);
      }
    }
  }

  for (const [id, what] of Object.entries(REQUIRED_DECISIONS)) {
    if (!decisions[id]) report('error', story('decisions.yaml'), `"${id}" is missing. The game needs it: ${what}.`);
  }

  // ads.yaml
  if (ads.length === 0) report('error', story('ads.yaml'), 'There are no ads. Theme A needs at least one (up to four).');
  if (ads.length > MAX_ADS) report('error', story('ads.yaml'), `There are ${ads.length} ads; the game shows at most ${MAX_ADS}.`);
  for (const ad of ads) {
    const where = `${story('ads.yaml')} → "${ad?.id ?? '(no id)'}"`;
    for (const key of ['text', 'visit', 'ignore']) {
      if (!ad?.[key]) report('error', where, `This ad has no "${key}".`);
    }
  }

  // otto.yaml
  for (const c of Object.values(otto)) {
    const where = `${story('otto.yaml')} → "${c.id}"`;
    if (!Array.isArray(c.lines) || c.lines.length === 0) {
      report('error', where, 'This conversation needs a "lines:" list with at least one line.');
      continue;
    }
    for (const line of c.lines) {
      if (line && typeof line === 'object' && 'ask_decision' in line) {
        const decision = decisions[line.ask_decision];
        if (!decision) {
          report('error', where, `"ask_decision" points to "${line.ask_decision}", which is not in decisions.yaml.`);
          continue;
        }
        const ids = new Set(optionsOf(decision).map((o) => o?.id));
        for (const [option, next] of Object.entries(line.next ?? {})) {
          if (!ids.has(option)) report('error', where, `"next" mentions "${option}", which is not an option of decision "${line.ask_decision}".`);
          if (!otto[next]) report('error', where, `"next" → "${option}" goes to "${next}", which is not in otto.yaml.`);
        }
        continue;
      }
      if (line && typeof line === 'object' && 'find_evidence' in line) {
        const { file, highlight } = line.find_evidence ?? {};
        const node = typeof file === 'string' ? disk[file.normalize('NFC')] : undefined;
        if (!node) report('error', where, `"find_evidence" points to "${file}", which does not exist.`);
        else if (!highlight || !(node.text ?? node.html ?? '').replaceAll('&#39;', "'").includes(highlight)) report('error', where, `"find_evidence": the text "${highlight}" is not in ${file}.`);
        continue;
      }
      if (line && typeof line === 'object' && 'show_dialogue' in line) {
        if (!dialogue[line.show_dialogue]) report('error', where, `"show_dialogue" points to "${line.show_dialogue}", which is not in dialogue.yaml.`);
        continue;
      }
      if (!line?.text) report('error', where, 'A line has no "text". Lines look like "- { speaker: otto, text: "…" }".');
      if (!CHAT_SPEAKERS.includes(line?.speaker)) report('error', where, `"speaker" must be one of: ${CHAT_SPEAKERS.join(', ')} (friend = OTTO speaking as the friend).`);
    }
  }

  // objectives.yaml
  for (const o of Object.values(objectives)) {
    if (!o.text) report('error', `${story('objectives.yaml')} → "${o.id}"`, 'This objective has no "text".');
  }
  for (const [id, what] of Object.entries(REQUIRED_OBJECTIVES)) {
    if (!objectives[id]) report('error', story('objectives.yaml'), `"${id}" is missing. The game needs it: ${what}.`);
  }
}

/** Turns every dialogue line into { speaker, text }, so the game doesn't have to guess. */
function normaliseDialogue(dialogue) {
  for (const d of Object.values(dialogue)) {
    const fallback = d.speaker ?? 'player';
    d.lines = (Array.isArray(d.lines) ? d.lines : []).map((line) =>
      typeof line === 'string' ? { speaker: fallback, text: line } : { speaker: line?.speaker ?? fallback, text: String(line?.text ?? ''), mood: line?.mood },
    );
    d.flashback = Boolean(d.flashback);
    d.image = typeof d.image === 'string' && d.image.trim() ? customUrl(`${FLASHBACK_DIR}/${d.image.trim()}`) : null;
    delete d.speaker;
  }
}

function checkAllTokens({ lang, ui, disk, story, report }) {
  const visit = (value, where) => {
    if (typeof value === 'string') checkTokens(value, where, report);
    else if (Array.isArray(value)) value.forEach((v) => visit(v, where));
    else if (value && typeof value === 'object') Object.values(value).forEach((v) => visit(v, where));
  };
  visit(ui, `content/${lang}/ui.yaml`);
  for (const [name, value] of Object.entries(story)) visit(value, `content/${lang}/story/${name}.yaml`);
  for (const node of Object.values(disk)) {
    if (node.type === 'file' && (node.text || node.html)) visit(node.text ?? node.html, `content/${lang}/disk/${node.path}`);
    if (node.type === 'file' && node.locked) visit(node.locked, `content/${lang}/disk/${node.path} (locked)`);
  }
}

function checkTokens(text, where, report) {
  const re = /\{\s*(player|friend)\b([^}]*)\}/gi;
  let m;
  while ((m = re.exec(text))) {
    const rest = m[2].trim();
    if (rest.startsWith('.')) {
      const key = rest.slice(1).trim().toLowerCase();
      if (!TOKEN_KEYS.includes(key)) {
        report('error', where, `"${m[0]}" is not a known token. Known: ${TOKEN_KEYS.map((k) => `{${m[1]}.${k}}`).join(', ')}.`);
      }
    } else if (rest.startsWith(':')) {
      const parts = rest.slice(1).split('|');
      if (parts.length !== 3) {
        report('error', where, `"${m[0]}" must have exactly 3 versions separated by "|": she | he | they (it has ${parts.length}).`);
      }
    } else {
      report('error', where, `"${m[0]}" is not understood. Use {${m[1]}.name}, {${m[1]}.they}, … or {${m[1]}: she version | he version | they version}.`);
    }
  }
}

/**
 * captchas.yaml: each one has 9 text "tiles", or an "image" in customization/captchas/ that the
 * game cuts into the 9 squares. "dialogue" must be an entry of dialogue.yaml.
 */
function checkCaptchas(captchas, dialogue, where, report) {
  if (!Array.isArray(captchas)) return;
  for (const c of captchas) {
    const here = `${where} → "${c?.id ?? '?'}"`;
    if (c?.image !== undefined) {
      checkFlashbackImage(c.image, here, report, CAPTCHA_DIR, 'image: goya.jpg');
      if (c.tiles !== undefined) report('warning', here, 'It has both "image" and "tiles": the image is shown and the tiles are not.');
    } else if (!Array.isArray(c?.tiles) || c.tiles.length !== 9) {
      report('error', here, 'A captcha needs 9 "tiles", or an "image" in customization/captchas/ that is cut into 9 squares.');
    }
    if (c?.dialogue !== undefined && !dialogue[c.dialogue]) report('error', here, `"dialogue" is "${c.dialogue}", which is not an entry in dialogue.yaml.`);
  }
}

/** "image:" in dialogue.yaml: the name of an image in customization/flashbacks/ (or in another folder of customization/). */
function checkFlashbackImage(image, where, report, folder = FLASHBACK_DIR, example = 'image: will_flashback.jpg') {
  const dir = path.join(CUSTOM_DIR, folder);
  const available = existsSync(dir) ? readdirSync(dir).filter((f) => IMAGE_FILE.test(f)) : [];
  const list = available.length ? `Images there now: ${available.join(', ')}.` : 'There are no images there yet.';
  const name = typeof image === 'string' ? image.trim() : '';
  if (!name || name.includes('/') || name.includes('\\')) {
    report('error', where, `"image" must be just the name of an image in customization/${folder}/, e.g. "${example}". ${list}`);
  } else if (!IMAGE_FILE.test(name)) {
    report('error', where, `"image" is "${name}", which is not a .jpg, .png, .webp or .svg image.`);
  } else if (!available.includes(name)) {
    report('error', where, `"image" is "${name}", but there is no such file in customization/${folder}/ (capital letters count). ${list}`);
  }
}

/**
 * "play_minigame: <id>": customization/fnf/<id>.chart.json must exist and be valid JSON, with its mp3,
 * some notes, and (optional) an excerpt "from" … "until" in seconds that has notes in it.
 */
function checkChart(id, where, report) {
  const file = `${CHART_DIR}/${id}.chart.json`;
  if (typeof id !== 'string' || !id || !existsSync(path.join(CUSTOM_DIR, file))) {
    report('error', where, `"play_minigame" points to "${id}", but customization/${file} does not exist.`);
    return;
  }
  let chart;
  try {
    chart = JSON.parse(readFileSync(path.join(CUSTOM_DIR, file), 'utf8'));
  } catch (err) {
    report('error', `customization/${file}`, `This is not valid JSON: ${err.message}`);
    return;
  }
  const here = `customization/${file}`;
  const audio = chart.audio ?? `${CHART_DIR}/${id}.mp3`;
  if (!existsSync(path.join(CUSTOM_DIR, audio))) report('error', here, `"audio" is "${audio}", but that file does not exist in customization/ (capital letters count).`);
  const notes = (Array.isArray(chart.notes) ? chart.notes : []).filter((n) => Number.isFinite(n?.t) && [0, 1, 2, 3].includes(n?.lane));
  if (!notes.length) report('error', here, '"notes" needs at least one note, e.g. { "t": 1.5, "lane": 0 } (t in seconds, lane 0–3).');
  const { from, until } = chart;
  if (from === undefined && until === undefined) return;
  if (!Number.isFinite(from) || !Number.isFinite(until) || from < 0 || until <= from) {
    report('error', here, '"from" and "until" (the part of the song that is played) must both be numbers of seconds, with "until" after "from".');
  } else if (Number.isFinite(chart.duration) && until > chart.duration) {
    report('error', here, `"until" is ${until} s, but the song lasts ${chart.duration} s ("duration").`);
  } else if (!notes.some((n) => n.t >= from && n.t < until)) {
    report('error', here, `There are no notes between "from" (${from} s) and "until" (${until} s).`);
  }
}

function checkSettings(s, report) {
  const where = 'content/settings.yaml';
  if (!Array.isArray(s.categories)) report('error', where, '"categories" must be a list, e.g. [photos, chats, diary].');
  if (typeof s.idle_seconds !== 'number') report('error', where, '"idle_seconds" must be a number.');
}

function checkTheme(theme, report) {
  const where = 'customization/theme.yaml';
  const entries = (group) => Object.entries(theme[group] ?? {}).map(([k, v]) => [`${group} → ${k}`, v]);
  const files = { otto_logo: theme.otto_logo, ...Object.fromEntries([...entries('icons'), ...entries('portraits').flatMap(([k, v]) => (v && typeof v === 'object' ? Object.entries(v).map(([m, f]) => [`${k} → ${m}`, f]) : [[k, v]]))]) };
  for (const [key, file] of Object.entries(files)) {
    if (!file) report('error', where, `"${key}" is empty.`);
    else if (!existsSync(path.join(CUSTOM_DIR, file))) report('error', where, `"${key}" points to "${file}", but that file does not exist in customization/.`);
  }
  for (const needed of ['folder', 'text', 'document', 'image', 'audio', 'video', 'unsupported', 'computer', 'power']) {
    if (!theme.icons?.[needed]) report('error', where, `"icons" needs an entry for "${needed}".`);
  }
  if (!theme.portraits?.silhouette) report('error', where, '"portraits" needs a "silhouette" (shown in flashbacks when there is no portrait for the friend\'s pronouns).');
  for (const key of Object.keys(theme.portraits ?? {})) {
    if (!['she', 'he', 'they', 'silhouette'].includes(key)) report('warning', where, `"portraits → ${key}" is not used. Use she, he, they or silhouette.`);
  }
}

/** A "locked:" block: { code (one or a list), prompt, hint }. */
function readLock(raw, where, report) {
  if (!raw || typeof raw !== 'object') {
    report('error', where, '"locked" must look like "locked: { code: \"…\", prompt: \"…\", hint: \"…\" }".');
    return null;
  }
  const codes = (Array.isArray(raw.code) ? raw.code : [raw.code]).filter((c) => c !== undefined && c !== null).map(String);
  if (codes.length === 0) report('error', where, 'It has no "code" (the answer). Use one, or a list: code: ["1406", "14/06"].');
  for (const code of codes) {
    if (!normaliseCode(code)) report('error', where, `The code "${code}" has no letters or numbers. Spaces, accents, punctuation and capitals are ignored when the player types it.`);
  }
  if (!raw.prompt) report('error', where, 'It has no "prompt" (what the password box says, e.g. "My favourite album!").');
  if (!raw.hint) report('warning', where, 'It has no "hint" (the thought shown after 2 wrong attempts).');
  return { codes, prompt: String(raw.prompt ?? ''), hint: raw.hint ? String(raw.hint) : null };
}

/** The same rule as the game (normaliseCode in src/engine/text.ts): case, accents, spaces and punctuation don't count. */
function normaliseCode(s) {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** The lock screen: a "lockscreen:" block in one objective (the "unlock_laptop" one); its photo is in customization/. */
function readLockscreen(objectives, disk, where, report) {
  const holders = Object.values(objectives).filter((o) => o.lockscreen !== undefined);
  if (holders.length === 0) {
    report('warning', where, 'No objective has a "lockscreen:" block, so the laptop starts unlocked.');
    return null;
  }
  if (holders.length > 1) report('error', where, `Only one objective may have a "lockscreen:" block (found in: ${holders.map((o) => o.id).join(', ')}).`);
  const holder = holders[0];
  const raw = holder.lockscreen;
  for (const o of holders) delete o.lockscreen;
  const here = `${where} → "${holder.id}" → lockscreen`;
  const lock = readLock(raw, here, report);
  if (!lock) return null;
  const file = typeof raw.photo === 'string' ? raw.photo : '';
  if (!IMAGE_FILE.test(file) || !existsSync(path.join(CUSTOM_DIR, file))) {
    report('error', here, `"photo" must be an image in the customization/ folder, e.g. "lockscreen.jpg" (found: "${file}").`);
  }
  const position = raw.photo_position === undefined ? 'center' : String(raw.photo_position).trim();
  if (!/^[\w\s.%-]+$/.test(position)) {
    report('error', here, `"photo_position" must look like "center", "right" or "94% 50%" (found: "${position}").`);
  }
  return { photo: customUrl(file), photo_position: position, ...lock };
}

// ─── helpers ────────────────────────────────────────────────────────────────

async function readYaml(file, report) {
  const where = path.relative(ROOT, file).split(path.sep).join('/');
  let text;
  try {
    text = stripBom(await fs.readFile(file, 'utf8'));
  } catch {
    report('error', where, 'This file is missing.');
    return null;
  }
  try {
    return parseYaml(text);
  } catch (err) {
    const line = err.mark ? `Line ${err.mark.line + 1}: ` : '';
    report('error', where, `${line}the file could not be read (${err.reason ?? err.message}). Check the indentation and that text containing ":" is inside quotes.`);
    return null;
  }
}

function asList(value, where, report) {
  if (value == null) return [];
  if (!Array.isArray(value)) {
    report('error', where, 'This file must be a list: every item starts with "- ".');
    return [];
  }
  return value;
}

function toMap(list, where, report) {
  const map = {};
  for (const item of list) {
    if (!item?.id) {
      report('error', where, 'An item has no "id".');
      continue;
    }
    if (map[item.id]) report('error', where, `The id "${item.id}" is used twice.`);
    map[item.id] = item;
  }
  return map;
}

/** The URL the game loads a customization/ file from. */
function customUrl(file) {
  return `generated/customization/${file.split('/').map(encodeURIComponent).join('/')}`;
}

function join(dir, name) {
  return dir ? `${dir}/${name}` : name;
}

function stripBom(text) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function printReport(problems) {
  const errors = problems.filter((p) => p.level === 'error');
  const warnings = problems.filter((p) => p.level === 'warning');
  for (const p of [...errors, ...warnings]) {
    console.log(`${p.level === 'error' ? 'ERROR  ' : 'WARNING'}  ${p.where}\n         ${p.message}`);
  }
  if (problems.length === 0) console.log('Content check: no problems found.');
  else console.log(`Content check: ${errors.length} error(s), ${warnings.length} warning(s).`);
}

// ─── a small Markdown converter for the "PDF" documents ─────────────────────
// Supports: # headings, paragraphs, **bold**, *italic*, - lists, 1. lists, > quotes, --- lines.

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function inline(s) {
  return escapeHtml(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<em>$2</em>');
}

export function markdownToHtml(src) {
  const out = [];
  let paragraph = [];
  let list = null;
  const flush = () => {
    if (paragraph.length) out.push(`<p>${paragraph.map(inline).join('<br>')}</p>`);
    paragraph = [];
  };
  const closeList = () => {
    if (list) out.push(`</${list}>`);
    list = null;
  };
  const openList = (type) => {
    if (list !== type) {
      closeList();
      out.push(`<${type}>`);
      list = type;
    }
  };

  for (const raw of src.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    let m;
    if (!line.trim()) {
      flush();
      closeList();
    } else if ((m = line.match(/^(#{1,3})\s+(.*)$/))) {
      flush();
      closeList();
      out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`);
    } else if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      flush();
      closeList();
      out.push('<hr>');
    } else if ((m = line.match(/^\s*[-*]\s+(.*)$/))) {
      flush();
      openList('ul');
      out.push(`<li>${inline(m[1])}</li>`);
    } else if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
      flush();
      openList('ol');
      out.push(`<li>${inline(m[1])}</li>`);
    } else if ((m = line.match(/^>\s?(.*)$/))) {
      flush();
      closeList();
      out.push(`<blockquote>${inline(m[1])}</blockquote>`);
    } else {
      closeList();
      paragraph.push(line.trim());
    }
  }
  flush();
  closeList();
  return out.join('\n');
}
