# Session log

What each working session did, newest first. Add an entry at the end of every session. Current state: [STATUS.md](STATUS.md). Everything left: [TODO.md](TODO.md).

## 10 Dec 2026: data ready for collection (branch `andre/dados-sexta`, PR to `horror-direction`, not merged)

**Fixed:**
- **A route that never ended:** installing OTTO and then uninstalling it before every file was decided left the main part open for ever (`end_no_otto` needs `A_refuse`, and `removed_after_all_files` fires only when OTTO is removed). New trigger `removed_then_all_files` in `triggers.yaml` ends it after the last file decision; the closing scene is `closing_otto_removed` ("You removed OTTO."). Walked through by reading the triggers: install or refuse, uninstall before or after the files, every E answer, the panic and the automatic shut down all reach the end of the main part; no other open route found (a refresh in the middle of a sequence was not walked through).
- **Withdrawal tells the truth:** the server answers `deleted: true/false` (`meta.changes`), and the end screen says removed, nothing to delete under this code (`withdraw_not_found`), or server unreachable (then nothing is removed, not even in the browser).

**Added:**
- **The run is not lost:** *Shut down* after the main part keeps the finished run (`icarus.pending.v1`) until the end screen is left, so a refresh or a closed tab opens the reflection again. Answers kept in the browser because the server was down are offered again when the game opens (`resend_*` in `ui.yaml`), and the accepted ones are removed. A run kept in the browser also uses up its run number, so a replay never reuses it.
- **Record v2** (`db/migrations/0002_record_v2.sql`, nullable columns only): `minutes_main` (names screen to the end of the main part), `consent_version` (`c2`, from `ui.yaml`, stored with the consent answer) and `decisions.first_option_id`. Every decision now goes through `game.setDecision()`, which keeps the first option with `??=`. `shared/validate.js`, `worker/submit.js`, `npm run test:db` and `npm run export` know the new fields; a v1 record is still accepted.
- `app_version` is the build time, `YYYY.MM.DD.HHmm` UTC (`define` in `vite.config.ts`), instead of the constant `1.0.0`.
- `.gitattributes` (`* text=auto eol=lf`): the index was already all LF, so nothing was renormalised; the build no longer shows `shared/allowlist.json` as changed on Windows. The `allowScripts` block in `package.json` (added by André) is committed.
- Docs: DATA_DICTIONARY, DESIGN §6, README (setup done; migrations before the push), STATUS, TODO, and this log (the 9 Dec entry was out of date).

**Checked:** `npm run check`, `npm run build`, `npm run test:db` (42 checks, including the v2 fields read back, NULL for a v1 record, six new refusals, and `deleted` true then false). End to end on `wrangler dev` with a local D1 and migrations 0001 and 0002: the real `src/data/record.ts`, bundled for Node, sent a v2 record and a duplicate, kept a record in the browser with the server down and resent it, and withdrew (deleted, then not found, and failed with the server down): 22 checks.

**Not checked:** nothing was clicked in a browser; the real database (no `--remote` command was run).

**Hand checklist** (`npm run build`, then `npx wrangler dev`, after `npx wrangler d1 migrations apply icarus-dilemma --local`):
1. Install OTTO, uninstall it before deciding all three files, then decide the rest: the closing scene "You removed OTTO.", then the reflection; Send stores the run.
2. On the reflection (and on the "exactly what will be sent" screen), refresh: the reflection comes back; Send still works. After Send or Don't send, a refresh opens the game from the start.
3. Play to the "exactly what will be sent" screen, stop `wrangler dev` with the page still open, and Send: it says the answers are only saved in this browser. Start `wrangler dev` again (same address, so the same browser storage) and reload: the game offers to send them; *Send them* says they were sent, and the row is in the database.
4. Withdrawal, three cases. (a) Send, then *Withdraw my answers* → *Delete my answers*: "Your answers were removed.", and the rows are gone. (b) Send, then empty the table by hand (`npx wrangler d1 execute icarus-dilemma --local --command "DELETE FROM participants"`), then withdraw: "The server has no answers under this code, so there was nothing to delete." (c) Send, stop `wrangler dev`, then withdraw: "The server couldn't be reached, so nothing was deleted.", and the warning stays on screen.

