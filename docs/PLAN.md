# Implementation plan (1 Dec 2026)

The plan for building the design settled in the second planning session ([GRILL_ME_SESSION.md](GRILL_ME_SESSION.md) Q68–Q111), as described in [DESIGN.md](DESIGN.md) and listed in [TODO.md](TODO.md). Goal: all the **code** done on 1 Dec 2026, in five small steps.

> **8 Dec 2026:** the game changed direction to horror ([GRILL_ME_SESSION.md](GRILL_ME_SESSION.md), third session). Steps 1–5 below are history; the guide is no longer binding. What is left is in [TODO.md](TODO.md).

## How to work through it

- **Starting fresh (new chat):** read [SESSION_LOG.md](SESSION_LOG.md) first. (Before 8 Dec: read this file, then [CLAUDE.md](../CLAUDE.md) and the files it points to: [README.md](../README.md), [STATUS.md](STATUS.md), [TODO.md](TODO.md), [DESIGN.md](DESIGN.md), [GRILL_ME_SESSION.md](GRILL_ME_SESSION.md) (read the second session and both summaries), [STORY_CONFLICTS.md](STORY_CONFLICTS.md) and the guide PDF.)
- **Branches:** do step 1's work on a new branch named after it, `step-1-foundation`, created from `main` (the user's instruction, 1 Dec). For later steps, ask the user which branch to use.
- **One step at a time.** After each step, stop so the user can play and check it ("User checks"). Don't start the next step until the user says so.
- **After each step:** fill in its entry in the progress log below (what was built, what differs from the plan, what is left), tick the matching items in [TODO.md](TODO.md), and update [STATUS.md](STATUS.md) §3–4. Commit only when the user asks.
- **Inês's material:** her script is `Ideas - AI&Sct.txt` and her prototype is on the remote branch only: `git show "origin/ines:Ideas - AI&Sct.txt"` (there is no local `ines` branch). Her code is a reference only; never copy it in (GRILL_ME Q71). Her prototype has ideas worth reading before building a feature: `src/screens/lockscreen.ts`, the dialogue box, `askPuzzle` and the objective note in `src/game.ts`, the puzzle `_meta.yaml` files.
- **Story text** lives in `content/en/story/` or `_meta.yaml`, never in `src/`.
- **Reminders for the user:** at the start of step 3, list the open design items for C, D and E; at the start of step 5, list what is still undecided about the saved data (TODO.md "Still to design").

---

## Step 1: Foundation (engine and shell, no chapters)

- Remove chapters (`chapters.yaml`, `start_chapter`, `end_chapter`, the `chapter` condition, `chapter_started`, `start:`), the parents' note and its pop-up, "Carry out the will" (`carry_out_will`, `will_carried_out`, `willCarriedOut`), the Exit button and the chapter summary screen.
- Full game state saved after each puzzle solved and each decision taken; restored on refresh (DESIGN §4.1–4.2).
- **Dialogue box:** thoughts, flashbacks (sepia tint, portrait chosen by pronoun, neutral silhouette fallback), decision boxes, developers' messages ("From the developers", own colour).
- **Objective note** in the top-left corner; idle hints follow the objective.
- **Shut down** in the taskbar, always available, never disabled. Before the main part ends: black screen, developers' message ("You ended the game early, so nothing was saved"), local save wiped, nothing sent; the next visit starts anew.
- Load and check the new story files (`dialogue.yaml`, `decisions.yaml`, `ads.yaml`, `otto.yaml`, `objectives.yaml`, `triggers.yaml`); the new trigger words (DESIGN §3.3).

**User checks:** the game boots into the dialogue box and objective note; a refresh brings the run back; Shut down leaves cleanly from anywhere.

## Step 2: The main story (lockscreen, puzzles, themes A and B, ending)

- Lockscreen (birthday photo with the date) with Inês's intro as thoughts; objective *Unlock her laptop*.
- Locked files: code prompt, one hint as a thought after 2 wrong attempts, answer never given. The will (album, in `Documents/Important Stuff/`), the cousin chat (pet name, in Notes), the best-friend chat (band, in the cousin chat), the diary (placeholder code until the story team writes one).
- Objectives: *Find her digital will* → *Read and close it* (on opening the will) → *Go through her files* (both routes) → *Shut down the computer*.
- The will's flashback. Closing the will opens ad 1; each *Ignore* brings the next ad 1 s after the previous one is dismissed, up to four; *Install* and *Ignore* equal; refusing all four is final.
- Installer: one refusable group (Photos, Notes, Music), asked once. Two OTTO openings: access given / refused (plain AI assistant).
- Each unlocked file: decision box *Share with OTTO / Keep private / Delete* (OTTO installed) or *Delete file / Don't delete file* (not installed); one OTTO conversation per shared file, whatever happened at install.
- End of the main part on the refusal route (every locked file decided): one developers' message → free exploration (only minor OTTO comments on files not opened before) → Shut down → black screen → closing scene → a placeholder end screen until step 4.
- Closing-scene placeholder ideas (from the chat, to be rewritten by the story team):
  - refused OTTO: "The ads finally stopped." / "I left the photos where they were, and closed the laptop." / "Her parents can have it back now."
  - installed, then terminated: OTTO "Your data will be removed within 30 days. We're sorry to see you go." / thought "It didn't even say goodbye like her."
  - kept OTTO: OTTO "See you tomorrow? I'll be right here." / thought "It's late. I'll answer in the morning."

