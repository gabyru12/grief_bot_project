# The Icarus Dilemma — TODO

**Last updated:** 9 Dec 2026 (the answers database).

Everything left to do for the project, in one list. Tick a box when the item is done. [STATUS.md](STATUS.md) describes what is built and where the code differs from the design; [DESIGN.md](DESIGN.md) describes the target game. The milestone labels (M0–M8) are the ones the other documents refer to.

---

## Now (horror direction, 8 Dec 2026)

This section replaces any item below that conflicts with it (realistic tone, guide compliance, `reflection.csv`, Supabase).

- [x] Horror features, themes C, D, E, three endings, captchas, imagined lines
- [x] Content warning, consent, survey, reflection, answer summary, local saving and `?export`
- [ ] Team plays all routes by hand and edits the text (first play-test: refuse route, fixed 8 Dec)
- [ ] Replay the install and uninstall routes after the play-test fixes, now through *Visit Site*, the website, the introduction (with and without Skip) and the new "believe" lines
- [x] Consent text redrafted (9 Dec): random code, pseudonymous, host sees the IP, EU storage, kept until 31 Jan 2027, withdrawal button. **Awaiting team review.**
- [x] Consent `c3` (10 Dec, the lecturer's feedback): the code and withdrawal paragraphs reworded (`consent_code`, `consent_withdraw` in `ui.yaml`). **Awaiting André Góis's review.**
- [ ] Team reviews the consent text and the two written-answer questions in `content/en/ui.yaml` (`feedback_theme_question`, `feedback_game_question`)
- [ ] Research team validates `content/en/story/reflection.yaml` and the survey. **11 Dec:** the survey was reworded ("agree" = "I would resist") and the reflection rows made specific, with a new unchecked `research` line per row: check every one
- [ ] Play the new routes by hand (SESSION_LOG, 8 Dec, team script): finales, evidence guides, late install, refresh mid-finale
- [ ] Check the Project December summary against Fagone's Chronicle article
- [ ] Decide the objective: keep *Feed all her data to OTTO*, or the script's flickering *Delete her data*
- [x] Cloudflare: `name` in `wrangler.jsonc` is the dashboard's Worker (`grief-bot-project`), the D1 database is made with `--jurisdiction=eu` and its id is in `wrangler.jsonc`, the site is deployed (`d23d190`)
- [ ] Before merging `andre/dados-sexta`: apply the migrations to the real database (`npx wrangler d1 migrations apply icarus-dilemma --remote`: 0001 if not yet, and 0002); then merge, play to the end, send, check the row, withdraw, check it is gone; before the class, `DELETE FROM participants` (README)
- [ ] Hand-check the end-of-run paths of 10 Dec (checklist in SESSION_LOG): early uninstall reaches the reflection, refresh on the reflection, server down then resend, withdrawal messages
- [x] `npm run stats` for the class discussion (10 Dec, branch `andre/conteudo-sexta`)
- [x] The `game_over` message is a thought of the protagonist and the Shut down button pulses at the end (10 Dec, branch `andre/conteudo-sexta`). The puzzle-answer highlights added the same day were removed on 11 Dec: the lecturer prefers players to read the texts.
- [ ] Hand-check the 10 Dec content changes (checklist in SESSION_LOG): the four highlights, the end message and the pulse with and without *Reduce flashing*, a flashback with each "she" portrait
- [ ] Rui's rhythm game in ending 2: decide whether the player plays (the protagonist says "No" in `ending_kept`), replace the music *Hero* (third-party song and lyrics), redraw the Windows-style icons in the miss frames, fix the monster's empty miss frame, and respect *Reduce flashing*; plan in SESSION_LOG (10 Dec). Not before Friday.
- [ ] After collection: `npm run export -- --remote`, read `feedback.csv`, wipe the database on or after 31 Jan 2027 (README)
- [ ] Remove the unused `question` from each row of `reflection.yaml` and from `ReflectionRow` (the reflection's open question box is gone)
- [ ] Portuguese translation
- [ ] Blog article (by 20 Dec): explain the horror direction and why a refusal still holds

- [ ] itch.io version (branch `itch-build`, 17 Dec): ~~apply the migrations, deploy the Worker, build with the site's address~~ (done), upload as a draft, test sending and withdrawing, review consent `c4`, disclose generative AI, then make public

## Deadlines

From the course assignment, [Project_Icarus_Dilemma.pdf](Project_Icarus_Dilemma.pdf):

- [x] **5 Oct 2026:** case-study PDF on Moodle (the project proposal, [IAS_Project_Proposal_English-1.pdf](IAS_Project_Proposal_English-1.pdf)).
- [ ] **4 or 11 Dec 2026:** final presentation in class, 30 minutes at most: the case study, then the game run as the hands-on activity. The game must be deployed by then (M8).
- [ ] **20 Dec 2026:** final delivery, a link to the blog article on Moodle (after the presentation feedback).
- [ ] **December 2026:** collect and analyse the players' answers. M4–M7 must be done and deployed before collection starts.

---

## Open decisions

- [x] Hosting: **Cloudflare** (chosen by the team).
- [x] Story source: Inês's script on the `ines` branch; `main` stays the code base, and none of her code is used (GRILL_ME Q68–Q71).
- [x] Database provider: Cloudflare D1 behind a Worker with static assets (the project is not a Pages project), EU jurisdiction (fifth session, 9 Dec; deployed 10 Dec, record v2 waiting on `andre/dados-sexta`). DESIGN §6 is rewritten.
- [ ] Ask the lecturer whether the public survey needs ethics approval.
- [ ] Team review of the draft content-warning and consent texts (they are not legal advice).

**Still to design (left open in the second session; bring these up again):**

- [x] **Theme C** (identity and memories): a separate OTTO conversation, still to be thought out (Q83).
- [x] **Theme D** (OTTO acting on its own), including Inês's rhythm-game idea, which depends on it (Q84). **Removed on 11 Dec** (the story team's decision), with its survey question `S_D`: C leads straight to E.
- [x] Ending 2's invitation is a decision box (`R`, 11 Dec): *Okay. Just one time, though.* / *No. Stop messaging me.*; the rhythm game opens either way (the exception to "a refusal holds", DESIGN §0). Dev shortcut: `?ending2` (`npm run dev` only).
- [x] Winning Beat Garden ends the game: no results, OTTO's breakdown, decision `G` with three immediate endings (11 Dec). [ ] The story team rewrites `otto_breakdown`, `closing_otto_erased`, `closing_otto_spiral` and the `G_*` reflection rows; play all three endings by hand.
- [x] **Beat Garden** in ending 2 (11 Dec): Rui's rhythm minigame (`src/minigame/`), 60.7–99.1 s of *Hero* with the monster sheets; finishing, losing and leaving all lead to OTTO asking for the missing files. Shut down and *Reduce flashing* work during it (DESIGN §3.3).
  - [ ] Play it by hand (checklist in SESSION_LOG, 11 Dec): only scripted headless runs so far.
  - [x] Origin of `Hero.mp3`: Rui's own work (the user, 11 Dec). Record it in DESIGN §8.
  - [ ] Decide whether to remove the old rhythm game (`openRhythmGame` in `src/apps/horror.ts`, `open_app: rhythm_game`, the `.rhythm` CSS, `rhythm_score` in `ui.yaml`): nothing opens it any more. `rhythm_title` ("Beat Garden") stays: the minigame uses it.
  - [x] Rui's six `otto_*` sheets, ported on 11 Dec (the user confirmed all the drawings are Rui's own).
  - [ ] `Desktop/old_game.exe` (since the first prototype) still opens nothing; Rui's version starts the minigame from it (left out on purpose).