**Next:** apply 0001 (if needed) and 0002 to the real database, merge, smoke test on the site, `DELETE FROM participants` before the class.

## 9 Dec 2026: the answers database (branch `horror-direction`, committed on 10 Dec as `d23d190`)

**Decided** (`/grill-me`, fifth session in [GRILL_ME_SESSION.md](GRILL_ME_SESSION.md)): D1 behind Pages Functions, five normalised tables, two fixed written-answer boxes, a per-browser code with replays flagged by `run`, withdrawal button with a two-step warning, retention until 31 Jan 2027, EU jurisdiction, allowlist validation, pseudonymised CSV export, drafted consent.

**Built:**
- `db/migrations/0001_init.sql` (replaces `db/schema.sql`), root `wrangler.jsonc` (Worker, `dist/` assets, D1 binding).
- `worker/index.js`, `worker/submit.js` and `worker/withdraw.js` (the handlers, as a Worker); `shared/validate.js`; `shared/allowlist.json` generated by `npm run content` from the content files (committed).
- Client: `src/data/record.ts` (per-browser code and run counter, new record shape), `src/screens/reflection.ts` (two boxes, two-step withdrawal), `src/main.ts`, `src/screens/pre.ts`, `content/en/ui.yaml` (new consent text, box and warning texts).
- `scripts/test-db.mjs` (`npm run test:db`), `scripts/export-data.mjs` (`npm run export`), `wrangler` as a dev dependency.
- Docs: new [DATA_DICTIONARY.md](DATA_DICTIONARY.md), DESIGN §6 rewritten, README "The answers database" (Cloudflare setup, collection, wipe), TODO and STATUS.

**Hosting:** the dashboard showed the project is a Worker with static assets, so Pages Functions cannot run and a dashboard binding is impossible. After trying both, the user chose to **keep the Worker project**: the handlers live in `worker/`, and the root `wrangler.jsonc` binds D1 and sends only `/api/*` to the Worker. The Worker `name` there (`ai-e-sociedade`) is a guess and must match the dashboard. *(10 Dec: set to `grief-bot-project` in `d23d190`, and the EU database exists.)*

**Found:** the code made a new session code on every run, so replays could not be linked; it is now kept in the browser.

**Checked:** `npm run build` passes; `npm run test:db` passes 31 checks (including that the game page is still served and GET on the API is refused) on a local D1 (stored and read back, replay under the same participant, duplicate send, ten kinds of bad input refused, nothing stored by refused requests, no free text in the server log, withdrawal empties all five tables, participant numbers not reused); `npm run export -- --local` writes the four CSVs with no session code; in the browser (dev server): the new consent text, both boxes, the "this is exactly what will be sent" record (an empty box is omitted, text is trimmed), the two-step warning with "Keep my answers" focused, and local withdrawal.

**Not checked:** nothing is deployed, so the real Cloudflare database, the EU jurisdiction, the binding from `wrangler.jsonc`, the Worker name, `migrations apply --remote`, and `npm run export -- --remote` are untested; the browser → Function path was tested with HTTP calls, not by clicking Send against `wrangler dev`; a full hand play to the reflection with the new screens; the server-failure message on withdrawal.

**Open:** consent wording and the two box questions need the team's review (and the lecturer's view on ethics approval); `question` in each row of `reflection.yaml` is now unused; if the first send fails (server down) a replay reuses `run = 1` *(fixed 10 Dec)*; the 31 Jan 2027 date was proposed by Claude.

## 8 Dec 2026: second play-test of the new script (branch `horror-direction`, committed and pushed)