**User checks:** the refusal route, the route with access given, and the route with access refused.

## Step 3: Themes C, D and E (designed with the user)

- Nothing is decided yet (GRILL_ME Q83–Q85). Design each theme with the user in the chat first, then build it. Make no assumptions before that.
- On the OTTO route, the main part ends only after E (Q97).
- Inês's rhythm game (D) and Uninstall button (E) come in only if the design includes them.

**User checks:** each theme's choices, and that every choice has a visible effect.

## Step 4: The screens around the game and the reflection

- Before the laptop: language, content warning, research consent (18+, *Agree* / *Don't agree*), the survey questions (5 then; 4 since theme D was removed), names and pronouns. Replays skip consent and the survey. Remove the "prototype" note.
- Reflection screen, outside the laptop, after the closing scene; propose a look and let the user approve it. Content per DESIGN §4.3: `reflection.csv` (install csv-parse) and its loader and checker, row picking, decisions taken, values affected, one benefit and one risk, the three perspectives, "Before you played / In the game", the open question with the answer box. Placeholder rows marked as not validated.

**User checks:** both routes end on a reflection that matches the choices, and the same route gives the same reflection.

## Step 5: Database and saving the data

- First decide with the user what is saved and sent (GRILL_ME Q92).
- **Database: probably Cloudflare** (the user's preference, 1 Dec), since hosting is on Cloudflare. Likely Cloudflare D1 behind Pages Functions (for example `POST /api/submit` insert-only and `POST /api/withdraw`), so the browser only calls its own site and the CSP can stay `connect-src 'self'`. Confirm the choice with the user and check Cloudflare's current docs before building. DESIGN §6 (written for Supabase) is rewritten in this step.
- Build: the summary screen ("this is exactly what will be sent"), then the session code with a copy button; the local adapter with the researcher export (`?export`); the database adapter and schema; the "Withdraw my answers" link; the consent text updated to match the fields; `docs/DEPLOY.md`.
- The user creates the Cloudflare database (their account); then test insert-only, refused reads and withdrawal.

**User checks:** exactly one network request at the end, and the row appears in the database.

---

## Not code, so not finished in these steps

Story text and the STORY_CONFLICTS rewrites (Inês, Rui); the diary code; `reflection.csv` rows and survey wording (research team); portraits and media; the Portuguese translation; creating the database and deploying (the user's Cloudflare account); the ethics question to the lecturer; playtests and timing; the guide compliance review; the blog article.

---

## Progress log

| Step | Status | Notes |
|---|---|---|
| 1. Foundation | done, checked by the user (branch `step-1-foundation`, commit `ace2695`) | **Built:** chapters, the parents' note, "Carry out the will", Exit and the chapter summary removed; the new story files (`dialogue.yaml`, `decisions.yaml`, `ads.yaml`, `otto.yaml`, `objectives.yaml`, `triggers.yaml`) loaded and checked, with the new trigger words; dialogue box (thoughts, flashbacks with sepia tint and portrait/silhouette, developers' messages, decision boxes); objective note with idle hints as thoughts; Shut down in the taskbar; full state saved at the run's start and at each decision, restored on refresh; `delete_file` and `end_main_part`; OTTO chat rebuilt on `otto.yaml`. **Differs from the plan:** a refresh replays the save point's event (`game_started` / `decision_made`) so the follow-up comes back; Shut down asks "Shut down the computer?" first; new events `game_started` and `chat_finished`; resemblance level removed with `granted`; a placeholder decision `A` stands in for the ads so a decision can be tested. **Left for step 2:** lockscreen (*Unlock her laptop*), puzzles and `puzzle_solved` saves, moving the will, ads, installer, file decisions, `closing_scene` per route. |
| 2. Main story | done, checked by the user (branch `step-2-main-story`, from `step-1-foundation`, commit `44298e7`) | **Built:** the lock screen (birthday photo with the date, PIN, its own Shut down; `lockscreen:` in the `unlock_laptop` objective); locked files (`locked:` in `_meta.yaml`, password box, one hint as a thought after 2 wrong attempts, lock badge, `puzzle_opened` / `puzzle_solved`, saved); the will in `Documents/Important Stuff/` behind the album puzzle, with the wrong guess and "Oh… it was this one?"; new folders `Photos/`, `Notes/`, `Music/`; the four ads (`ad_ignored` saved, next ad 1 s after the dialogue box is free, A → `A_install` / `A_refuse`); the installer (decision B once, then `otto_installed` and the two openings); the cousin chat, best-friend chat and diary with thoughts, flashbacks, decision boxes, deletion and one OTTO conversation each; `files_decided` / `chat_idle` / `main_part_over` conditions; the end of the main part; free-exploration OTTO comments (`first: true`); route closing scenes (`set_closing_scene`). All three routes played in the browser. **Differs from the plan:** the locked chats and the diary are hidden (`hidden_until: ads_over`, renamed from `unlock`) until theme A is over, so each file's decision knows whether OTTO is installed; a file's thoughts and decision come when it is closed, like the will; *Go through her files* is set when the will is closed, before the ads; `ads_refused` is replaced by `decision_made` → `A_refuse`; the installer isn't an `open_app` word; placeholder answers were invented (*Paper Lanterns*, *Biscoito*, *The Quiet Tides*, diary `1908`); `.claude/launch.json` gained `game-dev-alt` for when port 5173 is taken. **After the user's first look (1 Dec):** the lock screen uses Inês's `lockscreen.jpg` (PIN 1026, the camera date stamp) shown whole over a blurred copy, and its PIN box is no longer a password field; the "she" flashback portrait is Inês's `female_happy.png` ("he" and "they" keep the silhouette, the user's choice); the Sintra photo's OTTO comment is removed; an OTTO route where no file is shared gets its own closing scene (`closing_otto_unused`). **Left for step 3:** themes C, D, E; then move the OTTO route's end and its closing scene after E (the temporary `end_otto_*` triggers, `closing_otto_unused` and `closing_otto_kept`). |
| 2b. Team feedback on step 2 | done, not yet checked by the user (branch `step-2-main-story`, not committed) | The uncommitted work from another session was discarded first (back to `bc0c509`). **Built:** (1) **click sounds**: a short synthesised click on every click on a button, file or folder icon, notification or the dialogue box (`tap` in `src/os/sound.ts`). Then, at the user's request, a mute button for it in the top-right corner of the screen: it mutes only the click (the chime and the error sound still play), shows a cross while muted, stays on every screen (it is on `.stage-overlay`, a layer above the stage) and is remembered in this browser (`icarus-click-muted` in localStorage). (2) **Flashback background pictures**: a dialogue.yaml entry with `image: <file name>` shows that picture from `customization/flashbacks/` behind the dialogue box while it plays (whole over a blurred copy, sepia in flashbacks); writers only drop the file there and write its name; the checker lists the files there when a name doesn't match. No picture is used yet (the team will send them). (3) **Lock screen** laid out as in Inês's prototype: the photo is the wallpaper (whole, over a blurred copy, so the date stamp stays visible) and the PIN box is in the exact middle; new optional `photo_position` (`"94% 50%"`) moves the photo right so the box hides the face; the clock is gone and the friend's initial avatar keeps the box tall enough to cover the eyes. (4) **The will's wrong guess**: new action `guess_code` types *Blue Hours* into the password box and submits it, then a new confused thought `will_guess_wrong` (placeholder: the script has no line). (5) **Best-friend OTTO chat**: OTTO's missing line "Believe me, I'd rather go out with you." (the script says "Believe it"); OTTO conversations can now play a dialogue entry mid-chat (`{ show_dialogue: … }`), so the thought "This is more like her" (`during_shared_best_friend_chat`, was `after_shared_best_friend_chat` after the chat) comes before "Yeah, I know.", as in the script. **Differs from the request:** the lock screen keeps the initial avatar (the prototype had none) to cover the face. **Also done (the user's go-ahead):** the access-given opening now plays the script's thought "It doesn't sound like her at all. It feels like I'm talking to any customer service ever." (`during_opening_access_given`) between OTTO-as-the-friend's first line and the player's "She doesn't talk like that." |
| Horror direction (steps 3–5 together) | built 8 Dec on `horror-direction`, not yet checked by the user | Horror in the existing game, themes C–E, three endings, warning, consent, survey, reflection (YAML instead of CSV), local answer saving with `?export`, and untested Cloudflare functions. |
| Play-test fixes | 8 Dec, `horror-direction`, commit `47f405e` | No OTTO messages after a refusal; thank-you ending; reflection lists every choice and only the tactics met. |
