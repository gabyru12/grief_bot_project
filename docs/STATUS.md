# The Icarus Dilemma — implementation status

**Last updated:** 11 Dec 2026 (the lecturer's feedback and Beat Garden in ending 2, branch `andre/main`, built on `andre/conteudo-sexta`; not merged into `horror-direction`). What each session did is in [SESSION_LOG.md](SESSION_LOG.md).

This file says what the prototype does today and where the code differs from the design. Everything left to do, including deadlines and open decisions, is in [TODO.md](TODO.md). Update both whenever a milestone moves.

---

## 1. Read these first

| File | What it gives you |
|---|---|
| [README.md](../README.md) | how to install, run, check and build |
| [DESIGN.md](DESIGN.md) | the target design: story, themes A, B, C and E, file formats, state, reflection, database |
| [GRILL_ME_SESSION.md](GRILL_ME_SESSION.md) | every planning question with the team's answer. The third session (8 Dec, horror) wins over the earlier ones. |
| [SESSION_LOG.md](SESSION_LOG.md) | what each working session did and left open, newest first |
| [STORY_CONFLICTS.md](STORY_CONFLICTS.md) | retired, history only |
| [TODO.md](TODO.md) | everything left to do, by milestone (M0–M8), with deadlines and open decisions |
| this file | what exists today and where it differs from the design |

**Source documents (in `docs/`):**

| File | What it is |
|---|---|
| [IAS_OTTO_Guia_Cientifico_e_Requisitos_do_Jogo.pdf](IAS_OTTO_Guia_Cientifico_e_Requisitos_do_Jogo.pdf) | **The team guide** (in Portuguese): the research behind the game, the Spitale & Germani framework (9 dimensions, Tier 1/2), the story base, themes A–E, the rules the game must not break, and how the reflection works. **Research background only since 8 Dec 2026.** |
| [IAS_Project_Proposal_English-1.pdf](IAS_Project_Proposal_English-1.pdf) | **The team's project proposal**, "Beyond the Self: Identity, Consent and Digital Afterlife": case study (Project December, *The Jessica Simulation*), team roles, first idea for the game, bibliography. Its horror atmosphere, endings and allow/restrict/suspend/retire choices were replaced by the guide, and horror came back on 8 Dec. |
| [Project_Icarus_Dilemma.pdf](Project_Icarus_Dilemma.pdf) | **The course assignment**, "The Icarus Dilemma: Progress beyond Responsibility": deliverables (a blog-article report and a hands-on activity), grading, and the course deadlines (listed in [TODO.md](TODO.md)). |
| [prompt_for_building_os_interface.txt](prompt_for_building_os_interface.txt) | **The original build brief** for the web-desktop interface. Many of its features (terminal, drag-and-drop, forced cursor, six endings) were dropped in the planning interview; see [GRILL_ME_SESSION.md](GRILL_ME_SESSION.md). |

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
npm run test:db    # local check of the answers database (build first)
npm run export -- --remote   # pseudonymised CSVs of the collected answers
```

- `.claude/launch.json` defines preview servers for Claude Code's browser pane: `game-dev` (5173), `game-dev-alt` (5174, or the next free port, for when 5173 is taken by another session) and `game-preview-build` (4173).
- Built with Node 25.6.1, npm 11.10.0, Git 2.47.1 on Windows 11.
- `dist/`, `node_modules/` and `public/generated/` are build output and are git-ignored. Never edit `public/generated/` by hand: `scripts/content-lib.mjs` rewrites it from `content/` and `customization/`.
- The CSP tag is added only to the built site (`vite.config.ts` replaces `<!--CSP-->` in `index.html`). Check "no other network requests" with `npm run preview` and the browser's Network tab, not with the dev server.
- No automated game tests yet (deferred by the team). Changes have been verified by playing in the browser. The answers database has its own scripted check, `npm run test:db`.

---

## 3. What the game plays

Updated 8 Dec 2026 (branch `horror-direction`). The flow, themes and endings are in [DESIGN.md](DESIGN.md) §0, and all are built. A run is saved at each decision, ad ignored and puzzle solved; a refresh restores it.

**Checked in the browser (8 Dec, before the team's new script):** scripted runs reached all three endings and the reflection, including four ads refused, folder access refused, a captcha cancelled and OTTO uninstalled, with no errors; `npm run build` passes. The scripts unlocked files and clicked through directly, so **nobody has yet played it by hand**: pacing, sounds, glitches, *Reduce flashing* and the *Uninstall* button in OTTO's header still need that.

**After the team's new script (8 Dec):** ads, access refusal, theme C and the endings changed; scripted runs covered the main routes, and some edge cases are untested (see [SESSION_LOG.md](SESSION_LOG.md)).

**After the second play-test (8 Dec):** ads, folder access, theme D, the uninstall plea and flashback portraits changed (see [SESSION_LOG.md](SESSION_LOG.md)).

**After the answers database (9 Dec):** the end screen has two optional written boxes (a fixed question about griefbots, and one for the developers) in place of the reflection's open question; the record sent has the new shape (`run`, `feedback`, survey on the first run only); every browser keeps one random code, so replays are sent as `run` 2, 3…; *Withdraw my answers* asks twice; the consent text is a new draft. Details: [DATA_DICTIONARY.md](DATA_DICTIONARY.md), DESIGN §6, the README. Committed as `d23d190` and deployed: the site (Worker `grief-bot-project`) serves it, and the EU D1 database `icarus-dilemma` exists (id in `wrangler.jsonc`).

**Data ready for collection (10 Dec, branch `andre/dados-sexta`, not merged):** OTTO uninstalled before every file was decided now ends the main part after the last file decision (it used to never end); a finished run survives a refresh or a closed tab (the reflection comes back); answers kept in the browser because the server was down are offered again when the game opens, and still use up their run number; the record (v2) adds `minutes_main`, `consent_version` and the first option of each decision (`db/migrations/0002_record_v2.sql`); `app_version` is the build time; *Withdraw* says whether anything was deleted. `npm run test:db` passes 42 checks on a local D1 with migrations 0001 and 0002. **Migration 0002 must be applied to the real database before this branch is merged** (README).

**Content for Friday (10 Dec, branch `andre/conteudo-sexta`, not merged):** the end-of-game message (`game_over`) is a thought of the protagonist, and the Shut down button pulses while the objective is *Shut down the computer* (a steady highlight with *Reduce flashing*); the "she" flashbacks have three new portraits, including the first `female_normal.png`; `npm run stats` prints the results for the class. Rui's new rhythm game was analysed, not integrated (SESSION_LOG).

**Ending 2 after Beat Garden (11 Dec, late):** winning shows no results; black screen, OTTO (back sprite) fades in and breaks down, then decision `G`: erase everything (`closing_otto_erased`), keep all (`closing_otto_spiral`), or delete OTTO and respect the will (`closing_will_kept`); each ends the game at once. Losing or quitting still leads to OTTO asking for the files.

**OTTO's website and introduction (11 Dec evening):** ads say *Visit Site* / *Ignore*; the site is a modal old-Windows window (*Install* = A, *Not now* or close = ignore); after decision B Rui's cutscene plays with a Skip button and five unrecorded questions; Beat Garden plays Rui's whole song (3 min 35 s); the four "believe" branches add an invented, uncheckable detail (details in SESSION_LOG).

**The lecturer's feedback and ending 2 (11 Dec, branch `andre/main`, not merged):** consent `c3`; English-only content; no puzzle-answer highlights; the story team's diary; picture captchas (the lamb, Goya's *Saturn*); new photos, and the will's album follows the friend's pronouns; theme D and `S_D` removed (C leads straight to E; four survey questions); ending 2's invitation is decision `R`, and both answers open **Beat Garden**, Rui's rhythm minigame (`src/minigame/`: the whole song *Hero*, 3 min 35 s, then OTTO asks for the missing files). No new migrations. Checked: `npm run check`, `npm run build` (`dist` 19 MB, 13 MB of it Beat Garden's song and sprite sheets, which load only when it starts), `npm run test:db`, and, for Beat Garden, scripted runs in headless Chrome (quitting, losing, Shut down with Cancel and with Shut down, *Reduce flashing* to the end, the three pronouns). **Not played by hand yet** (checklist in SESSION_LOG, 11 Dec).

**Survey, reflection and analysis page (11 Dec, branch `with_otto_intro`, not committed):** the four survey items now ask what the player *would do* ("agree" = "I would resist"; same ids, same scale); the reflection rows name what happens in the game, each file has its own text, and each row can carry an unchecked one-line `research` pointer, shown under "What the research says". A private analysis page (not in the repo) reads the `npm run export` CSVs and compares what people said with what they did. Not validated by the research team; the reflection page has not been seen in a playthrough.

**Not done:** the migrations on the real database (0001 may already be applied; 0002 is not), and a send, read-back and withdrawal against it; hand play of the new end-of-run paths (checklist in [SESSION_LOG.md](SESSION_LOG.md), 10 Dec); English only; reflection rows not validated; the consent text and the two box questions await the team's review.

---

## 4. Where the code differs from DESIGN.md

- The reflection is YAML (`reflection.yaml`), not CSV.
- DESIGN sections after §0 predate the horror direction.
- The run counter was dropped from the saved record on 8 Dec and came back on 9 Dec, with a per-browser code (DESIGN §6.4).
- DESIGN §6 now describes D1; the `question` field in `reflection.yaml` rows is unused.

**itch.io build (17 Dec, merged into `horror-direction` to be deployed):** `npm run build:itch` makes a version that itch.io can host and that sends answers to the Cloudflare site (README). Not yet tried on itch.io.
