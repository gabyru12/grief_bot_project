# Session log

What each working session did, newest first. Add an entry at the end of every session. Current state: [STATUS.md](STATUS.md). Everything left: [TODO.md](TODO.md).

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