- [x] **Theme E** (continue or end), including Inês's Uninstall button. On the OTTO route the game ends only after E (Q85, Q97).
- [ ] **Resemblance meter** ("how well OTTO knows them"), and whether the low / medium / high level stays (Q82).
- [x] **What is saved and sent** to the database: ads ignored, each file's fate, and so on (Q92). This also fixes the reflection's action ids and DESIGN §4.1 and §6.3.
- [x] **Captchas**: left out for now; may come back (Q86).
- [ ] **Delete on every file**, not only on newly unlocked ones (Q99).
- [x] **The reflection screen's design**: a separate screen outside the laptop (Q105).

---

## Content from the team

Everything in `content/` is placeholder until these arrive. Real texts can replace placeholders at any time without code changes.

- [ ] Inês and Rui reword the lines listed in [STORY_CONFLICTS.md](STORY_CONFLICTS.md) and write the new text it lists (the *Delete / Don't delete* moments, the four ads, the developers' messages, the closing scenes).
- [x] Story text for themes C, D and E (none exists yet).
- [ ] The diary puzzle's code and hint (today a placeholder: the Sintra trip date, `1908`).
- [ ] Replace the placeholder puzzle answers and names chosen in step 2: the wrong album guess *Blue Hours* (the will's album is now a real record per friend's pronouns, from Inês's photos, 11 Dec), the pet *Biscoito*, the band *The Quiet Tides*, the cousin *Marta*, the best friend *Bea*, the rhythm game *Beat Garden*. Each answer lives in a `locked:` block (`_meta.yaml`, or the lock screen's in `story/objectives.yaml`) and in the file or photo that gives it away.
- [ ] More of OTTO's minor comments for free exploration (today one: the playlist; the Sintra photo stays silent on purpose), as `file_opened` + `first: true` triggers.
- [ ] Confirm the source and licence of every image marked **to confirm** in DESIGN §8 (for example `customization/lockscreen.jpg` and the captcha `lamb.jpg`).
- [x] Diary text by the story team (10 Dec), with `{player.name}` and *Beat Garden*; `check_diary` quotes its new sentence. The years are written "XX13": **waiting for the team**.
- [x] Captchas 2 and 3 are pictures cut into 3×3 squares (`image:` in `captchas.yaml`): `lamb.jpg` ("Select all squares with {friend.name}") and Goya's *Saturn* ("Select all squares with you"). The lock-screen photo looks like a real person's photo; DESIGN §8 asks for no real people and team-owned media.
- [x] Friend portraits for flashbacks by pronoun and mood.
- [x] `female_normal.png`, with new `female_happy.png` and `female_annoyed.png`, (10 Dec, 736×1308 like the other sets; author in DESIGN §8)
- [ ] Record the source and licence of the portraits
- [ ] Flashback background pictures (the team will send them): put each in `customization/flashbacks/` and add `image: <file name>` to its entry in `story/dialogue.yaml`. Add each to the table in DESIGN §8 with its source and licence.
- [ ] The confused thought after the will's wrong guess (`will_guess_wrong` in `story/dialogue.yaml`) is placeholder text: Inês's script has no line for it.
- [ ] Research rows for `reflection.csv` (André Góis, Rafael Balinha). The placeholder rows are **not** scientifically validated.
- [ ] Wording of the 4 survey questions, one per theme, on a 5-point agree/disagree scale (Rui).
- [ ] Media for the friend's disk: photos (including the friend holding the album), voice notes (MP3), video (MP4, H.264/AAC), at most about 10 MB each, no real people. Add each new asset to the table in DESIGN §8 with its source and licence.

