# The Icarus Dilemma — design proposal

**Status:** approved; implementation in progress. This file describes the **target** game. What is built so far and where the code differs from this file are in [STATUS.md](STATUS.md); the milestones (M0–M8), known gaps and everything left to do are in [TODO.md](TODO.md).
**Sources** (all in `docs/`):
- the team guide *OTTO | Guia científico e requisitos do jogo*, [IAS_OTTO_Guia_Cientifico_e_Requisitos_do_Jogo.pdf](IAS_OTTO_Guia_Cientifico_e_Requisitos_do_Jogo.pdf). **Main source: it wins wherever the others disagree.** "Guide §N" in this file refers to its sections.
- the team's project proposal, [IAS_Project_Proposal_English-1.pdf](IAS_Project_Proposal_English-1.pdf);
- the course assignment, [Project_Icarus_Dilemma.pdf](Project_Icarus_Dilemma.pdf);
- the original build brief, [prompt_for_building_os_interface.txt](prompt_for_building_os_interface.txt);
- the decisions taken in the planning interview (Nov 2026), recorded question by question in [GRILL_ME_SESSION.md](GRILL_ME_SESSION.md);
- Inês's story ideas, `Ideas - AI&Sct.txt` on the `ines` branch. The second planning session (GRILL_ME Q68–Q111, 1 Dec 2026) made her script the story and kept `main` as the code base. Where her script breaks a guide rule, see [STORY_CONFLICTS.md](STORY_CONFLICTS.md).

**Build window:** about 2 weeks (from 17 Nov 2026). The game is presented in class on 4 and 11 Dec 2026, and the final delivery is due 20 Dec 2026 (course assignment). December is for collecting and analysing responses.

---

## 0. The game in one page

The story follows Inês's script. The player has the old laptop of a close friend who died; the friend's parents asked them to find the digital will. The player chooses both names and both sets of pronouns. Unlocking the friend's files through small puzzles shows the player how little they knew: a relationship with Alex, strict parents, a private diary.

The will allows only the photos to be kept. Everything else should be deleted, and keeping data does not authorise any AI simulation (guide §10). After the will, an ad offers **OTTO**, a realistic, polished griefbot product. OTTO is never shown as evil. Any strangeness comes from how it behaves, as a real product would. The tone is realistic: no glitches, horror effects or accusing messages.

| Theme (guide §12) | How it is played |
|---|---|
| **A** Start or not | After the will is closed, OTTO's ad: *Install* / *Ignore*, equal buttons. Each *Ignore* brings the next ad 1 second later, up to four. Refusing all four is final: OTTO can't be installed later (the refusal route). |
| **B** Data use | The installer asks once for access to Photos, Notes and Music **as one group**, refusable. Refusing starts a different OTTO opening (a plain AI assistant that says what it is for and that it needs files). Each file unlocked later gets *Share with OTTO / Keep private / Delete*. |
| **C** Identity and memories | **To be designed** by the team (a separate OTTO conversation). |
| **D** Agent initiative | **To be designed.** |
| **E** Continue or end | **To be designed.** On the OTTO route the game ends only after E. |

