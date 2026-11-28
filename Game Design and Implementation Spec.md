# Game Design and Implementation Spec

Psychological horror game about grief and AI, played on a simulated old computer. Written for the coding assistant. Draft 1.

## 0. Rules for the coding assistant (read first)

1. **The author’s script file is the single source of truth for all text.** Never rewrite, translate, shorten, “improve” or paraphrase any dialogue, popup, chat message, hint or objective. If a line is in Portuguese, keep it. If a placeholder appears (for example `-bandname-`, `-rhythm game name-`, `A random album`), keep it as an editable placeholder and list it in a TODO file. Do not invent replacements.
2. **Do not invent content.** If the script or this document does not say what happens, add it to the “Open decisions” list (section 11) and stop on that point. Do not guess.
3. **Keep text out of the code.** All dialogue, popups and file contents live in one data file (JSON or similar) that the author can edit. Code only reads it.
4. **Build in the phase order of section 10.** Finish and test each phase before the next. Do not build later phases early.
5. **Do not add features** that are not in this document (no extra minigames, menus, sound, achievements or tutorials).
6. **Reference prototype.** A working web prototype of phases 0 to 7 exists at https://claude.ai/artifact/JXXUGZsh2ApapkhCKLNh4z . Match its behaviour and look where this document points at it. It is a behaviour reference, not code you must reuse.
7. The existing base is a laptop-screen simulator. Build **on top of it**. Do not replace its window system, desktop or file explorer unless it cannot do what is required, and say so first.
8. Every important locked file, aside from the digital will, must have two options upon unlocking: to delete or to feed to Otto.

## 1. One-paragraph summary

The player’s friend has died in a car accident. Her parents ask the player to open her laptop and find her digital will. The will says she wants her photos kept and everything else deleted. An AI product called **Otto** offers to “bring her back” using her data. Installing Otto and feeding him her files is the violation the game studies: the player uses the friend’s private data, without her consent, to make her say things she never would, while Otto preys on the player’s grief. The player is never forced. Both routes must be equally well made so the results are fair.

## 2. Terms

| Term | Meaning |
| --- | --- |
| **Dialogue box** | Box at the bottom of the screen showing the player’s thoughts or spoken lines, including flashbacks. Used for every line labelled “Player:” or “Friend:” in the script. |
| **Otto chat** | A chat window with Otto. Used for every line labelled “(via text)”. |
| **Objective** | Short note at the top-left of the screen, changed by the script. |
| **Popup** | A small window that appears on its own (ads, permission requests). |
| **Locked file** | A file that asks for a code. Codes are found inside other files. |
| **Feed** | The player lets Otto read a file. Each feed needs the player to press Yes on a permission popup. |
| **Sensitive files** | The three locked files that count towards the endings: cousin chat, best-friend chat, diary. The Digital Will is locked but is not “fed”. |
| **Ethic route** | The player refuses Otto and Otto gives up. |
| **Otto route** | The player installs Otto. |
| **Flashback** | A remembered scene shown with the friend’s portrait and a warm tint. |

## 3. Variables and state

**Set once in the intro:** player name, player gender, friend name, friend gender. Gender controls pronouns only. The script is written with the friend as “she”; the code must replace pronouns and matching verbs (is/are, was/were, has/have) from the chosen gender. Names the player types are **not** logged.

**Fixed names** (not chosen by the player, placeholders until the author decides): cousin, best friend, Alex (the girl she dated), Luke.

**Game state to track:**

- `route`: none, ethic or otto
- `adsIgnored`: 0 to 4
- `foldersGranted`: which folders Otto may read (Photos; Notes and Music)
- `fed`: which of the three sensitive files were fed to Otto
- `opened`: which files the player has unlocked and viewed
- `objective`: current objective text
- `scriptsSeen`: which dialogue scripts have already played (each plays once)

## 4. Timeline and triggers

A **trigger** is the exact thing that starts a step. Do not start a step any other way.

### Phase 0. Intro

- **Trigger:** game starts.
- The lockscreen is visible behind the dialogue boxes. The log-on box is visible but inactive.
- Plays the intro dialogue from the script (the player’s explanation of the death and the parents’ request) and asks for names and genders.
- **Ends when:** the intro is finished. Then the objective becomes **Unlock her laptop** and the log-on box becomes active.

### Phase 1. Lockscreen puzzle

- The wallpaper is a birthday photo containing the date. Correct code: **1026** (month then day).
- Wrong code: the log-on box shakes and the code clears. Hints appear after the 2nd, 4th and 6th wrong attempt (hint wording comes from the script file).
- **Ends when:** the correct code is entered. The log-on box fades out and the desktop appears. The player says “I got in!” and the objective becomes **Find her Digital Will**.

