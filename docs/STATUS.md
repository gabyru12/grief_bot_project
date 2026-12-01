# The Icarus Dilemma — implementation status

**Last updated:** 1 Dec 2026 (step 2 of [PLAN.md](PLAN.md), the main story, built on branch `step-2-main-story`, then changed after the team's feedback: lock screen layout, the will's wrong guess, the best-friend OTTO chat, click sounds and their mute button, flashback background pictures).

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

- `.claude/launch.json` defines preview servers for Claude Code's browser pane: `game-dev` (5173), `game-dev-alt` (5174, or the next free port, for when 5173 is taken by another session) and `game-preview-build` (4173).
- Built with Node 25.6.1, npm 11.10.0, Git 2.47.1 on Windows 11.
- `dist/`, `node_modules/` and `public/generated/` are build output and are git-ignored. Never edit `public/generated/` by hand: `scripts/content-lib.mjs` rewrites it from `content/` and `customization/`.
- The CSP tag is added only to the built site (`vite.config.ts` replaces `<!--CSP-->` in `index.html`). Check "no other network requests" with `npm run preview` and the browser's Network tab, not with the dev server.
- No automated tests yet (deferred by the team). Changes have been verified by playing in the browser.

---

## 3. What the prototype plays

The code follows the second planning session's flow from the lock screen to the end of the main part, on three routes: the ads refused, OTTO installed with folder access given, and installed with access refused. Themes C, D and E are not built (step 3), so on the OTTO route the main part ends early (see §4). All story text is placeholder, adapted from Inês's script and softened where [STORY_CONFLICTS.md](STORY_CONFLICTS.md) asks.

1. The setup screen asks for both names and pronouns (with a short "prototype" note).
2. The laptop boots to the friend's **lock screen**, laid out as in Inês's prototype: her birthday photo (`customization/lockscreen.jpg`) is the wallpaper, shown whole over a blurred copy of itself so its camera date stamp (10/26/'25) stays visible, and the PIN box (the friend's initial, name, *PIN*, *Unlock*) sits in the middle of the screen. The photo is moved right (`photo_position: "94% 50%"`) so the box hides the face. The PIN box is a text box shown as dots, so the browser doesn't offer to save it as a password. Its own Shut down button. Inês's intro plays as thoughts; the objective note says *Unlock her laptop*. The PIN is the date (any of `1026`, `10/26`, `102625`, `2610`…). "I got in!", then *Find her digital will*.
3. **Locked files** show a lock badge in the explorer and open a password box. Capitals, accents, spaces and punctuation don't count. After the 2nd wrong attempt, the puzzle's hint plays once as a thought; the answer is never given. The right code unlocks the file for good and opens it.
4. **The will** is in `Documents/Important Stuff/`, locked by the album (*Paper Lanterns*, from the photo `Photos/vinil_novo.svg`). Opening the password box plays the protagonist's thought ("That's easy: *Blue Hours*!"); the protagonist then types *Blue Hours* into the box and submits it (`guess_code`), it is refused (it counts as one wrong attempt, so the hint comes after one more), and a confused thought follows ("Wrong? That can't be right…"). Unlocked: "Oh… it was this one?", the will opens, *Read and close it*. Closing it plays the thoughts and the flashback, then *Go through her files*.
5. **Theme A:** an OTTO ad opens 1 s later (a modern window, *Install* and *Ignore* equal, no close button). Each *Ignore* is saved and plays a thought; the next ad comes 1 s after the dialogue box is free. Ignoring the 4th is final (decision `A` → `A_refuse`): a thought, and the closing scene is set to the refusal one.
6. **Theme B:** *Install* on any ad (`A_install`) opens OTTO's installer: a progress bar, then decision `B` (*Allow* / *Don't allow*, Photos, Notes and Music as one group) in the dialogue box, asked once. Either answer finishes the install: OTTO's desktop and tray icons appear and the chat opens with `opening_access_given` or `opening_access_refused`. With access given, the protagonist's thought "It doesn't sound like her at all…" plays mid-chat, before the player sends "She doesn't talk like that.", as in Inês's script.
7. Once theme A is over (flag `ads_over`), the three other locked files appear: the cousin chat (the pet's name, in `Notes/notes.txt`), the best-friend chat (the band, in the cousin chat) and the diary (a placeholder code: the day of the Sintra trip, from `chat_export_2023.txt`). Closing an unlocked file plays its thoughts (and flashback), then its **decision box**: *Share with OTTO / Keep private / Delete* with OTTO, *Delete file / Don't delete file* without. *Delete* removes it; *Share* plays that file's OTTO conversation, then the protagonist's thoughts. The best-friend conversation follows Inês's script: after "Sorry, I'll try not to mention Alex again." OTTO adds "Believe me, I'd rather go out with you.", the thought "This is more like her" plays mid-chat, then the player sends "Yeah, I know."
8. **End of the main part:** on the refusal route, once all three files are decided; on the OTTO route (temporarily), once all three are decided and OTTO has finished talking. The developers' message "The game is now over. Please shut down the computer", then *Shut down the computer*. Free exploration follows; with OTTO installed, opening the playlist for the first time brings a short OTTO notification (the Sintra photo triggers nothing).
9. **Shut down** (taskbar or lock screen, always there) asks "Shut down the computer?". Before the end: black screen, "You ended the game early, so nothing was saved", the save is wiped. After the end: black screen, the route's closing scene, then a placeholder end screen until the reflection (step 4). Three closing scenes play: the ads refused (`closing_no_otto`); OTTO installed but no file ever shared (`closing_otto_unused`: OTTO asks, as a plain assistant, if it can help with anything else, and the protagonist says they never needed it); and at least one file shared (`closing_otto_kept`).
11. Flashbacks show the friend's portrait: `customization/portraits/female_happy.png` (from Inês's branch) for "she"; "he" and "they" still show the silhouette until the art team draws them. A dialogue entry can also show a background picture from `customization/flashbacks/` (`image:` in dialogue.yaml); none is used yet, the team will send them.
12. Every click on a button, a file or folder icon, a notification or the dialogue box makes a short click sound. A speaker button in the top-right corner of the screen (on every screen, the setup screen and the lock screen included) mutes only that click; the chime and the error sound still play. The choice is kept in this browser across refreshes and new runs.
13. After 45 s idle, the current objective's hint appears as a thought and the note pulses.

