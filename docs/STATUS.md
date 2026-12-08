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
| [IAS_OTTO_Guia_Cientifico_e_Requisitos_do_Jogo.pdf](IAS_OTTO_Guia_Cientifico_e_Requisitos_do_Jogo.pdf) | **The team guide** (in Portuguese): the research behind the game, the Spitale & Germani framework (9 dimensions, Tier 1/2), the story base, themes A–E, the rules the game must not break, and how the reflection works. **Research background only since 8 Dec 2026.** |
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

## 3. What the game plays

Updated 8 Dec 2026 (branch `horror-direction`). The flow, themes and endings are in [DESIGN.md](DESIGN.md) §0, and all are built. A run is saved at each decision, ad ignored and puzzle solved; a refresh restores it.

**Checked in the browser (8 Dec):** scripted runs reached all three endings and the reflection, including four ads refused, folder access refused, a captcha cancelled and OTTO uninstalled, with no errors; `npm run build` passes. The scripts unlocked files and clicked through directly, so **nobody has yet played it by hand**: pacing, sounds, glitches, *Reduce flashing* and the *Uninstall* button in OTTO's header still need that.

**Not done:** the Cloudflare functions are untested (until deployed, answers stay in the player's browser; open the game with `?export` to download them); English only; reflection rows not validated.

---

## 4. Where the code differs from DESIGN.md

- The reflection is YAML (`reflection.yaml`), not CSV.
- DESIGN sections after §0 predate the horror direction.
- The run counter was dropped from the saved record.