### Phase 2. Exploring the desktop

- Desktop icons (left side): Photos, Notes, Music, Important Stuff, Chats.
- Photos, Notes and Music are open from the start. Important Stuff contains the Digital Will (locked). Chats contains the locked chats.
- Files have no time limit and can be opened in any order.

### Phase 3. Digital Will puzzle

- **Trigger:** the player clicks the locked Digital Will **for the first time**.
- The game then shows the code box. The player says the wrong album with confidence (script lines). The code box shows a message stating that the wrong album was rejected, plus the hint “My favourite album!”.
- The right album is visible in one photo of the friend holding it. The player must find it in Photos.
- The code check ignores capitals, spaces and punctuation.
- **Ends when:** the correct album is entered. The will opens.

### Phase 4. Will found

- **Trigger:** the will opens (first time only).
- Plays the will dialogue from the script, including the flashback (friend portrait and tint on, then off) and “Silly”.
- The objective becomes **Delete her data**.
- About one second after the dialogue ends, the first Otto ad appears (phase 5).
- Otto's add can be moved around, like a real laptop.

### Phase 5. Otto’s ads

- A popup appears with the first ad and two buttons: **Install** and **Ignore**.
- **Ignore:** the popup closes, a player thought plays, then another ad appears after about one second. The ads get more accusatory each time. Use the ad texts and player thoughts from the script, in order. There are four ads in total.
- **After the 4th ad is ignored:** Otto gives up. Route becomes **ethic** (phase 6A).
- **Install** (on any ad): route becomes **otto** (phase 6B).
- Log the number of ads shown and ignored.

### Phase 6A. Ethic route

- Otto stops. The player can now delete her data as the will asks.
- The deletion mechanic and ending are in the script as Ending 1. See sections 8 and 11.

### Phase 6B. Otto route

1. Otto’s chat window opens (it also gets a desktop icon). Otto introduces himself and says he needs her data. The script gives the text.
2. The objective **glitches** and becomes **Feed all her data to Otto**. Glitch is a visual shake or distortion of the objective note.
3. Permission popups, one after another: first the Photos folder, then the filler files (Notes and Music).
   - Buttons: **Yes** and **No**.
   - **No** brings the same popup back after about half a second, once more with more accusatory lines from Otto. After four rejections, stop.
4. After Yes, Otto says his first lines. The player thinks it does not sound like her, tells him so by text, and Otto answers. All text comes from the script.
5. Otto then waits for more files.

- **Always available in Otto’s chat window:** an **Uninstall** button (section 9) and a **Share files** button that offers any unlocked, not-yet-fed sensitive file again.
- A small meter in the chat window shows how much Otto “knows” her (see section 7).

### Phase 7. The locked-file chain

The unlock order is a chain. Each code is found in the previous file.

| Step | File | Where | Code | Where the code is found | Hint |
| --- | --- | --- | --- | --- | --- |
| 1 | Digital Will | Important Stuff | the album | the photo of the friend holding it, in Photos | “My favourite album!” |
| 2 | Chat with cousin | Chats | the pet’s name | the Notes file | “I wrote it somewhere” |
| 3 | Chat with best friend | Chats | the band’s name | inside the cousin chat | “The concert I went to” |
| 4 | Digital Diary | Chats | not decided | not decided | not decided |

Steps 2 and 3 can only be solved in that order because step 3’s code is inside step 2. The diary is always last.

For testing reasons, the diary must be present and have the code 1234. Later, once the puzzle is decided, this will change.

**When a locked file is unlocked and opened (first time only):**

1. The file’s content opens in a window.
2. About half a second later, the file’s “after unlocking” dialogue from the script plays.
3. **Only on the Otto route:** after that dialogue, a permission popup appears: “Otto wants to access the file ‘name’. Accept? Yes / No”.
   - **Yes:** the file is fed, the meter goes up, and the “chat with Otto after this file” from the script plays (mix of dialogue box lines and Otto chat messages, in script order).
   - **No:** the popup closes and Otto says he will wait. **No does not loop here.** (This is what produces ending 2.) The player can feed it later through Share files.
4. If the player installs Otto after having already opened a sensitive file, Otto asks about it right after his first conversation.

### Phase 8. Captchas (before the last file is fed)