---

## M0 — Project setup

- [x] Git repository.
- [x] Vite 8, TypeScript 7, js-yaml 5.
- [x] Content build (`content/` → `public/generated/`) and plain-English checker (`npm run check`, also runs on every dev start and build).
- [x] Content-Security-Policy, added to the built site only.

## M1 — Desktop shell

- [x] 1280×720 stage scaled to the window, with black bars.
- [x] "Please enlarge the window" note under 1024 px.
- [x] Desktop icons, taskbar, windows (open, close, minimise, focus).
- [x] ~~Exit button on every screen~~ (replaced by Shut down, below).
- [x] Sound effects synthesised with the Web Audio API.
- [x] A click sound on every click on something clickable (team feedback, 1 Dec).
- [x] A mute button for the click sound in the top-right corner of the screen (only the click; the chime and the error sound still play). Kept in this browser.
- [ ] Decide, after playing, whether the click sound needs a lower volume.
- [x] Replace Exit with **Shut down** in the taskbar, always available and never disabled (with an OS-style "Shut down the computer?" confirmation). Before the main part ends: black screen, a developers' message ("You ended the game early, so nothing was saved"), wipe the local save, send nothing; the next visit starts anew. After it ends: black screen → the route's closing scene (chosen with `set_closing_scene` in triggers.yaml) → a placeholder end screen until the reflection (step 4). The lock screen has its own Shut down button.
- [x] **Dialogue box** for the protagonist's thoughts, flashbacks (sepia tint, portrait chosen by pronoun, neutral silhouette as fallback), decision boxes and developers' messages ("From the developers", own colour).
- [x] **Objective note** in the top-left corner.
- [x] **Lockscreen**: the birthday photo with the date (`customization/lockscreen.jpg`, PIN 1026); the code unlocks the laptop (`lockscreen:` block in the `unlock_laptop` objective). The PIN box is not a password field, so browsers don't offer to save it.
- [x] Lock screen laid out as in Inês's prototype (team feedback, 1 Dec): the photo is the wallpaper and the PIN box is in the middle, hiding the face (`photo_position`).
- [x] Flashback background pictures: `image:` in a dialogue.yaml entry names a picture in `customization/flashbacks/`; checker validates it.

