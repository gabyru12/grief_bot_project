# The Icarus Dilemma

A short browser game about griefbots, made for the course *Artificial Intelligence and Society*. The design is in [docs/DESIGN.md](docs/DESIGN.md).

**Current state:** a playable prototype of one chapter, in which the player searches the friend's laptop for the digital will and encounters OTTO.

## Run it

You need [Node.js](https://nodejs.org/) installed.

```bash
npm install
npm run dev        # play at http://localhost:5173 (reloads when content changes)
npm run check      # report problems in content/ in plain English
npm run build      # build the static site into dist/
npm run preview    # play the built site at http://localhost:4173
```

## Where things are

- `content/en/disk/` holds the friend's laptop. Real folders and files appear as the in-game folders and files. "PDF" documents are written in Markdown as `name.pdf.md`. An optional `_meta.yaml` in a folder sets special file properties.
- `content/en/story/` holds the chapters, triggers, OTTO chat and decisions.
- `content/en/ui.yaml` holds the interface words.
- `content/settings.yaml` holds the data categories, the resemblance levels and the idle timer.
- `customization/` holds the OS name, colours, icons and OTTO logo.
- `src/` holds the code. Writers and researchers never need to open it.

## Story content and art

- `content/en/story/` contains the current laptop story, scene triggers, decisions and OTTO's scripted text messages.
- Edit the values under `story_placeholders` in `content/settings.yaml` directly. The lockscreen uses `customization/lockscreen.jpg` and passcode `1026`.
- After name and pronoun setup, a short car-accident context appears over the lockscreen before the passcode entry. The will is in `Documents/Important Stuff`; opening it triggers OTTO's install ad.
- Friend lines in `triggers.yaml` are real remembered flashbacks. Add `flashback: true` for both the friend and player lines in a memory. OTTO's messages always use `speaker: otto`, including when it imitates the friend.
- Add friend portraits in `customization/` using `{gender}_{expression}.png`, for example `female_annoyed.png`, `male_annoyed.png` or `nonbinary_annoyed.png`. Set `expression` on each friend dialogue line; a missing image shows the empty portrait frame.
- The rhythm-game activity is left empty for implementation separately. Its name is editable in `content/settings.yaml`.
- `show_dialogue` is for spoken scene lines; chat entries are for lines shown as text bubbles. The code puzzles use `ask_puzzle` actions in `triggers.yaml`.
