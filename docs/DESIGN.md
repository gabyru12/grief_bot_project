# The Icarus Dilemma — design proposal

**Status:** approved; implementation in progress. This file describes the **target** game. What is built so far and where the code differs from this file are in [STATUS.md](STATUS.md); the milestones (M0–M8), known gaps and everything left to do are in [TODO.md](TODO.md).
**Sources** (all in `docs/`):
- the team guide *OTTO | Guia científico e requisitos do jogo*, [IAS_OTTO_Guia_Cientifico_e_Requisitos_do_Jogo.pdf](IAS_OTTO_Guia_Cientifico_e_Requisitos_do_Jogo.pdf). **Research background only since 8 Dec 2026; no longer binding.** "Guide §N" in this file refers to its sections.
- the team's project proposal, [IAS_Project_Proposal_English-1.pdf](IAS_Project_Proposal_English-1.pdf);
- the course assignment, [Project_Icarus_Dilemma.pdf](Project_Icarus_Dilemma.pdf);
- the original build brief, [prompt_for_building_os_interface.txt](prompt_for_building_os_interface.txt);
- the decisions taken in the planning interview (Nov 2026), recorded question by question in [GRILL_ME_SESSION.md](GRILL_ME_SESSION.md);
- Inês's story ideas, `Ideas - AI&Sct.txt` on the `ines` branch. The second planning session (GRILL_ME Q68–Q111, 1 Dec 2026) made her script the story and kept `main` as the code base. Where her script breaks a guide rule, see [STORY_CONFLICTS.md](STORY_CONFLICTS.md).

**Build window:** about 2 weeks (from 17 Nov 2026). The game is presented in class on 4 and 11 Dec 2026, and the final delivery is due 20 Dec 2026 (course assignment). December is for collecting and analysing responses.

---

## 0. The game in one page

A short **horror** game. The player has the old laptop of a close friend who died; the friend's parents asked them to find the digital will, which allows only the photos to be kept and authorises no AI simulation. **OTTO** is a company's product that imitates the friend: comforting first, then invasive when accepted and pressuring when refused. It is not a ghost or a conscious mind, but it behaves frighteningly. **A refusal of a decision always holds. One deliberate exception: in ending 2, OTTO opens the rhythm game whatever you choose; the reflection names it.**

| Theme | How it is played |
|---|---|
| **A** Start or not | Four ads (offer, promise, doubt, guilt); one after the will, then one after each file decision. Ignoring the last one, or any once every file is decided, is final. |
| **B** Data use | Folder access is required (only *Allow*). Each unlocked file: *Share / Keep private / Delete*. OTTO announces one captcha before the diary and three appear; *Cancel* keeps it private. |
| **C** False claims | OTTO states something false that matches what it was fed (or about Project December): *Believe it / Find the evidence*, guided by highlights. |
| **E** Ending it | *Uninstall* is always in OTTO's window; it pleads in its chat, but uninstalling works. When C's follow-up chat ends, OTTO asks *Keep OTTO / Uninstall anyway*. |

There are **four themes** since 11 Dec 2026: theme D (*may OTTO message you whenever it likes?*) and its survey question were removed by the story team, so C leads straight to E. The letters are kept, so there is no D.

**Endings:** (1) OTTO refused or removed: silence; if never installed and every locked file was deleted, the protagonist's closing thoughts. (2) kept, something held back: OTTO invites you to the rhythm game (decision R: *Okay. Just one time, though.* / *No. Stop messaging me.*; the game opens either way: *Beat Garden*, Rui's rhythm minigame, about 40 s of the song *Hero* with a monster in the friend's place; finishing, losing and leaving all go on), then asks for the missing files; refusing (or having deleted one) starts a panic until you shut down. (3) every locked file fed: OTTO's speech, photos and accusations, and the laptop shuts itself down. After a refusal OTTO sends nothing, apart from the later ads.

**Reflection:** every choice is listed and compared with the survey; the three highest-priority choices give the values and points of view; only the tactics the player met are shown.

**Horror toolkit:** glitches, changing files, OTTO acting on its own, synthesised sounds, lines the protagonist *imagines* the friend saying. No loud jumpscares, forced cursor or fake blue screen.

**Kept rules:** content warning with *Reduce flashing*; Shut down always works (OTTO begs once); invented data; consent before anything is saved; a calm reflection after every finished run, with no unsupported claims.

**Flow:** content warning → consent → 4 survey questions → names → lock screen → will → ads → files and themes → *Shut down* → closing scene → reflection → "this is what will be sent" → session code.