**Changed:**
- Without OTTO, every file decision brings the next ad, and only ignoring an ad refuses OTTO. This fixes "It's gone. Finally." playing with no ad.
- Folder access has only *Allow*; the refused-access opening and its reflection text are gone.
- Theme D: *Allow* / *Don't allow*.
- The uninstall plea is written in OTTO's chat window.
- Flashbacks show the friend in the middle of the screen, by pronoun, with a mood per line (`mood:` in `dialogue.yaml`).

**Checked:** `npm run build`; in the browser: keeping all three files and ignoring each ad, the access box, the uninstall plea, the D options, the "he" and "she" portraits.

**Not checked:** the "they" portraits, mood changes line by line by eye, hand play.

**Open:** there is no `female_normal.png` (the happy one stands in).

## 8 Dec 2026: team script changes (branch `horror-direction`, committed and pushed with the entry above)

**Built**, from a new script by the team ([GRILL_ME_SESSION.md](GRILL_ME_SESSION.md), fourth session):
- Folder access refused: OTTO is a general assistant. The "noticed a photo" lines and their reflection text are gone.
- OTTO asks for "1 captcha" and waits for *OK* before the diary's three captchas.
- Without OTTO, one ad after the will, then one after each deleted file.
- New file `Documents/School/Project_December.pdf` (a real case; the content warning now says so).
- Theme C: four false claims, chosen by what was fed (best friend, cousin, diary, nothing). *Believe it* / *Find the evidence*, with highlighted icons and text.
- Ending 1 closing thoughts, ending 2 (invite, rhythm game, file popups, panic) and ending 3 (script texts, photos, accusations, automatic shut down).

**Checked:** `npm run build` passes. Scripted browser runs: refuse-and-delete; nothing fed then everything fed at the end; cousin only with deletions; diary only with a refused popup; all three fed. The scripts skip the passwords.

**Not done:** hand play (pacing, how readable the finales are, *Reduce flashing*); the best friend and diary evidence guides were not both walked through (the content check confirms the text exists); installing from a later ad, uninstalling mid-guide or mid-finale, and refreshing mid-finale are untested. The new reflection text is not validated.

**Open:** the script's objective ("Delete her data", flickering to "Delete all her data") is undecided. The Project December summary needs checking against the Chronicle article.

## 8 Dec 2026: horror direction (branch `horror-direction`, pushed later the same day)

**Decided** (`/grill-me`, recorded in [GRILL_ME_SESSION.md](GRILL_ME_SESSION.md), third session): the game is horror, OTTO is a company's product that turns on you when refused, a refusal always holds, and the team guide is no longer binding.

**Built** (`5c3ca58`): horror effects in the existing game, themes C, D and E, three endings, content warning, consent, survey, reflection, local answer saving with `?export`, and Cloudflare functions.

**First play-test, fixed** (`47f405e`):
- OTTO no longer sends messages when files are deleted after a refusal.
- Refusing OTTO and deleting every locked file ends with the friend, as imagined, saying thank you.
- The reflection no longer repeats sentences, lists every choice (also in the survey comparison) and shows only the tactics the player met.
- Uninstalling after the game is over no longer replaces the *Shut down* objective.

**Also:** removed the raw `setup_note` text from the names screen; brought the documents up to date.

**Checked:** `npm run build` passes. Scripted browser runs reached all three endings before the fixes; after them only the refuse-and-delete route was replayed. The scripts skip the puzzles.

**Not done:**
- Hand play of the install and uninstall routes (pacing, sounds, glitches, *Reduce flashing*, the *Uninstall* button).
- Cloudflare: nothing deployed or tested, so players' answers stay in their own browser. It needs the user's account.
- Research validation of `reflection.yaml` and the survey (the text was drafted by Claude).
- Portuguese translation (planned as its own session).
- Blog article (due 20 Dec). The presentation is 4 or 11 Dec, and the game must be deployed for it.