## M2 — Disk, explorer and viewers

- [x] `disk/` folder → in-game file system, with optional `_meta.yaml` per folder.
- [x] File explorer.
- [x] Text, document (`.pdf.md`), image, audio and video viewers; unsupported files refuse to open.
- [x] Accents in file and folder names.
- [x] **Locked files**: `locked: { code, prompt, hint }` in `_meta.yaml` (`code` may be a list; capitals, accents, spaces and punctuation don't count); a password box instead of opening; one hint as a thought after 2 wrong attempts; the answer is never given. Checker validates it.
- [x] Move the will to `Documents/Important Stuff/`, locked by the album puzzle; lock the cousin chat (pet name, in Notes), the best-friend chat (band, in the cousin chat) and the diary. New folders `Photos/`, `Notes/`, `Music/` (theme B's group); `Pictures/` and `Papéis/` are gone.
- [x] `hidden_until: <flag>` (was `unlock`) hides a file or folder until a flag is set; the locked chats and the diary appear after the ads.
- [x] `delete_file`: removes a file from the disk for good (`state.deleted`).
- [ ] Add an MP3 and an MP4 to the sample disk and test the audio and video players with real files.

## M3 — Engine

- [x] Event bus, trigger runner, notifications, idle hints.
- [x] Text tokens for names, pronouns and gender variants.
- [x] ~~Resemblance level (low / medium / high)~~: removed in step 1 with `granted` (it had nothing left to count). On hold, see "Still to design".
- [x] Session code (12 characters, `crypto.getRandomValues`) and run counter.
- [x] **Remove chapters**: `chapters.yaml`, `start_chapter`, `end_chapter`, the `chapter` condition, `chapter_started`, `start:` and `ChapterSummary`. Triggers depend on events, flags, decisions and the objective only. (This replaces the old items about `start:`, `close_all` between chapters, per-chapter `once` resets and the `idle_hint` chapter condition.)
- [x] New trigger words (DESIGN §3.3): events `puzzle_solved`, `otto_installed`, `ads_refused`; actions `set_objective`, `show_dialogue`, `delete_file`, `end_main_part`; the `objective` condition. Add them to `EVENTS` / `ACTIONS` in `scripts/content-lib.mjs`. (Also added: the `game_started` and `chat_finished` events.)
- [x] Team feedback on step 2 (1 Dec): action `guess_code` (the protagonist types the will's wrong guess, then a confused thought); OTTO conversations can play a dialogue entry mid-chat (`{ show_dialogue: … }`); the best-friend OTTO chat gets its missing line and the thought in the script's place.
- [x] Step 2's trigger words: events `puzzle_opened`, `ad_ignored`; `first: true` on `file_opened`; conditions `files_decided`, `chat_idle`, `main_part_over`; action `set_closing_scene`; app `otto_ad`; decision `A` built in (`A_install` / `A_refuse`). `ads_refused` was dropped for `decision_made` → `A_refuse`.
- [x] Idle hints follow the current objective (`idle_hint` in objectives.yaml, shown as a thought).
- [x] **Persistence.** Save the full `GameState` after each puzzle solved and each decision taken, and restore it in `startGame` in `src/main.ts` (today `saveProgress` in `src/engine/state.ts` stores only `{ session, profile, chapter }`). Check: refresh mid-run and the state, open windows aside, comes back.
- [x] Reshape `GameState` (DESIGN §4.1): drop `chapter`, `granted`, `deletedCategories`, `willCarriedOut`; add `objective`, `unlocked`, `deleted`, `adsIgnored`, `mainPartOver`, `survey`.

## M4 — Screens before the laptop

- [x] Setup screen: both names and both pronouns (`src/screens/setup.ts`).
- [ ] Language screen: English / Português (today only `?lang=` in the URL).
- [x] Content warning: death and grief; a name will be asked and may be invented; names stay on the device; leave at any time; full screen recommended.
- [ ] Research consent: what is collected (DESIGN §6.3), that the provider sees the IP address, anonymity, withdrawal by code, 18+ confirmation, **Agree** / **Don't agree**. *Don't agree* ends without collecting anything.
- [x] Survey: the questions from `survey.yaml` (5 then, 4 since theme D was removed), stored in a new `state.survey`.
- [ ] Order: language → warning → consent → survey → names and pronouns → lockscreen.
- [x] Replays skip consent and the survey and ask for names again.
- [x] Remove the "this is a prototype" note from the setup screen (step 1 shortened it to "all story text is a placeholder").
- [ ] Check: declining consent stores nothing; the Portuguese screens show accents.

## M5 — Story flow and themes A–E

Story content lives in `content/<lang>/story/` (`dialogue.yaml`, `decisions.yaml`, `ads.yaml`, `otto.yaml`, `objectives.yaml`, `triggers.yaml`); nothing story-related is hard-coded in `src/`.

- [x] OTTO chat, now playing otto.yaml: the player's texts are sent with one click, and a line can open a decision box that picks what follows (step 1).
- [x] Decision boxes in the dialogue box (2–4 equal options, each option's consequence shown after the choice; `if_otto` / `if_no_otto` lists for file decisions).
- [x] Faded "memory" style for files marked `memory: true`.
- [x] Content loader and checker for the new story files; drop `chat.yaml` and `chapters.yaml`.
- [x] Remove the parents' note and its pop-up, and the "Carry out the will" button (`carry_out_will`, `will_carried_out`).
- [x] Opening: Inês's intro as thoughts over the lockscreen; objective *Unlock her laptop*.
- [x] Objectives: *Find her digital will* → *Read and close it* (on opening the will) → *Go through her files* (both routes, set when the will is closed) → *Shut down the computer*.
- [x] Decision boxes in the dialogue box; the OTTO chat can open one, and the chat replies that follow depend on the choice.
- [x] **A:** after the will is closed, the ad with *Visit Site* / *Ignore* (11 Dec: *Visit Site* opens OTTO's website, a modal window whose *Install* is decision A; *Not now* or closing it counts as ignoring) (equal, never disabled). Each *Ignore* brings the next ad 1 s after the previous one is dismissed (and the thought it triggers is read), up to four. Refusing all four is final.
- [x] **B:** installer asking once for Photos, Notes and Music as one group, *Allow* / *Don't allow*. *Don't allow* starts OTTO's plain-assistant opening; *Allow* starts the normal one.
- [x] **Unlocked files:** a decision box per file, after its thoughts when the file is closed: *Share with OTTO / Keep private / Delete* with OTTO, *Delete file / Don't delete file* without. One OTTO conversation per shared file, whatever happened at install.
- [x] **C, D, E:** build once designed (see "Still to design").
- [ ] **End of the main part:** refusal route, once every locked file has a decision (done); OTTO route, after E (step 3; until then it ends once every file is decided and OTTO's chat is idle). Then one developers' message ("The game is now over, please shut down the computer"), objective *Shut down the computer*, free exploration with only minor OTTO comments on files not opened before (done).
- [x] Closing scenes (2–4 lines: thoughts, plus OTTO's last lines if installed), shown over the black screen after Shut down: `closing_no_otto`, `closing_otto_unused` (OTTO installed, nothing shared) and `closing_otto_kept` (a file shared) play; `closing_otto_ended` is written for theme E.
- [x] Add the ad to `APPS` (`scripts/content-lib.mjs`) and `openApp` (`src/game.ts`) as `otto_ad`. The installer is opened only by *Install*, so it isn't an `open_app` word.
- [x] Check: play the refusal route, the OTTO route with access given, and with access refused.

## M6 — Reflection

Built on 8 Dec in `reflection.yaml` (not CSV); the unticked items below that mention CSV or "top 3 decisions" are superseded.

- [x] Design the reflection screen (a separate screen outside the laptop).
- [ ] Install csv-parse; load `reflection.csv` in the content build.
- [ ] Checker: unknown ids, missing rows for options in the game, empty required cells.
- [ ] Action ids, once the saved data is decided (the old `WILL_*` ids are gone).
- [ ] Pick the rows: final option ids plus action ids, sorted by `priority` (ties in A→E order), top 3, or 2 when fewer exist.
- [ ] Reflection content: decisions taken; values affected (dimensions and tier); one benefit and one risk; the three perspectives (person interacting, deceased person, company); "Before you played / In the game"; the open question with an optional answer box (500 characters at most, with a note asking for no names or personal details).
- [x] Reflection after the closing scene, replacing the placeholder end screen in `shutDown` (`src/main.ts`). (`showChapterEnd` / `ChapterSummary` are gone.)
- [ ] Decide what `state.chatLog` is for beyond redrawing the chat on resume: today it is neither shown nor sent.
- [ ] Check: playing the same route twice gives the same reflection.

## M7 — Data

- [x] Record's fields decided (fifth session) and DESIGN §6, the schema and [DATA_DICTIONARY.md](DATA_DICTIONARY.md) written.
- [x] `submitRecord(record)` / `withdrawRecord(code)` in `src/data/record.ts` (the interface was not needed).
- [x] LocalAdapter: stores records in the browser, with a hidden researcher export (JSON/CSV) at `?export`.
- [x] Summary screen ("this is exactly what will be sent"); send the record once; then show the session code with a copy button.
- [ ] Shutting down early, or finishing the reflection, wipes names and progress and keeps only the random code and run counter (the code and counter are kept; check that finishing wipes the names too).
- [x] Adapter for the chosen database (about half a day once the provider is chosen).
- [x] `db/migrations/0001_init.sql`; `npm run test:db` checks storing and reading back, replays, refused input, no free-text logging and withdrawal on a local D1 (the real database is untested).
- [x] Record v2 (10 Dec, `0002_record_v2.sql`): `minutes_main`, `consent_version`, `first_option_id`; `app_version` from the build time; withdrawal answers `deleted: true/false`.
- [x] A finished run is kept (`icarus.pending.v1`) until its end screen is left; answers kept in the browser are offered again when the game opens and use up their run number (10 Dec).
- [x] "Withdraw my answers" button on the end screen, with a two-step warning (no link on the start screen).
- [x] CSP unchanged: `connect-src 'self'`, because the browser calls only its own site (the Function talks to D1).
- [ ] Check: the Network tab of `npm run preview` (or `wrangler dev`) shows one request, `api/submit`.

## M8 — Guides, Portuguese and deployment

- [ ] `docs/CONTENT_GUIDE.md` for writers and researchers, covering the new story files. Check: a teammate adds a file, a thought and an OTTO line by following it.
- [ ] `docs/DEPLOY.md`: step-by-step Cloudflare hosting.
- [ ] Deploy to Cloudflare before the presentations.
- [ ] `content/pt/`, with missing text falling back to English (with a warning), and a check that its structure matches `content/en/`.
- [ ] Playtest checklist, including guide checks: no prompt repeats after a refusal; no button is disabled; every route reaches the reflection.
- [ ] Playtest: do players get stuck on a puzzle? The single hint never gives the answer (Q102).
- [ ] Time real runs: the guide (§13) asks for the experience, reflection and discussion to fit in 10–15 minutes (about 15, 20 at most, per the planning interview). Five puzzles may push this.

## Data collection and analysis (December)

See DESIGN §6.7.

- [ ] Collect answers through December.
- [ ] `npm run export -- --remote`; keep `run = 1` for the main analysis.
- [ ] Counts and percentages per option (A–E and each file decision).
- [ ] Survey answer distributions, and cross-tables of survey answer by final choice for the same theme (descriptive only).
- [ ] Compare the refusal and OTTO routes (installs, and after how many ads).
- [ ] Code the free-text answers by theme, by hand.
- [ ] Use the results in the class discussion and the blog article.

## Final report (blog article)

Sections required by the assignment (part B):

- [ ] Context and problem definition (Project December, *The Jessica Simulation*; the actors involved).
- [ ] Technical aspects of how griefbots are built and deployed.
- [ ] Outcomes and implications: benefits, harms, who carries the risks.
- [ ] Societal response and critical reflection.
- [ ] Design of the practical activity (the game) and what the collected answers showed.

## Later, if wanted

- [ ] Automated tests (deferred by the team).
- [ ] OTTO mascot to replace the logo.
- [ ] Email or WhatsApp-style apps on the laptop.
- [ ] Optional language-model layer for OTTO (DESIGN §7).
- [ ] Self-hosted font under the SIL Open Font License.