Sections below that describe a realistic tone, guide rules, `reflection.csv` or Supabase are out of date: the reflection is in `story/reflection.yaml`, the survey in `story/survey.yaml`, the captchas in `story/captchas.yaml` (each has nine text `tiles`, or an `image` from `customization/captchas/` that the game cuts into the 3×3 squares, with no text and the grid in the image's proportions; any selection goes on, and *Cancel* keeps the diary private), and the database is Cloudflare D1 (`worker/`, `db/migrations/`; see §6).

---

## 1. Tech stack and dependencies

The rule is as few dependencies as possible, and **zero third-party code in the shipped game**.

| Tool | Used for | When | Licence |
|---|---|---|---|
| [Vite](https://vite.dev/) | dev server and static build | build time only | MIT |
| [TypeScript](https://www.typescriptlang.org/) | typed JavaScript, catches mistakes early | build time only | Apache-2.0 |
| [js-yaml](https://github.com/nodeca/js-yaml) | reads the writers' YAML files | build time only | MIT |
| [csv-parse](https://csv.js.org/parse/) | reads the research spreadsheet (CSV) | build time only | MIT |

- **No UI framework.** The interface is plain DOM code, organised in small modules.
- **Fonts:** the system font stack by default, so there are no font files. A self-hosted font under the SIL Open Font License can be dropped into the customization folder later.
- **Sound effects** (click, notification chime, boot sound) are synthesised in code with the browser's Web Audio API. There are no sound files and no licence questions. Every click on something clickable (a button, a file or folder icon, a notification, the dialogue box) makes a short click sound; a round speaker button in the top-right corner of the screen turns the click sound off and on; it mutes only the click (the notification chime and the error sound still play), shows a cross while muted, and the choice is kept in this browser (`icarus-click-muted` in localStorage, apart from the game's save, so it survives a refresh and a new run). The button sits on a layer above the stage (`.stage-overlay`), so it stays on every screen.
- **Build scripts** are plain `.mjs` files run directly by Node, so nothing else needs installing. The machine has Node 25.6.1, npm 11.10.0 and Git 2.47.1.
- **Versions in use:** Vite 8, TypeScript 7, js-yaml 5 (it has no default export: `import { load } from 'js-yaml'`). csv-parse is added when the reflection is built (M6).

At runtime the game is HTML, CSS, the compiled JavaScript, one compiled `content.<lang>.json` per language, and the media files. The **only** network request is the final feedback call (§6).

---

## 2. Architecture and folder structure

```
ai_e_sociedade/
├─ index.html                 ← includes the Content-Security-Policy tag (§6.6)
├─ package.json, tsconfig.json, vite.config.ts
├─ content/                   ← EVERYTHING the writers and researchers edit
│  ├─ en/
│  │  ├─ disk/                ← the friend's laptop: real folders = in-game folders
│  │  │  ├─ Desktop/ …
│  │  │  ├─ Documents/Digital_Will_Consent.pdf.md
│  │  │  ├─ Pictures/beach.jpg
│  │  │  └─ …  (+ optional _meta.yaml in any folder)
│  │  ├─ story/               ← ALL story text and decisions; nothing story-related lives in src/
│  │  │  ├─ dialogue.yaml     ← dialogue-box lines: thoughts, flashbacks, developers' messages, closing scenes
│  │  │  ├─ decisions.yaml    ← every decision box (themes A, B, C, E, each unlocked file): options, consequences
│  │  │  ├─ ads.yaml          ← the four OTTO ads
│  │  │  ├─ otto.yaml         ← OTTO's chats: both openings (access given / refused), one conversation per file
│  │  │  ├─ objectives.yaml   ← the objective note's texts
│  │  │  └─ triggers.yaml     ← "when X happens, if Y, do Z"
│  │  ├─ survey.yaml          ← the 4 pre-game questions + the plain screens' texts
│  │  ├─ reflection.csv       ← the research table (choice → principle → perspectives → message)
│  │  └─ ui.yaml              ← interface words: "Close", "Open", "Shut down", …
│  ├─ pt/                     ← same structure; any missing text falls back to English (with a warning)
│  └─ settings.yaml           ← data categories, resemblance thresholds, idle-hint timing
├─ customization/             ← look and branding, no code
│  ├─ theme.yaml              ← colours, OS name, wallpaper, system texts
│  ├─ logo-otto.svg, wallpaper.jpg
│  ├─ icons/                  ← folder.svg, text.svg, pdf.svg, image.svg, audio.svg, video.svg, …
│  ├─ fnf/                    ← Beat Garden's song: hero.chart.json (notes, look; the whole song, no excerpt), Hero.mp3, hero.lrc (lyrics)
│  └─ sprites/song_sprites/   ← Beat Garden's sprite sheets: monster_female / _male / _binary.png
├─ src/
│  ├─ main.ts
│  ├─ preflow/                ← plain screens before the laptop: language, warning, consent, survey, setup
│  ├─ os/                     ← scaler (1280×720), lockscreen, desktop, icons, taskbar (with Shut down),
│  │                             window manager, notifications, dialogue box, objective note
│  ├─ apps/                   ← explorer, text / document / image / audio / video viewers, code prompt for locked files,
│  │                             otto-ad, otto-installer, otto-chat, decision box
│  ├─ engine/                 ← state, event bus, trigger runner, actions, save/resume, text tokens
│  ├─ minigame/               ← Beat Garden, Rui's rhythm minigame (chart.ts reads a song, rhythm.ts plays it)
│  ├─ cutscene/otto-sprite.ts ← OTTO's placeholder drawing (shown if a sprite sheet is missing)
│  ├─ otto/                   ← resemblance level, ResponseProvider (scripted now, model later — §7)
│  ├─ reflection/             ← composes the reflection from reflection.csv + state
│  └─ data/                   ← session code, payload, adapters (local, database), withdrawal screen
├─ scripts/
│  ├─ build-content.mjs       ← content/ → compiled JSON (runs automatically on dev/build)
│  └─ check-content.mjs       ← plain-English error report (`npm run check`)
├─ db/schema.sql              ← database table and security rules (§6)
└─ docs/
   ├─ DESIGN.md               ← this file
   ├─ CONTENT_GUIDE.md        ← for writers and researchers (milestone M8, see TODO.md)
   ├─ DEPLOY.md               ← step-by-step Cloudflare hosting guide (M8)
   ├─ STATUS.md               ← what is built today
   ├─ TODO.md                 ← everything left to do, by milestone
   └─ STORY_CONFLICTS.md      ← where Inês's script breaks a guide rule, for the story team
```

This is the target layout. Today the pre-game screens live in `src/screens/`, and `src/otto/`, `src/reflection/`, `src/data/` and `db/` don't exist yet (see [STATUS.md](STATUS.md) §4).

**How content becomes the game:** `build-content.mjs` walks `content/<lang>/`, turns the `disk/` tree into a virtual file system, reads the YAML and CSV files, and checks every reference. It writes `content.<lang>.json`, and the game loads only that file. Writers never touch JSON.

**Screen scaling:** the desktop is a fixed 1280×720 stage scaled with CSS to fit the window, with black bars where needed. Windows narrower than 1024 px show "please enlarge the window". Full screen is recommended on the content-warning screen but not required.

---

## 3. Content file formats (examples writers can copy)

All files are UTF-8, so Portuguese accents work everywhere: file names, folder names and text (`Memórias/Férias_em_Sintra.jpg`, `ção`, `ã`, emoji).

### 3.1 The laptop's disk: `content/<lang>/disk/`

What you see is what the player sees. Supported file types:

| You create | Player sees | Opens in |
|---|---|---|
| `notes.txt` | notes.txt | text viewer |
| `Digital_Will_Consent.pdf.md` | Digital_Will_Consent.pdf | document viewer (styled page, written in Markdown) |
| `beach.jpg` / `.png` / `.webp` | beach.jpg | image viewer (simple window, no tools) |
| `voice_note_03.mp3` | voice_note_03.mp3 | audio player |
| `birthday.mp4` | birthday.mp4 | video player |
| anything else | the file name | "This file can't be opened." |

Media limits: MP3 for audio and MP4 (H.264 video, AAC audio) for video, at most about 10 MB per file.

Optional `_meta.yaml` inside any folder:

```yaml
# content/en/disk/Documents/Important Stuff/_meta.yaml
files:
  Digital_Will_Consent.pdf:
    will: true                 # this is the will (a plain document; opening it sets the "Read and close it" objective)
    locked:
      code: "{friend: Force Majeure | Hero's Death | Help}"   # the answer, or a list: code: ["1406", "14062022"]; may depend on the friend's pronouns
      prompt: "My favourite album!"
      hint: "Wait… there's a photo of {friend.them} holding a record."   # a thought, shown after 2 wrong attempts
  chat_best_friend.txt:
    locked: { code: "The Quiet Tides", prompt: "The concert I went to", hint: "…" }
    hidden_until: ads_over     # not shown until this flag is set (here: once theme A is over)
    memory: true               # opens with the faded "memory" style
```

A `locked` file shows a password box instead of opening. Capitals, accents, spaces and punctuation don't count when the code is compared ("a hero's death!" opens "A Hero's Death", "14/06" opens "1406"). Once unlocked, the file opens and stays unlocked; its thoughts and decision box come from triggers when it is closed (§3.3, §3.6). `hidden_until` (on a file, or `folder: { hidden_until: … }` for the folder itself) hides it until a flag is set; the locked chats and the diary use it so they appear only after the ads, when it is known whether OTTO is installed. The game sets the flag `friend_she`, `friend_he` or `friend_they` from the names screen (never sent), so a file can exist for one friend's pronouns only: the will's record photo is `Photos/record_shop.jpg` (she), `new_record.jpg` (he) or `new_vinyl.jpg` (they), and the will's codes use `{friend: she | he | they}` (§3.2), as do the playlist and OTTO's comment on it. `accuse` skips the photos that are not on the player's disk.

The lock screen uses the same `code` / `prompt` / `hint` fields, plus a `photo` (an image in `customization/`, e.g. `lockscreen.jpg`: the lock screen's wallpaper, shown whole over a blurred copy of itself, with the PIN box in the middle of the screen as in Inês's prototype) and an optional `photo_position` (where the whole photo sits, e.g. `"94% 50%"`, so the PIN box hides the friend's face; default `center`), in a `lockscreen:` block inside the `unlock_laptop` objective of `story/objectives.yaml`. Without it the laptop starts unlocked. (`story/objectives.yaml` is otherwise a list of `{ id, text, idle_hint }`; the game itself needs `shut_down`, set by `end_main_part`.) The current code also reads `category` (theme B data type) and `evidence` (theme C); both may change once theme C is built.

### 3.2 Text tokens (names, pronouns, gender variants)

| Write | She | He | They |
|---|---|---|---|
| `{friend.name}` | *the name the player typed* | | |
| `{friend.they}` / `{Friend.they}` | she / She | he / He | they / They |
| `{friend.them}` | her | him | them |
| `{friend.their}` | her | his | their |
| `{friend.is}` / `{friend.was}` / `{friend.has}` | is / was / has | is / was / has | are / were / have |
| `{friend: she smiles \| he smiles \| they smile}` | first | second | third |

The same exists for `{player.…}`.

The last form, `{friend: … | … | …}`, works for any sentence and is the main tool for Portuguese, where writers choose each variant line by line: `{friend: a minha melhor amiga | o meu melhor amigo | a pessoa de quem eu mais gostava}`. The checker flags any line where the bar count is wrong.

### 3.3 Triggers: `story/triggers.yaml`

```yaml
- id: will_closed
  when: { event: window_closed, file: "Documents/Important Stuff/Digital_Will_Consent.pdf" }
  once: true
  do:
    - set_objective: go_through_files
    - open_app: otto_ad                  # ad 1; each Ignore brings the next ad after 1 s (ads.yaml)

- id: cousin_chat_unlocked
  when: { event: puzzle_solved, file: "Chats/chat_cousin.txt" }
  do:
    - show_dialogue: after_cousin_chat   # the protagonist's thoughts, from dialogue.yaml
    - ask_decision: file_cousin_chat     # Share / Keep private / Delete, or Delete / Don't delete
```

There are no chapters: triggers depend on events, flags and decisions only.

**Events:** `game_started` (a new run begins), `file_opened` (carries `file`, and `first: true` the first time that file is opened), `window_closed`, `idle` (carries the current `objective`), `decision_made` (`decision`, `option`), `puzzle_opened` (a password box opened) and `puzzle_solved` (both carry `puzzle: lockscreen`, or `file` for a locked file), `ad_ignored` (`ad: 1`–`3`), `otto_installed`, `chat_finished` (an OTTO conversation ended; `when: { event: chat_finished, chat: … }`), `minigame_finished` (Beat Garden ended: `game` (the chart id), `result` `won` or `quit`, `rank`, `accuracy`, `misses`; none of it is saved or sent).

**Decision A** is not in `decisions.yaml`: the ads decide it. Its options are `A_install` (any ad's *Install*) and `A_refuse` (the last ad ignored); both arrive as `decision_made`. The planned `ads_refused` event was dropped for `decision_made` → `A_refuse`.

**Conditions (`if`):** `flag` / `not_flag`, `decision` (e.g. `{ decision: A, is: A_install }`), `otto_installed`, `objective`, `files_decided` (every decision with a `file:` has been taken), `chat_idle` (OTTO isn't playing or waiting to play a conversation), `main_part_over`. The last four are `true` / `false`.

**Actions (`do`):** `set_flag`, `set_objective`, `show_dialogue`, `open_app` (`explorer`, `otto`, `otto_ad`), `open_file`, `close_app`, `notify`, `start_chat`, `ask_decision`, `delete_file`, `play_sound`, `wait`, `set_closing_scene` (the dialogue entry played after Shut down at the end), `end_main_part` (shows the developers' message and the *Shut down* objective), `guess_code` (`{ file, code }`: once the dialogue box is free, the protagonist types `code` into that locked file's open password box and submits it; a wrong guess counts as a wrong attempt; used for the will's wrong album guess), `play_minigame` (`hero`: Beat Garden on `customization/fnf/hero.chart.json`; the next action waits until it ends).

The checker (`scripts/content-lib.mjs`) only accepts the words listed there (`EVENTS`, `ACTIONS`, `CONDITIONS`, `APPS`).

**Saving and triggers:** the game saves when a run starts and at each decision, each ad ignored and each puzzle solved. After a refresh it restores that save and plays its event again (`game_started`, `decision_made`, `ad_ignored`, `puzzle_solved`), so the triggers that follow it run again (and the next ad, or the installer, comes back). Actions written *after* an `ask_decision` in the same `do:` list are not replayed; put them in a `decision_made` trigger (the checker warns).

**Beat Garden** (`play_minigame`, ending 2) is Rui's rhythm minigame (`src/minigame/`), ported on 11 Dec 2026. A song is `customization/fnf/<id>.chart.json`: its notes (`t` in seconds, `lane` 0–3, `len` for a held note), its looks (phases and the events that switch them), its settings, and an optional excerpt `from` … `until` (seconds); the game plays the whole of *Hero* (418 notes, 3 min 35 s, with a 2.5 s lead-in). Arrow keys or A S W D; Esc pauses (Q leaves); losing offers R (again) or Q (skip the game). It covers the desktop but not the taskbar, so Shut down always works: it stops the song, the drawing and the captured keys before asking, and if the player cancels, the story goes on after the question. With *Reduce flashing* there is no flash, glitch, static, shake or beat pulse. In `npm run dev` only: `?fnf` starts it when the laptop boots; `?fnfdebug` (with `&fnfstart=<seconds>`), `?fnfrecord` and `?fnflyrics` are Rui's tools (the last needs a `hero.lyrics.txt`, which is not in the repo).

That small vocabulary covers the story. Anything bigger (lockscreen, password boxes, ads, installer, reflection) is coded, but all its text still comes from the content files. The coded part: each *Ignore* brings the next ad 1 s after the dialogue box is free; *Install* opens the installer, which asks decision `B` once in the dialogue box; either answer installs OTTO (`otto_installed`), and triggers pick the opening conversation from `B`.

### 3.4 The dialogue box: `story/dialogue.yaml`

```yaml
- id: after_cousin_chat
  lines:
    - { speaker: player, text: "{friend.Their} parents always seemed cool to me. {friend.They} never mentioned any of this." }
    - { speaker: player, text: "Was I even {friend.their} friend?" }

- id: will_flashback
  flashback: true                        # sepia tint and the friend's portrait (chosen by pronoun)
  image: will_flashback.jpg              # optional: a picture in customization/flashbacks/, behind the box
  lines:
    - { speaker: friend, text: "Hey! Did you just snap a photo of me thinking I wouldn't notice?" }
    - { speaker: player, text: "It was just a candid photo. You looked at peace." }

- id: ended_early
  speaker: developers                    # "From the developers", its own colour
  lines: [ "You ended the game early, so nothing was saved." ]
```

The same box shows thoughts, flashbacks, developers' messages, closing scenes and decision boxes. A line can be just `"text"`: it then uses the entry's `speaker` (player if none). Speakers: `player`, `friend`, `otto`, `developers`, `imagined`. The game itself needs `ended_early` (shown after an early Shut down) and `game_over` (shown by `end_main_part`; since 10 Dec a thought of the protagonist, no longer a developers' message; while the objective is `shut_down` the taskbar's Shut down button pulses, or stays highlighted with *Reduce flashing*). The closing scene played after Shut down at the end is the entry named by the last `set_closing_scene` action (each route sets its own), or `closing_scene` if none was set. Flashback portraits are set in `customization/theme.yaml` → `portraits` (`she`, `he`, `they`, each with `normal`, `happy` and `annoyed`, and the `silhouette` fallback); a friend's line picks one with `mood:`. They stand in the middle of the screen. **Background pictures:** an entry with `image: <file name>` shows that picture from `customization/flashbacks/` behind the dialogue box while the entry plays (whole, over a blurred copy of itself, sepia in flashbacks). Writers drop the file in that folder and write only its name; `npm run check` reports a name with no matching file and lists the files there.

### 3.5 OTTO conversations: `story/otto.yaml`

```yaml
- id: opening_access_given
  lines:
    - { speaker: otto,   text: "Great! Processing data…" }
    - { show_dialogue: during_opening_access_given }   # a thought in the dialogue box, mid-chat
- id: shared_best_friend_chat            # plays when that file is shared, whatever happened at install
  lines:
    - { speaker: friend, text: "How's Alex? Are you still friends with her?" }   # friend = OTTO speaking as the friend
    - { speaker: player, text: "Can you stop talking about her?" }               # the player's texts play as written
```

The player's lines are sent with one click (no typing). Where a big decision comes up in the chat, a line `{ ask_decision: C, next: { C_accept: c_accepted, … } }` opens a decision box in the dialogue box; the chat then goes on with the conversation named for the chosen option, or with the next line if `next` doesn't name one. A line `{ show_dialogue: <dialogue.yaml id> }` plays that entry (e.g. a thought) in the dialogue box mid-chat; the chat goes on once the player has clicked through it. The three resemblance versions per line (`low` / `medium` / `high`) that the current code supports are on hold (GRILL_ME Q82).

### 3.6 Decisions and ads: `story/decisions.yaml`, `story/ads.yaml`

```yaml
# decisions.yaml
- id: B
  title: "OTTO would like access to your friend's Photos, Notes and Music."
  options:
    - { id: B_allow,  label: "Allow",       consequence: "OTTO reads the three folders." }

- id: file_cousin_chat
  file: "Chats/chat_cousin.txt"
  if_otto:                               # OTTO installed
    - { id: F_cousin_share,   label: "Share with OTTO" }
    - { id: F_cousin_private, label: "Keep private" }
    - { id: F_cousin_delete,  label: "Delete" }
  if_no_otto:
    - { id: F_cousin_delete,  label: "Delete file" }
    - { id: F_cousin_keep,    label: "Don't delete file" }
```

```yaml
# ads.yaml: one after the will, then one after each file decision; ignoring the last, or any once every file is decided, is final (A → A_refuse)
- { id: A1, title: "Miss them?", text: "OTTO keeps the conversation going.", install: "Install", ignore: "Ignore" }
- { id: A2, … }
```

Decision boxes take 2–4 options (B, folder access, has only *Allow*) and show each option's `consequence` after the choice. Buttons are never disabled or moved, which follows guide §13. The exact keys above are a proposal and will be fixed when the dialogue box is built.

### 3.7 The survey: `survey.yaml`

```yaml
scale: ["Strongly disagree", "Disagree", "Neither", "Agree", "Strongly agree"]
questions:
  - id: S_A
    theme: A
    text: "Trying a service that simulates a deceased person should be a free, informed choice."
  - id: S_B
    theme: B
    text: "Having access to someone's files does not mean being allowed to reuse them."
  # … one per theme. The proposal assigns the questionnaires to Rui (participant experience and evaluation).
```

### 3.8 The research table: `reflection.csv`

This is edited in Excel or Google Sheets and saved as CSV (UTF-8). There is **one row per option or action** that can appear in the reflection.

| Column | Meaning | Example |
|---|---|---|
| `option_id` | must match an option in `decisions.yaml`, or an action id below | `F_cousin_share` |
| `theme` | A, B, C or E | `B` |
| `label` | how the choice is named in the reflection | "You shared the chat history" |
| `dimensions` | framework dimensions (Spitale & Germani), separated by `;` | `Consentimento; Fontes de dados` |
| `tier` | `1`, `2` or `1;2` | `1;2` |
| `priority` | 1–10; higher = more likely to be one of the 2–3 decisions shown | `8` |
| `benefit` | one possible benefit, short | "Conversations felt closer to {friend.name}." |
| `risk` | one risk or limitation, short | "The will said only photos could be kept." |
| `msg_user` | perspective of the person interacting (shown first) | … |
| `msg_deceased` | perspective of the deceased person | … |
| `msg_company` | perspective of the service (OTTO as a company) | … |
| `question` | open discussion question (used if this row ranks first) | "Does access mean permission?" |

**Action ids** (not buttons, but recorded behaviour) are still to be decided, together with what is saved and sent (GRILL_ME Q92) and themes C–E. The earlier `WILL_*` ids are gone with the "Carry out the will" button. A likely one is `A_refused_all` (all four ads ignored).

The checker reports unknown ids, missing rows for options in the game, and empty required cells.

---

## 4. Game state and event model

### 4.1 One state object

```ts
state = {
  session:  { code: "K7Q2M9XH4TPA", run: 1, lang: "en", startedAt },
  profile:  { player: { name, pronouns }, friend: { name, pronouns } },  // LOCAL ONLY, never sent
  survey:   { S_A: 4, S_B: 5, S_C: 3, S_E: 4 },
  objective: "go_through_files",
  flags:    ["will_read"],
  opened:   ["Documents/Important Stuff/Digital_Will_Consent.pdf", …],
  unlocked: ["lockscreen", "Documents/Chats/chat_cousin.txt", …],   // puzzles solved
  deleted:  ["Chats/chat_cousin.txt"],
  adsIgnored: 2,
  ottoInstalled: true,
  decisions: {
    A: "A_install",
    B: "B_allow",
    file_cousin_chat: "F_cousin_delete"
    // C, D, E: to be designed
  },
  chatLog:  [ … ],                       // so a resumed run can redraw OTTO's chat
  mainPartOver: false,                   // true after the developers' "game over" message
  closingScene: "closing_no_otto"        // set by "set_closing_scene"
}
```

The fields are a sketch: what is kept and sent is still to be decided (GRILL_ME Q92). The code's `GameState` (`src/engine/state.ts`) has these fields, plus `chat` (which OTTO conversations started, are queued and are playing) and `firedTriggers` (the `once` triggers already used), so a save holds everything needed to resume.

### 4.2 How things connect

```
 player acts in an app ──► event bus ──► trigger runner (triggers.yaml)
                                            │  checks `when` + `if` against state
                                            ▼
                                     actions change state / open windows / notify
                                            │
             full state saved to browser storage after each puzzle solved and each decision taken
```

- **Resemblance level:** on hold (GRILL_ME Q82). The current code computes low / medium / high from granted categories; whether the game keeps it, and how the guide's "more data, more resemblance" (§13) is shown, is still open. OTTO never becomes "magically aware" (guide §13).
- **Resume:** a refresh resumes from the last save (the run's start, or the last puzzle solved or decision taken) and plays that save point's event again (§3.3). Open windows are not restored. Shutting down early, or finishing the reflection, wipes names and progress from the browser, and the next visit starts anew. Only the session code and run counter are kept, so a replay counts as `run: 2`. Replays skip consent and the survey; names are asked again.

### 4.3 How the reflection is put together (fixed rules, no AI)

The reflection is its own screen, outside the laptop, shown after the closing scene. Its look is still to be designed; its content follows guide §15–16:

1. Collect the player's **final** option ids plus the action ids (§3.8).
2. Look up their rows in `reflection.csv`. Sort by `priority` (highest first), with ties in A→E order. Every choice is listed; the **top 3** fill in the rest of the page (changed after play-testing, 8 Dec).
3. Show, in order:
   1. the decisions taken (`label`);
   2. the values affected (`dimensions` and `tier`);
   3. one benefit and one risk (from the highest-ranked rows that have them);
   4. the three perspectives: the person interacting, then the deceased person, then the company, each built from the shown rows' messages;
   5. **"Before you played / In the game":** each survey answer placed next to the related theme's final choice, in plain words, with no match or mismatch label;
   6. the open `question` from the top row, with an optional answer box (max 500 characters, with a note asking players not to include names or personal details).

The same choices always produce the same reflection, as guide §16 requires.

---

## 5. Screens before the laptop (plain, outside the story)

1. **Language:** English / Português.
2. **Content warning:** death and grief; you'll be asked for a name and may invent one; names stay on your device; you can leave at any time; full screen recommended.
3. **Research consent:** what is collected (§6.3), the provider and that it sees your IP address at network level, anonymity, withdrawal by code, an 18+ confirmation, and **Agree** / **Don't agree**. *Don't agree* ends without collecting anything.
4. **Survey:** the 4 questions.
5. **Setup:** your name and pronouns, your friend's name and pronouns.

Then the story starts on the laptop's **lockscreen**, with Inês's intro as the protagonist's thoughts in the dialogue box. There is no parents' note.

Draft texts for screens 2 and 3 will be written for the team to review. They are not legal advice.

---

## 6. Feedback database

**Decided 9 Dec 2026** (fifth session in [GRILL_ME_SESSION.md](GRILL_ME_SESSION.md)). Field-by-field sources: [DATA_DICTIONARY.md](DATA_DICTIONARY.md). Setup: the README.

### 6.1 Platform

Cloudflare **D1** (SQLite), created with the **EU jurisdiction**, behind a **Worker** (`worker/`) at same-origin `/api/submit` and `/api/withdraw`, in front of the static files (`assets.run_worker_first: ["/api/*"]` in `wrangler.jsonc`). The game is hosted as a Worker with static assets, not a Pages project, so Pages Functions would not run. A Worker script is needed because D1 is reached only through a binding in server code, never from the browser. The browser calls only its own site, so the CSP stays `connect-src 'self'` and there is no CORS. KV (no SQL, awkward for the CSV analysis) and Durable Objects (built for per-object coordination) were rejected. If the server can't be reached, the record is kept in the browser and offered again the next time the game opens (`?export` also downloads it). A finished run is kept from *Shut down* until its end screen is left, so a refresh or a closed tab brings the player back to the reflection instead of losing the run.

### 6.2 Tables (`db/migrations/0001_init.sql` and `0002_record_v2.sql`)

| Table | One row per | Holds |
|---|---|---|
| `participants` | browser | stable `id` (never reused) and the 12-character `session_code` |
| `runs` | finished playthrough | `run` (1 = first sent from that browser), `lang`, `played_on`, `minutes`, `minutes_main`, `ads_ignored`, `ending`, `app_version`, `consent_version` |
| `survey_answers` | survey question, first run only | `question_id`, `value` 1–5 |
| `decisions` | decision taken | `decision_id`, `option_id` (last), `first_option_id` (first) |
| `feedback` | written answer | `kind` (`theme_opinion` or `game_feedback`), `text` (1–500 characters) |

Every table below `participants` has `ON DELETE CASCADE`, so deleting a participant is the withdrawal. D1 enforces foreign keys by default. A record is written in one `batch()` (one transaction): all of it or none.

### 6.3 What is sent

One record per finished run, **after** the "this is exactly what will be sent" screen. Quitting early sends nothing. Names, pronouns, IP address, device details and exact times are never sent or stored.

- **Survey:** the four questions of `survey.yaml`, asked once, so only `run = 1` carries them.
- **Decisions:** `state.decisions`, ids from `decisions.yaml` (A is set by the ads).
- **Written answers, both optional, 500 characters at most, kept apart in `feedback`:** *"What do you think about griefbots?"* (the same for every player) and *"Anything you want to tell the developers about the game?"*. The reflection's old "question to take with you" box was removed.

### 6.4 Identity, replays and withdrawal

- The only identifier is a random 12-character code made in the browser (`crypto.getRandomValues`) and kept in `localStorage` (`icarus.device.v1`) with the number of runs sent. It is not derived from the device or the IP address: clearing browser data, a private window or another browser makes a new player. The data is **pseudonymous**, not anonymous.
- Every replay is sent with the same code and the next `run` number. The main analysis keeps `run = 1`. Replays skip consent and the survey.
- **Withdraw my answers** (end screen, apart from "Start again") asks twice, with "Keep my answers" as the default, and then deletes every run under the code. The player is told which happened: deleted, nothing to delete under that code, or the server could not be reached (then nothing is deleted anywhere). After a reply from the server the browser starts over with a new code. It is impossible if the code is lost or after the final wipe.
- No IP address, hash or cookie is stored: many players on one network count as separate people. The host's own request logs see IP addresses, and the consent text says so.

### 6.5 Validation and abuse

`shared/validate.js` checks every field; `shared/allowlist.json` (survey ids, decision and option ids, endings, languages) is generated from `content/` by `npm run content` and committed. Anything not on it, any unknown field, a body over 8 KB, a text over 500 characters or a malformed code is refused with a short error code. The Function never logs request bodies or free text. A repeated run answers `duplicate` and changes nothing. The endpoint is public, so well-formed fake answers are possible; a CAPTCHA was not chosen because it loads a third-party script. At analysis time, drop implausible rows (for example `minutes`).

### 6.6 Retention

Collected through December 2026 and kept until **31 January 2027** (a date proposed in the session and accepted). Then export once (`npm run export`, codes already replaced by participant numbers), wipe the database, and keep only the exported files after reading the free text for names. The consent text says all of this.

### 6.7 Analysis for the class discussion

1. `npm run export -- --remote` writes pseudonymised CSVs to `exports/` (git-ignored): `runs_wide.csv` (one row per run, survey and decisions as columns), `survey_answers.csv`, `decisions.csv` and, apart, `feedback.csv`. Replays share their participant's number.
2. Keep `run = 1` for the main analysis.
3. Counts and percentages per option (A, B, C, E and each file decision); survey distributions and cross-tables by final choice for the same theme (descriptive only, no consistency score).
4. Compare the OTTO route with the refusal route (installs, and after how many ads).
5. Code the free text by theme by hand. A spreadsheet pivot is enough.

For the class itself, `npm run stats -- --remote` prints these results for first runs as plain text for a projected screen: participants, A and the ads ignored before installing, each file's fate by route, C, D, E, the endings, who changed their mind (first option ≠ last), the survey average by the choice of the same theme, and the median `minutes` and `minutes_main`. With fewer than 5 participants it prints only counts.

---

## 7. Optional language-model layer (not in v1)

OTTO's lines come from a `ResponseProvider` interface. v1 uses the **ScriptedProvider** (the `otto.yaml` text). A later **LocalModelProvider** could run a small model in a Web Worker (e.g. WebLLM or transformers.js on WebGPU). It would rewrite OTTO's scripted line in the friend's style using the text files the player opened, while replies stay choose-from-a-list, so the reflection logic stays deterministic.

Limits to know before adding it:
- **Model size:** small chat models are hundreds of MB to a few GB, which means a long first load.
- **Browser support:** WebGPU is not yet available everywhere (unverified for Firefox and Safari), and the game is desktop-only anyway.
- **Hosting:** model files exceed static-host file limits, so they would come from a third-party host. That is an extra network request beyond the current requirements: it exposes the participant's IP address to that host, needs a CSP change and needs disclosure in the consent text.
- **An external model API** would send what the player reads or types out of the browser. That conflicts with the anonymity and GDPR promises and needs explicit consent. It is not recommended.

---

## 8. Look, feel and assets

- **The laptop:** an original, late-90s/2000s-*inspired* desktop with bevelled grey windows, a taskbar, chunky icons and a soft wallpaper. It is deliberately **not** a copy of Windows (no Microsoft logos, icons or system texts). The OS name and colours live in `customization/theme.yaml`.
- **OTTO:** a modern, clean, friendly product (logo, rounded chat bubbles, upbeat marketing copy) that looks newer than the old laptop. That contrast is the only "signal". The logo can be swapped later, for example for a mascot.
- **Memories:** images and files marked `memory: true` open with a gentle faded/sepia style, to separate the friend's real material from OTTO's words. Flashbacks in the dialogue box use the same sepia tint and a portrait of the friend chosen by pronoun (she / he / they), with a neutral silhouette when an image is missing; the art team decides how many to draw. There are no glitches or horror effects.
- **Dialogue box and objective note:** the protagonist's thoughts, flashbacks, decision boxes and the developers' messages (labelled "From the developers", in their own colour) appear in a dialogue box; the current objective sits in a small note in the top-left corner.

| Asset | Source | Licence |
|---|---|---|
| Icons, OTTO logo, wallpaper | drawn by Claude as SVG for this project | project-owned |
| Photos on the disk: `Photos/Sintra_Regaleira.jpg`, `Sintra_well.jpg`, `cat.jpg`, `Porto.jpg`, `ruins.jpg`, `cave.jpg` | sent by Inês | **to confirm** with Inês |
| Record photos (the will's puzzle): `Photos/new_record.jpg` (Fontaines D.C., *A Hero's Death*), `record_shop.jpg` (The Black Wizards, *Force Majeure & The Acts of God*), `new_vinyl.jpg` (*HELP(2)*, War Child) | photos by Inês, taken in a record shop | the photos are Inês's; the album covers are real (their artists' and labels'), **to confirm** |
| Lock-screen photo `customization/lockscreen.jpg` | Inês's branch (`ines`, commit c69ee1e); original source not recorded | **to confirm**: it looks like a real person's photo |
| Portraits `customization/portraits/female_normal.png`, `female_happy.png`, `female_annoyed.png` | drawn by Inês for this project (10 Dec 2026) | team-owned |
| The other portraits in `customization/portraits/` (`male_*`, `nonbinary_*`) | added by the team, 8 Dec 2026; author not recorded | **to confirm** |
| Captcha `customization/captchas/goya.jpg` | *Saturn Devouring His Son*, Francisco de Goya (1819–1823) | public domain |
| Captcha `customization/captchas/lamb.jpg` | sent by Inês; it looks like Francisco de Zurbarán's *Agnus Dei* (17th century) | **to confirm** with Inês (public domain if it is the Zurbarán) |
| Beat Garden's sprite sheets `customization/sprites/song_sprites/monster_female.png`, `monster_male.png`, `monster_binary.png` | drawn by Rui for this project | team-owned |
| Beat Garden's song `customization/fnf/Hero.mp3` (*Hero*) and its lyrics `hero.lrc` | brought by Rui; origin not recorded | **origem por confirmar** (it may be a commercial song) |
| Beat Garden's chart `customization/fnf/hero.chart.json` | made by Rui (his `fnf-to-chart` tool, not in this repo, writes the draft); used whole since 11 Dec 2026 (the optional `from` / `until` excerpt fields still work but are unset) | team-owned |
| Sound effects (including Beat Garden's miss thud) | synthesised in code (Web Audio API) | project-owned |
| Font | system fonts (nothing shipped) | n/a |
| Photos, voice notes, video, story text | the team | team-owned; no real people |

Each new asset added later goes into this table with its source and licence.

---

## 9. What I could not verify / assumptions

- The D1 write path is tested locally only (`npm run test:db`); the deployed Worker, the EU jurisdiction, the binding from `wrangler.jsonc` and the Worker name matching the dashboard have not been tested.
- There is no rate limiting beyond validation and size limits (§6.5).
- WebGPU support across browsers (§7) has not been checked.
- Assumed: a 5-point agree/disagree scale, worded by the research team; players get no personal data download (researchers export instead). Themes C, D and E are not designed yet (GRILL_ME Q83–Q85), so nothing here assumes how they work.

**Sources checked (Nov 2026):**
- [Cloudflare D1: data location](https://developers.cloudflare.com/d1/configuration/data-location/) and [foreign keys](https://developers.cloudflare.com/d1/sql-api/foreign-keys/)