**Saving:** the whole state is saved when the run starts and at each decision, each ad ignored and each puzzle solved. A refresh restores it and plays that save point's event again (`game_started`, `decision_made`, `ad_ignored` or `puzzle_solved`), so what followed it comes back: the next ad, the installer, the thoughts. Windows that were open are not restored. Anything a trigger does *after* an `ask_decision` in the same `do:` list is not replayed; the checker warns about it.

**OTTO chat** plays `otto.yaml`: lines from OTTO or from OTTO-as-the-friend, the player's pre-written texts sent with one click, and `ask_decision` lines whose `next` picks the conversation that follows. Which conversation and line it is on is saved.

For debugging, the dev server exposes the running game as `window.__game` (not in the built site).

The `ines` branch has Inês's own prototype (lockscreen, puzzles, dialogue box, ads, captchas). It is a reference only: none of its code is used (GRILL_ME Q71).

### Checked in the browser (1 Dec 2026)

All three routes were played to the closing scene: refused (all four ads ignored; files deleted and kept), access given (installed on the 2nd ad; files shared and kept private, including a pronoun change to "he"), and access refused ("they"; every file deleted). After the team's feedback, also checked: the centred lock screen hides the face; the will's guess is typed and refused and the confused thought follows; a flashback with a test picture (removed afterwards) shows it behind the box and clears it after; the click sound fires on buttons, icons and the dialogue box but not on the empty desktop; with the mute button on, clicks are silent while the error sound still plays, and the muted state survives a refresh; the best-friend OTTO chat plays in the script's order; `npm run check` reports a misspelt `image:` name. Also checked: both puzzle hints after 2 wrong attempts, codes typed with other capitals and punctuation, a refresh with the will unlocked and with the installer waiting on B, OTTO's free-exploration comment (once per file), and Shut down from the lock screen. `npm run build` passes with no content problems and the console showed no errors.

---

## 4. Where the code differs from DESIGN.md

DESIGN describes the target. Where the code differs today:

| Topic | DESIGN | Code now |
|---|---|---|
| End of the OTTO route | after theme E | TEMPORARY: once every locked file is decided and OTTO's chat is idle (`end_otto_after_decision` / `end_otto_after_chat` in triggers.yaml); the closing scene is "kept OTTO" (`closing_otto_kept`) if any file was shared, or `closing_otto_unused` if none. Step 3 moves both after E. |
| Themes C, D, E | to be designed | not built (step 3) |
| The diary puzzle | a code and hint from the story team | placeholder: the Sintra trip date, `1908` (STORY_CONFLICTS #12) |
| Free exploration | minor OTTO comments on files not opened before | one placeholder comment (the playlist); the team adds more as triggers |
| End of the run | … → closing scene → reflection screen | a placeholder end screen instead of the reflection (step 4) |
| Screens before the laptop | language, warning, consent, survey, setup | setup only (step 4) |
| `survey.yaml`, `reflection.csv` | yes | neither exists (step 4) |
| Folder tree (§2) | target layout | `src/screens/` instead of `src/preflow/`. `src/otto/`, `src/reflection/`, `src/data/`, `db/` do not exist yet. Extra: `src/dom.ts`, `src/content/` (types and loader). The dialogue box is `src/os/dialogue.ts`, the lock screen `src/os/lockscreen.ts`, the password box `src/apps/code-prompt.ts`, the ads and installer `src/apps/otto-setup.ts`. |
| Build dependencies (§1) | js-yaml, csv-parse | csv-parse not installed yet. js-yaml 5 has no default export: use `import { load } from 'js-yaml'`. |
| Apps for `open_app` | explorer, otto-ad, otto-installer, otto-chat | `explorer`, `otto`, `otto_ad`. The installer is opened only by *Install* (decision A), not by `open_app`. |
| Resemblance level | on hold (GRILL_ME Q82) | removed with `granted` (nothing left to count); OTTO lines have one version |
| Saving on finish | finishing the reflection wipes names and progress, keeping the session code and run counter | Shut down wipes the whole save at once, before the closing scene; the run counter is always 1 (step 5) |
| Wrong attempts | not recorded (GRILL_ME Q92 is still open) | counted in memory only, for the hint; lost on refresh, so a hint can show again after a refresh |
