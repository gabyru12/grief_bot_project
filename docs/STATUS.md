# The Icarus Dilemma — implementation status

**Last updated:** 1 Dec 2026 (DESIGN rewritten after the second planning session: Inês's story, no chapters; the code has not changed yet).

This file says what the prototype does today and where the code differs from the design. Everything left to do, including deadlines and open decisions, is in [TODO.md](TODO.md). Update both whenever a milestone moves.

---

## 1. Read these first

| File | What it gives you |
|---|---|
| [README.md](../README.md) | how to install, run, check and build |
| [DESIGN.md](DESIGN.md) | the target design: story, themes A–E, file formats, state, reflection, database |
| [GRILL_ME_SESSION.md](GRILL_ME_SESSION.md) | every planning question with the team's answer: the first session (Q1–Q67) and the second (Q68–Q111), which moved the story to Inês's script and wins where they differ. Read the summary at the end. |
| [STORY_CONFLICTS.md](STORY_CONFLICTS.md) | for Inês and Rui: where her script breaks a guide rule, and the new text needed |
| [TODO.md](TODO.md) | everything left to do, by milestone (M0–M8), with deadlines and open decisions |
| this file | what exists today and where it differs from the design |

**Source documents (in `docs/`):**

| File | What it is |
|---|---|
| [IAS_OTTO_Guia_Cientifico_e_Requisitos_do_Jogo.pdf](IAS_OTTO_Guia_Cientifico_e_Requisitos_do_Jogo.pdf) | **The team guide** (in Portuguese): the research behind the game, the Spitale & Germani framework (9 dimensions, Tier 1/2), the story base, themes A–E, the rules the game must not break, and how the reflection works. **It is the main source: where the other documents disagree with it, the guide wins.** |
| [IAS_Project_Proposal_English-1.pdf](IAS_Project_Proposal_English-1.pdf) | **The team's project proposal**, "Beyond the Self: Identity, Consent and Digital Afterlife": case study (Project December, *The Jessica Simulation*), team roles, first idea for the game, bibliography. Its horror atmosphere, endings and allow/restrict/suspend/retire choices were later replaced by the guide. |
| [Project_Icarus_Dilemma.pdf](Project_Icarus_Dilemma.pdf) | **The course assignment**, "The Icarus Dilemma: Progress beyond Responsibility": deliverables (a blog-article report and a hands-on activity), grading, and the course deadlines (listed in [TODO.md](TODO.md)). |
| [prompt_for_building_os_interface.txt](prompt_for_building_os_interface.txt) | **The original build brief** for the web-desktop interface. Many of its features (terminal, drag-and-drop, forced cursor, six endings, horror effects) were dropped in the planning interview; see [GRILL_ME_SESSION.md](GRILL_ME_SESSION.md). |

**The course:** *Artificial Intelligence and Society* (MSc in AI, University of Porto, 2026/2027). The game is the group's practical activity, about griefbots and the digital afterlife, based on Project December. Players are anonymous, and their answers are collected and analysed in December 2026.

**Team roles (from the proposal and guide §17):** Inês Pinheiro (team leader; ethics and narrative), Rui Peixoto (participant experience and evaluation; story team in the guide), André Góis (coordination; privacy and governance), Rafael Balinha (case-study research), Gabriel Oliveira and André Amaral (technology and development).

---

## 2. How to run and check

```bash
npm install
npm run dev        # http://localhost:5173, reloads when content/ or customization/ changes
npm run check      # content problems in plain English (also runs on every dev start and build)
npm run build      # type-check + static site in dist/
npm run preview    # the built site at http://localhost:4173
```

- `.claude/launch.json` defines two preview servers for Claude Code's browser pane: `game-dev` (5173) and `game-preview-build` (4173).
- Built with Node 25.6.1, npm 11.10.0, Git 2.47.1 on Windows 11.
- `dist/`, `node_modules/` and `public/generated/` are build output and are git-ignored. Never edit `public/generated/` by hand: `scripts/content-lib.mjs` rewrites it from `content/` and `customization/`.
- The CSP tag is added only to the built site (`vite.config.ts` replaces `<!--CSP-->` in `index.html`). Check "no other network requests" with `npm run preview` and the browser's Network tab, not with the dev server.
- No automated tests yet (deferred by the team). Changes have been verified by playing in the browser.

---

## 3. What the prototype plays

The code is still the first prototype. It predates the second planning session, so most of it follows the old chapter design (see §4).

One chapter, `chapter_2` ("The friend"), with placeholder text and OTTO already installed (`start: { otto_installed: true, granted: [photos, chats, diary] }` in `chapters.yaml`).

1. The setup screen asks for both names and pronouns. It notes that this is a prototype.
2. The laptop boots. The parents' note opens, and OTTO greets the player through a notification.
3. The player searches the disk. A hint arrives after 45 s idle.
4. The player opens `Documents/Papéis/Digital_Will_Consent.pdf`. A "Carry out the will" button deletes every non-photo category.
5. On closing the will, the "finish" decision appears. Choosing it ends the chapter on a plain summary screen with **Play again** and **Exit**.

Exit (on every screen) wipes the local save and sends nothing. Nothing is sent anywhere yet.

The `ines` branch has Inês's own prototype (lockscreen, puzzles, dialogue box, ads, captchas). It is a reference only: none of its code is used (GRILL_ME Q71).

---

## 4. Where the code differs from DESIGN.md

DESIGN describes the target. Where the code differs today:

| Topic | DESIGN | Code now |
|---|---|---|
| Structure of the run | continuous, no chapters | chapters (`chapters.yaml`, `start_chapter`, `end_chapter`, the `chapter` condition, `chapter_started`) |
| Start of the story | lockscreen with Inês's intro as thoughts | the laptop boots and the parents' note opens |
| Dialogue box, objective note, lockscreen, locked files with codes | yes | none of these exist |
| The will | a plain PDF in `Documents/Important Stuff/`, locked by the album puzzle | `Documents/Papéis/Digital_Will_Consent.pdf` with a "Carry out the will" button (`carry_out_will` action, `will_carried_out` event, `willCarriedOut` state) |
| Leaving | **Shut down** in the taskbar, always available; early use shows a developers' message, wipes the save | an **Exit** button on every screen that wipes the save |
| End of the run | developers' message → free exploration → Shut down → closing scene → reflection screen | a plain chapter summary with Play again / Exit |
| Story files (§2) | `dialogue.yaml`, `decisions.yaml`, `ads.yaml`, `otto.yaml`, `objectives.yaml`, `triggers.yaml` | `chapters.yaml`, `triggers.yaml`, `chat.yaml`, `decisions.yaml`; the parents' note is a disk file; notifications are written inside `triggers.yaml` |
| Other content files | `survey.yaml`, `reflection.csv` | neither exists |
| Folder tree (§2) | target layout | `src/screens/` instead of `src/preflow/`. `src/otto/`, `src/reflection/`, `src/data/`, `db/` do not exist yet. Extra: `src/dom.ts`, `src/content/` (types and loader). |
| Build dependencies (§1) | js-yaml, csv-parse | csv-parse not installed yet. js-yaml 5 has no default export: use `import { load } from 'js-yaml'`. |
| Trigger words (§3.3) | events include `puzzle_solved`, `otto_installed`, `ads_refused`; actions include `set_objective`, `show_dialogue`, `delete_file`, `end_main_part` | none of those; the chapter words and `carry_out_will` instead |
| Apps for `open_app` | explorer, otto-ad, otto-installer, otto-chat | `explorer` and `otto` only (`APPS` in `scripts/content-lib.mjs`, `openApp` in `src/game.ts`) |
| Theme B | one refusable group (Photos, Notes, Music); per-file *Share / Keep private / Delete* | `granted` categories set by `start:` in `chapters.yaml`; no installer |
| Resemblance level | on hold (GRILL_ME Q82) | computed low / medium / high from granted categories; OTTO lines have three versions |
| State (§4.1) | no `chapter`; `objective`, `unlocked`, `deleted`, `adsIgnored`, `survey`; fields still to be decided | `chapter`, `granted`, `deletedCategories`, `willCarriedOut`; decisions as `{ first, final }`; no `survey` |
| Saving | full state after each puzzle and decision | only `{ session, profile, chapter }` at chapter start |
