# Game TODOs from the implementation spec

Do not fill these in by guessing. The author should decide them or add the missing text to `Ideas - AI&Sct.txt`.

## Open story and mechanics decisions

- [ ] Specify how the player deletes data on the ethic route, including which photos may remain.
- [ ] Specify what triggers Ending 2.
- [ ] Specify the outcome and sequence when OTTO is uninstalled after files have been fed.
- [ ] Confirm whether installing OTTO and feeding no sensitive files ends like the ethic route.
- [ ] Decide whether OTTO remains available after the player refuses all ads.
- [ ] Decide whether folder permission prompts repeat forever on No. The phase description says to stop after four rejections; section 11 asks the author to resolve that conflict.
- [ ] Provide the diary's final code clue and where that clue is found. The temporary test code is `1234`.
- [ ] Confirm the game language and how pronouns should work in Portuguese.
- [ ] Choose the cousin, best-friend, Alex, Luke, band, pet, album and rhythm-game names. Keep the current editable placeholders until then.
- [ ] Provide the exact intro, lockscreen hint, ad, folder-permission, file-feed refusal and ending lines missing from the script.
- [ ] Provide the real wallpaper, photos, portraits and public-domain painting asset.
- [ ] Confirm the exact consent wording and how anonymous study records will be stored or collected.

## Current visible placeholders

- `content/settings.yaml`: album, pet, band and rhythm-game names.
- `content/en/disk/Documents/Personal/_meta.yaml`: diary code hint (`[DIARY CODE HINT — TODO]`); temporary answer `1234` is implemented for testing.
- `content/settings.yaml`: the three exact lockscreen hint lines are still needed.
- `content/en/disk/Documents/Important Stuff/_meta.yaml`: album code uses `{story.correct_album}`; the wrong guess remains `{story.wrong_album}`.