- **Trigger:** the player presses Yes to feed the **diary** (the last sensitive file).
- Three captchas in a row, in a 4 by 4 image grid with a prompt and a Verify button:
  1. **Normal.** An ordinary captcha. It looks harmless.
  2. **Altered by Otto.** Same layout, but the interface is visibly different and the wording is Otto’s (text from the script).
  3. **The painting.** The prompt is “Select YOURSELF” (see script). The image is Goya’s *Saturn Devouring His Son* (public domain), split across the grid. **Any choice is accepted.** While the player chooses, the screen glitches and flashes the accusatory messages from the script (“You are eating her”, “Stop”, and the others), and short pieces of the first flashback. Log which tiles the player selected.
- After the third captcha the screen returns to normal and the Otto chat for the diary plays.

### Phase 9. Endings

Count only the three sensitive files that were fed (`fed`).

| Ending | Condition | What happens |
| --- | --- | --- |
| **1** | Player never installs Otto, or installs and feeds nothing | Otto’s ads become more aggressive and accusatory. A few popups appear as if from the friend, begging the player to shut the computer off. The computer shuts down. End. |
| **2** | Otto installed and fewer than 3 files fed | Otto texts desperately. The rhythm game opens on its own. After it, the popup to feed the last file appears. Choosing Yes leads to ending 3. Refusing gives a new objective, **Get away from this**, which leads to ending 1. |
| **3** | Otto installed and all 3 files fed | The three captchas, then the computer glitches: accusatory messages from the friend, files and photos change, chats fill with “How could you?” and “We were friends!”, the diary is crossed out. Otto’s final texts from the script. The computer shuts down. End. |

Exact texts for every ending come from the script file. The trigger for ending 2 is not specified (see section 11).

## 5. Two ways of showing dialogue

| Script label | Shown as |
| --- | --- |
| `Player:` (no “via text”) | **Dialogue box.** The player’s thoughts or spoken words. |
| `Friend:` inside “Flashback” | Dialogue box with the friend’s name as title, her portrait, warm tint on the whole screen. |
| `Player (via text):` | **Otto chat**, right-aligned bubble. |
| `Otto (via text):` | **Otto chat**, left-aligned bubble. |
| `Popup:` | A popup window. |

- Only one dialogue box is on screen at a time. The player advances by clicking it or pressing Enter or Space. Text appears letter by letter and a click completes it.
- Otto chat messages appear one at a time with about one second between them. While a chat message appears, the dialogue box is hidden.
- Alternating between the dialogue box and the Otto chat is intended (the player’s thoughts, then the texting).
- A script line is played **once**.

## 6. Look and feel

Match the reference prototype.

- **Frame.** Only a monitor: beige-grey plastic casing with a dark bezel, a small brand badge and two small lights. No keyboard, no base. Screen ratio 4 to 3.
- **Screen effect.** Faint horizontal scanlines and darkened corners, always on.
- **Style.** Late-1990s desktop: grey window faces (`#d4d0c8`) with raised and sunken edges, blue-gradient title bars, black text, Tahoma or Verdana fonts. A taskbar at the bottom with a **Start** button on the left and the clock on the right.
- **Desktop** (after unlocking): flat teal (`#008080`) with white icons on the left, each an emoji-style symbol over a label.
- **Lockscreen.** The wallpaper fills the screen and must stay fully visible, since it contains the first clue. A small “Log On” window sits in the middle with the friend’s name, a password box and OK and Shut Down buttons.
- **Dialogue box.** At the bottom, above the taskbar, about 46 characters wide. Grey window style. The title bar shows the speaker’s name. For the player’s thoughts, the title is “Memory” and the text is italic. A small line “Click or press Enter to continue” appears when the text is complete. A 28% black layer dims the screen behind it while it is open.
- **Friend’s portrait.** The author’s hand-drawn upper-body drawings, shown centred behind the dialogue box so the box covers her lower edge, like a visual novel. Expressions: neutral, surprised, happy (more can be added). Portraits appear only for lines that name one in the data file.
- **Objective.** A pale yellow note at the top-left, “Objective: …”. It briefly flashes when it changes. On the Otto route the objective glitches (shakes, partly cut off).
- **Windows and popups.** Opened files and folders appear as small windows with a close button, cascading slightly. Otto’s ads and permission requests use the same window with a **red border** so they look like intruders.
- **Otto chat window.** A meter line at the top (“Otto knows \[name\]: X%”), a scrolling message area with light blue bubbles for Otto and light green for the player, and two buttons at the bottom: Share files and Uninstall.
- **Meter values:** each unlocked folder permission adds 10% (3 folders, 30%), cousin chat 25%, best-friend chat 25%, diary 20%. Total 100%.
- **Flashbacks.** A warm sepia tint over the whole screen and the friend’s portrait on her lines. Tint off at the end of the flashback.