**Rules that hold across the game:**
- **Puzzles:** the lockscreen (the date in a birthday photo), the will (her favourite album), the cousin chat (the pet's name, in Notes), the best-friend chat (the band, in the cousin chat) and the diary. After 2 wrong attempts, one hint appears as the protagonist's thought. The answer is never given.
- **Each unlocked file** opens a decision box: *Share with OTTO / Keep private / Delete* if OTTO is installed, *Delete file / Don't delete file* if not. Shared files each have one OTTO conversation, the same whatever happened at install.
- **Big decisions** appear as decision boxes in the dialogue box. The OTTO chat can lead to one, and the chat replies that follow depend on the choice.
- **Objective note** (top-left corner), neutral tasks only: *Unlock her laptop* → *Find her digital will* → *Read and close it* → *Go through her files* → *Shut down the computer*. Idle hints point at the current objective.
- **More data means more resemblance** (guide §13): the low / medium / high level and any meter are on hold until the team decides (GRILL_ME Q82).

**Flow:** language → content warning → research consent (18+) → 5 survey questions → names and pronouns → **lockscreen** with Inês's intro as thoughts → find and read the will (flashback) → ads (A) → installer (B) or the refusal route → go through the locked files → C, D, E (OTTO route, to be designed) → a **developers' message**: "The game is over, please shut down the computer" → free exploration (only minor OTTO comments) → **Shut down** → black screen → closing scene (2–4 lines: thoughts, plus OTTO's last lines if installed) → **reflection**, on its own screen outside the computer (design to be set) → summary of what will be sent → send → session code shown.

There are no chapters: the run is continuous and is saved after each puzzle solved and each decision taken. **Shut down** in the taskbar is always available. Used before the end, it blacks the screen, shows a developers' message that the game ended early and nothing is saved, wipes the local save and sends nothing. The next visit starts anew.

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
│  │  │  ├─ decisions.yaml    ← every decision box (themes A–E, each unlocked file): options, consequences
│  │  │  ├─ ads.yaml          ← the four OTTO ads
│  │  │  ├─ otto.yaml         ← OTTO's chats: both openings (access given / refused), one conversation per file
│  │  │  ├─ objectives.yaml   ← the objective note's texts
│  │  │  └─ triggers.yaml     ← "when X happens, if Y, do Z"
│  │  ├─ survey.yaml          ← the 5 pre-game questions + the plain screens' texts
│  │  ├─ reflection.csv       ← the research table (choice → principle → perspectives → message)
│  │  └─ ui.yaml              ← interface words: "Close", "Open", "Shut down", …
│  ├─ pt/                     ← same structure; any missing text falls back to English (with a warning)
│  └─ settings.yaml           ← data categories, resemblance thresholds, idle-hint timing
├─ customization/             ← look and branding, no code
│  ├─ theme.yaml              ← colours, OS name, wallpaper, system texts
│  ├─ logo-otto.svg, wallpaper.jpg
│  └─ icons/                  ← folder.svg, text.svg, pdf.svg, image.svg, audio.svg, video.svg, …
├─ src/
│  ├─ main.ts
│  ├─ preflow/                ← plain screens before the laptop: language, warning, consent, survey, setup
│  ├─ os/                     ← scaler (1280×720), lockscreen, desktop, icons, taskbar (with Shut down),
│  │                             window manager, notifications, dialogue box, objective note
│  ├─ apps/                   ← explorer, text / document / image / audio / video viewers, code prompt for locked files,
│  │                             otto-ad, otto-installer, otto-chat, decision box
│  ├─ engine/                 ← state, event bus, trigger runner, actions, save/resume, text tokens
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
      code: "Paper Lanterns"   # the answer; or a list of answers: code: ["1406", "14062022"]
      prompt: "My favourite album!"
      hint: "Wait… there's a photo of {friend.them} holding a record."   # a thought, shown after 2 wrong attempts
  chat_best_friend.txt:
    locked: { code: "The Quiet Tides", prompt: "The concert I went to", hint: "…" }
    hidden_until: ads_over     # not shown until this flag is set (here: once theme A is over)
    memory: true               # opens with the faded "memory" style
```

A `locked` file shows a password box instead of opening. Capitals, accents, spaces and punctuation don't count when the code is compared ("paper lanterns!" opens "Paper Lanterns", "14/06" opens "1406"). Once unlocked, the file opens and stays unlocked; its thoughts and decision box come from triggers when it is closed (§3.3, §3.6). `hidden_until` (on a file, or `folder: { hidden_until: … }` for the folder itself) hides it until a flag is set; the locked chats and the diary use it so they appear only after the ads, when it is known whether OTTO is installed.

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

**Events:** `game_started` (a new run begins), `file_opened` (carries `file`, and `first: true` the first time that file is opened), `window_closed`, `idle` (carries the current `objective`), `decision_made` (`decision`, `option`), `puzzle_opened` (a password box opened) and `puzzle_solved` (both carry `puzzle: lockscreen`, or `file` for a locked file), `ad_ignored` (`ad: 1`–`3`), `otto_installed`, `chat_finished` (an OTTO conversation ended; `when: { event: chat_finished, chat: … }`).

**Decision A** is not in `decisions.yaml`: the ads decide it. Its options are `A_install` (any ad's *Install*) and `A_refuse` (the last ad ignored); both arrive as `decision_made`. The planned `ads_refused` event was dropped for `decision_made` → `A_refuse`.

**Conditions (`if`):** `flag` / `not_flag`, `decision` (e.g. `{ decision: A, is: A_install }`), `otto_installed`, `objective`, `files_decided` (every decision with a `file:` has been taken), `chat_idle` (OTTO isn't playing or waiting to play a conversation), `main_part_over`. The last four are `true` / `false`.

**Actions (`do`):** `set_flag`, `set_objective`, `show_dialogue`, `open_app` (`explorer`, `otto`, `otto_ad`), `open_file`, `close_app`, `notify`, `start_chat`, `ask_decision`, `delete_file`, `play_sound`, `wait`, `set_closing_scene` (the dialogue entry played after Shut down at the end), `end_main_part` (shows the developers' message and the *Shut down* objective), `guess_code` (`{ file, code }`: once the dialogue box is free, the protagonist types `code` into that locked file's open password box and submits it; a wrong guess counts as a wrong attempt; used for the will's wrong album guess).

The checker (`scripts/content-lib.mjs`) only accepts the words listed there (`EVENTS`, `ACTIONS`, `CONDITIONS`, `APPS`).

**Saving and triggers:** the game saves when a run starts and at each decision, each ad ignored and each puzzle solved. After a refresh it restores that save and plays its event again (`game_started`, `decision_made`, `ad_ignored`, `puzzle_solved`), so the triggers that follow it run again (and the next ad, or the installer, comes back). Actions written *after* an `ask_decision` in the same `do:` list are not replayed; put them in a `decision_made` trigger (the checker warns).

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

- id: game_over
  speaker: developers                    # "From the developers", its own colour
  lines: [ "The game is now over. Please shut down the computer." ]
```

The same box shows thoughts, flashbacks, developers' messages, closing scenes and decision boxes. A line can be just `"text"`: it then uses the entry's `speaker` (player if none). Speakers: `player`, `friend`, `otto`, `developers`. The game itself needs `ended_early` (shown after an early Shut down) and `game_over` (shown by `end_main_part`). The closing scene played after Shut down at the end is the entry named by the last `set_closing_scene` action (each route sets its own), or `closing_scene` if none was set. Flashback portraits are set in `customization/theme.yaml` → `portraits` (`she`, `he`, `they`, and the `silhouette` fallback). **Background pictures:** an entry with `image: <file name>` shows that picture from `customization/flashbacks/` behind the dialogue box while the entry plays (whole, over a blurred copy of itself, sepia in flashbacks). Writers drop the file in that folder and write only its name; `npm run check` reports a name with no matching file and lists the files there.

### 3.5 OTTO conversations: `story/otto.yaml`

```yaml
- id: opening_access_given
  lines:
    - { speaker: otto,   text: "Great! Processing data…" }
    - { show_dialogue: during_opening_access_given }   # a thought in the dialogue box, mid-chat
- id: opening_access_refused             # a plain AI assistant
  lines:
    - { speaker: otto,   text: "Hi! I'm OTTO. I recreate conversations from a person's files. To begin, I need access to some of them." }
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
    - { id: B_refuse, label: "Don't allow", consequence: "OTTO starts without them." }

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
# ads.yaml: shown one by one, 1 s after the previous one is ignored; refusing the last is final (A → A_refuse)
- { id: A1, title: "Miss them?", text: "OTTO keeps the conversation going.", install: "Install", ignore: "Ignore" }
- { id: A2, … }
```

Decision boxes take 2–4 options and show each option's `consequence` after the choice. Buttons are never disabled or moved, which follows guide §13. The exact keys above are a proposal and will be fixed when the dialogue box is built.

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
| `theme` | A–E | `B` |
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
  survey:   { S_A: 4, S_B: 5, S_C: 3, S_D: 2, S_E: 4 },
  objective: "go_through_files",
  flags:    ["will_read"],
  opened:   ["Documents/Important Stuff/Digital_Will_Consent.pdf", …],
  unlocked: ["lockscreen", "Documents/Chats/chat_cousin.txt", …],   // puzzles solved
  deleted:  ["Chats/chat_cousin.txt"],
  adsIgnored: 2,
  ottoInstalled: true,
  decisions: {
    A: "A_install",
    B: "B_refuse",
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
2. Look up their rows in `reflection.csv`. Sort by `priority` (highest first), with ties in A→E order. Keep the **top 3**, or 2 when fewer exist (e.g. the refusal route: the ads refused plus the file decisions).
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
4. **Survey:** the 5 questions.
5. **Setup:** your name and pronouns, your friend's name and pronouns.

Then the story starts on the laptop's **lockscreen**, with Inês's intro as the protagonist's thoughts in the dialogue box. There is no parents' note.

Draft texts for screens 2 and 3 will be written for the team to review. They are not legal advice.

---

## 6. Feedback database

**Update (1 Dec 2026):** the team will probably use a **Cloudflare** database instead (likely D1 behind Pages Functions), since hosting is on Cloudflare. This section still describes Supabase and is rewritten in step 5 of [PLAN.md](PLAN.md).

### 6.1 Adapter: the provider decision can wait

The game talks to one small interface, `send(record)` / `withdraw(code)`. Two implementations are planned:
- **LocalAdapter** (available from the start) stores records in the browser and has a hidden researcher export (JSON/CSV, via `?export`). It is used for testing until the provider is chosen.
- **The chosen database adapter**, about half a day of work once the provider is decided.

**Decision needed by the end of week 1 (≈ 21 Nov).**

### 6.2 Options

| | Supabase *(recommended)* | Firebase Firestore |
|---|---|---|
| Free | yes; projects pause after 7 days of low activity ([docs](https://supabase.com/docs/guides/platform/free-project-pausing)) | yes (Spark plan) |
| Client can write but not read | Row-Level Security: insert-only policy, no select policy | Security rules: `allow create` with validation, deny read |
| Withdrawal by code | a database function `withdraw(code)` deletes the matching rows | the document id is the code, and the rules allow delete of that one id |
| Export | CSV from the dashboard table view | console export is less direct; a small script is needed |
| Region | EU (Frankfurt) chosen at creation | chosen at creation |
| Extra library in the game | none: plain `fetch` to its REST API | none if REST is used |

**Recommendation: Supabase in the EU region.** Because of the pausing rule, create the project just before launch. During December collection, steady traffic keeps it active.

### 6.3 What is stored (one row per completed playthrough)

**To be revised:** what is saved and sent is still to be decided (GRILL_ME Q92). The example below predates the second planning session: its B lists, C–E values and `will` field will change.

```json
{
  "session_code": "K7Q2M9XH4TPA",
  "run": 1,
  "lang": "en",
  "played_on": "2026-12-03",
  "minutes": 14,
  "survey": { "S_A": 4, "S_B": 5, "S_C": 3, "S_D": 2, "S_E": 4 },
  "decisions": {
    "A": { "first": "A_install",  "final": "A_install" },
    "B": { "first": ["B_photos","B_chats"], "final": ["B_photos"] },
    "C": { "first": "C_verify",   "final": "C_verify" },
    "D": { "first": "D_allow",    "final": "D_limit" },
    "E": { "first": "E_terminate","final": "E_terminate" },
    "will": "after_install"
  },
  "free_text": "optional, max 500 characters",
  "app_version": "1.0.0"
}
```

**Never sent:** names, pronouns, browser or device details, or exact times. The record is sent **once**, after a summary screen ("this is exactly what will be sent"). Quitting earlier sends nothing.

### 6.4 Security rules (Supabase draft, to be tested in M7)

```sql
create table public.responses (
  id           bigint generated always as identity primary key,
  session_code text not null check (session_code ~ '^[A-HJ-NP-Z2-9]{12}$'),
  run          smallint not null check (run between 1 and 20),
  lang         text not null check (lang in ('en','pt')),
  played_on    date not null default current_date,
  minutes      smallint check (minutes between 0 and 240),
  survey       jsonb not null,
  decisions    jsonb not null,
  free_text    text check (char_length(free_text) <= 500),
  app_version  text check (char_length(app_version) <= 20),
  unique (session_code, run)
);
alter table public.responses enable row level security;

-- the public (anon) key may only INSERT; with no select/update/delete policy it cannot read or change rows
create policy insert_only on public.responses for insert to anon with check (true);

-- withdrawal: deletes every run for that code, returns how many rows were removed
create function public.withdraw(code text) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from public.responses where session_code = code;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.withdraw(text) from public;
grant execute on function public.withdraw(text) to anon;
```

The game sends inserts with `Prefer: return=minimal`, so it never asks to read back what it wrote.

### 6.5 Security caveats of writing from the browser

- The public key is **visible to anyone** who opens the page source. That's by design: it only allows what the rules allow (insert, and withdraw-by-code).
- **Spam is possible:** anyone can post fake rows. Mitigations:
  - strict column checks and size limits;
  - a unique `(session_code, run)`;
  - an `app_version` check;
  - during analysis, dropping rows with impossible combinations or implausible `minutes`;
  - pausing collection if abuse appears.

  A CAPTCHA was not chosen because it would load a third-party script.
- **Withdrawal:** codes are 12 characters from a 32-character alphabet (about 60 bits), made with `crypto.getRandomValues`, so guessing someone else's code is not practical.
- **IP address:** the provider, like any server, sees the participant's IP address and may log it. The consent text says so. The game never stores it in the table.

### 6.6 "No other network requests", enforced

`index.html` carries a Content-Security-Policy that allows scripts, styles and media only from the site itself, and network calls only to the database address (e.g. `connect-src 'self' https://<project>.supabase.co`). Anything else, such as an accidental CDN font, is blocked by the browser and shows in the console. Check it in the browser's Network tab.

### 6.7 Analysis for the class discussion

1. Export the table as CSV and keep `run = 1` for the main analysis.
2. Use counts and percentages per option (A–E and each file decision; the exact list follows the record once it is decided).
3. Show survey answer distributions, and cross-tables of survey answer by final choice for the same theme. These are exploratory and descriptive only; no "consistency score".
4. Compare the OTTO route with the refusal route (how many players installed, and after how many ads).
5. Code the free-text answers by theme by hand.

A spreadsheet pivot table is enough. A short Python or R notebook is optional.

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
| Icons, OTTO logo, wallpaper, placeholder photos on the disk (`Photos/*.svg`, including the album photo) | drawn by Claude as SVG for this project | project-owned |
| Lock-screen photo `customization/lockscreen.jpg`, "she" portrait `customization/portraits/female_happy.png` | Inês's branch (`ines`, commit c69ee1e); original source not recorded | **to confirm**: the lock-screen photo looks like a real person's photo |
| Sound effects | synthesised in code (Web Audio API) | project-owned |
| Font | system fonts (nothing shipped) | n/a |
| Photos, voice notes, video, story text | the team | team-owned; no real people |

Each new asset added later goes into this table with its source and licence.

---

## 9. What I could not verify / assumptions

- The Supabase SQL in §6.4 is a draft; insert-only and withdrawal will be tested in M7. Whether `return=minimal` inserts work with no select policy is believed but not yet tested.
- I haven't checked Supabase's per-IP rate limits on its free tier; §6.5 does not rely on them.
- WebGPU support across browsers (§7) has not been checked.
- Assumed: a 5-point agree/disagree scale, worded by the research team; players get no personal data download (researchers export instead). Themes C, D and E are not designed yet (GRILL_ME Q83–Q85), so nothing here assumes how they work.

**Sources checked (Nov 2026):**
- [Supabase: project pausing](https://supabase.com/docs/guides/platform/free-project-pausing)
