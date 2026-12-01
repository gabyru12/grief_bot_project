# The Icarus Dilemma — implementation status

**Last updated:** 1 Dec 2026 (step 1 of [PLAN.md](PLAN.md), Foundation, built on branch `step-1-foundation`).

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

The code follows the second planning session's flow up to the will; the lockscreen, puzzles, ads and installer come in step 2 of [PLAN.md](PLAN.md). All story text is placeholder, adapted from Inês's script.

1. The setup screen asks for both names and pronouns (with a short "prototype" note).
2. The laptop boots. Inês's intro plays as the protagonist's thoughts in the **dialogue box** (bottom of the screen, typed out; a click finishes the line, another goes on). The **objective note** (top-left) shows *Find her digital will*.
3. Opening `Documents/Papéis/Digital_Will_Consent.pdf` sets *Read and close it*. Closing it plays the thoughts and the will's **flashback** (sepia tint, the friend's portrait by pronoun, a silhouette until the art arrives), then *Go through her files*.
4. A **placeholder decision box** for theme A (*Install* / *Ignore*) stands in for the OTTO ads. Neither option does anything yet; OTTO is never installed in step 1.
5. After 45 s idle, the current objective's hint appears as a thought and the note pulses.
6. **Shut down** (taskbar, always there, also while the dialogue box is open) asks "Shut down the computer?". Confirmed before the end: black screen, the developers' message "You ended the game early, so nothing was saved", the save is wiped, and *Start again* goes back to the setup. After `end_main_part` (not reached in step 1's story): black screen, `closing_scene` if written, then a placeholder end screen.

**Saving:** the whole state is saved when the run starts and at each decision (and, from step 2, each puzzle solved). A refresh restores it and plays that save point's event again (`game_started` or `decision_made`), so what followed it (thoughts, the next objective) comes back. Windows that were open are not restored. Anything a trigger does *after* an `ask_decision` in the same `do:` list is not replayed; the checker warns about it.

**OTTO chat** now plays `otto.yaml`: lines from OTTO or from OTTO-as-the-friend, the player's pre-written texts sent with one click, and `ask_decision` lines whose `next` picks the conversation that follows. Which conversation and line it is on is saved. It can't be reached in play until step 2 installs OTTO (it was tested from the browser console).

For debugging, the dev server exposes the running game as `window.__game` (not in the built site).

The `ines` branch has Inês's own prototype (lockscreen, puzzles, dialogue box, ads, captchas). It is a reference only: none of its code is used (GRILL_ME Q71).

---

## 4. Where the code differs from DESIGN.md

DESIGN describes the target. Where the code differs today:

| Topic | DESIGN | Code now |
|---|---|---|
| Start of the story | lockscreen with Inês's intro as thoughts, objective *Unlock her laptop* | intro thoughts over the desktop, objective *Find her digital will* (lockscreen in step 2) |
| Lockscreen, locked files with codes, `puzzle_solved` | yes | none yet (step 2); `puzzle_solved`, `otto_installed` and `ads_refused` are accepted by the checker but nothing emits them |
| The will | a plain PDF in `Documents/Important Stuff/`, locked by the album puzzle | a plain PDF in `Documents/Papéis/`, not locked (step 2) |
| Theme A | four ads, *Install* / *Ignore* | one placeholder decision box `A` (step 2) |
| Theme B | installer, one refusable group; per-file *Share / Keep private / Delete* | decision `B` written but not used; no installer, no locked-file decisions (step 2) |
| End of the run | developers' message → free exploration → Shut down → closing scene → reflection screen | `end_main_part` and the Shut down path work, but no route reaches them yet; no closing scene text; a placeholder end screen instead of the reflection (steps 2 and 4) |
| Screens before the laptop | language, warning, consent, survey, setup | setup only (step 4) |
| `survey.yaml`, `reflection.csv` | yes | neither exists (step 4) |
| Folder tree (§2) | target layout | `src/screens/` instead of `src/preflow/`. `src/otto/`, `src/reflection/`, `src/data/`, `db/` do not exist yet. Extra: `src/dom.ts`, `src/content/` (types and loader). The dialogue box is `src/os/dialogue.ts`. |
| Build dependencies (§1) | js-yaml, csv-parse | csv-parse not installed yet. js-yaml 5 has no default export: use `import { load } from 'js-yaml'`. |
| Apps for `open_app` | explorer, otto-ad, otto-installer, otto-chat | `explorer` and `otto` only (`APPS` in `scripts/content-lib.mjs`, `openApp` in `src/game.ts`) |
| Resemblance level | on hold (GRILL_ME Q82) | removed with `granted` (nothing left to count); OTTO lines have one version |
| Saving on finish | finishing the reflection wipes names and progress, keeping the session code and run counter | Shut down wipes the whole save at once, before the closing scene; the run counter is always 1 (step 5) |