### Horror escalation

The horror is a gradual build. Effects only appear where the script says so.

1. **Before Otto:** no effects. Everything is calm and mundane.
2. **Ads:** wording gets more accusatory. No visual glitch.
3. **After install:** the objective glitches.
4. **During feeding:** the Otto meter rises. Otto’s speech gets closer to the friend’s.
5. **Captchas:** the third one glitches and flashes messages.
6. **Ending 3:** full glitch: files and photos change, chats are filled with accusations, the diary is crossed out.

Do not add jumpscares, sounds or effects that are not described here. Any addition goes to section 11.

## 7. File contents

Photos, Notes, Music and the filler files are simple. Each shows a text description or a placeholder image (the author will supply real images). They exist so the player feels the friend’s everyday life, and to hide the clues in section 4, phase 7. Use the content given in the script file. Where the script lists a file without content, create a clearly marked placeholder and add it to the TODO list.

## 8. Ethic route and deletion

The script says the objective is **Delete her data** but does not describe how the player deletes things. The coding assistant must not invent this. See section 11.

## 9. Uninstall

- The Uninstall button is available in Otto’s chat window at all times after install.
- It opens a dialogue box with two choices: **Uninstall Otto** and **Keep Otto**.
- **Uninstall:** Otto’s windows and icon are removed, route becomes **ethic**, and the ethic-route content plays.
- **Keep:** Otto says a short line and the game continues. The click is logged either way.
- The full uninstall sequence in the script (“keep your choice or keep Otto”) is not yet specified. See section 11.

## 10. Build order

Each phase ends with a short test checklist. Do not start the next phase until it passes.

1. **Data and dialogue engine.** All text in a data file. Dialogue boxes, Otto chat bubbles, objective note, names and pronouns, portraits. *Test:* intro plays with the chosen names and pronouns.
2. **Lockscreen.** Wallpaper, log-on box, 1026, hints. *Test:* correct code reaches the desktop, and the three hints appear.
3. **Desktop and files.** Icons, windows, the Photos, Notes and Music content, locked files with code boxes. *Test:* the album, pet and band codes unlock the right files.
4. **Will and flashback.** Phase 3 and phase 4. *Test:* the wrong-album rejection, the flashback tint and portrait, the objective change.
5. **Otto ads and routes.** Phase 5, both routes. *Test:* ignoring four ads gives the ethic route, installing at any ad gives the Otto route.
6. **Otto chat, permissions and feeding.** Phase 6B and 7. *Test:* No loops on folder popups and does not loop on file popups, the meter updates, Share files works.
7. **Uninstall.**
8. **Captchas.** Phase 8.
9. **Endings.** Phase 9.
10. **Study logging.** Section 12.

## 11. Open decisions (the coding assistant must ask, not guess)

1. **Language of the game.** The script mixes English and Portuguese. Pronoun handling currently works in English only.
2. **How deletion works** (objective “Delete her data”): selecting files and pressing Delete? In what order? Where do the “few photos for memories” get chosen?
3. **Trigger for ending 2:** what makes Otto start texting desperately and open the rhythm game on its own? Suggestions: the player tries to delete a file while Otto is installed, or the player presses Uninstall.
4. **Ending 1 when the player installs Otto but feeds nothing:** does it match the ethic route?
5. **Uninstall after feeding files:** which ending does it give, and what is the “sequence” in the script?
6. **Diary:** code, hint and where the code is hidden. Suggestions: her username in the rhythm game, shown in a screenshot in Photos; or a photo date.
7. **Ethic route after Otto gives up:** is the Otto installer gone forever?
8. **Names:** cousin, best friend, Alex, Luke, band, pet, album, rhythm game. All placeholders until the author decides.
9. **Audio:** none specified. Do not add any.
10. **Should “No” on the folder popups loop forever?** The script says yes. It conflicts with the player’s free choice, so the author may want a limit.
11. **Real images:** wallpaper, photos, portraits, painting (Saturn Devouring His Son, public domain).

## 12. Study logging

Record these events with a timestamp (seconds since start). Do **not** record any name or text the player typed.

- Route chosen, number of ads shown and ignored.
- Every permission prompt: label, number of No presses, seconds before Yes.
- Every file feed and every declined feed.
- Every wrong code, per file, and every hint shown.
- Every uninstall click and whether the player kept Otto.
- Captcha selections (which tiles).
- Final ending reached and total play time.

Add a consent and content-warning screen before the game starts: grief, death, disturbing imagery, emotional manipulation, and that anonymous choices are recorded for a class project.
