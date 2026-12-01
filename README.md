# The Icarus Dilemma

A short browser game about griefbots, made for the course *Artificial Intelligence and Society*. The design is in [docs/DESIGN.md](docs/DESIGN.md).

**Current state:** steps 1 and 2 of [PLAN.md](docs/PLAN.md) are built: one continuous run from the lock screen, through the will, the OTTO ads and installer and the locked files, to the end of the main part and a closing scene, on three routes. Themes C, D and E (step 3) and the screens around the game and the reflection (step 4) come next. All story text is placeholder. What is built is in [docs/STATUS.md](docs/STATUS.md); everything left to do is in [docs/TODO.md](docs/TODO.md).

**Docs:** [DESIGN.md](docs/DESIGN.md) (the target game), [STATUS.md](docs/STATUS.md) (what is built), [TODO.md](docs/TODO.md) (what is left, by milestone, with deadlines), [PLAN.md](docs/PLAN.md) (the 5-step implementation plan and its progress), [GRILL_ME_SESSION.md](docs/GRILL_ME_SESSION.md) (every planning decision, question by question), [STORY_CONFLICTS.md](docs/STORY_CONFLICTS.md) (for the story team: where the script breaks a guide rule).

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
- `content/en/story/` holds the story: `dialogue.yaml` (thoughts, flashbacks, developers' messages), `decisions.yaml`, `ads.yaml`, `otto.yaml` (OTTO's chats), `objectives.yaml` and `triggers.yaml`. Each file starts with a comment explaining its format.
- `content/en/ui.yaml` holds the interface words.
- `content/settings.yaml` holds the data categories and the idle timer.
- `customization/` holds the OS name, colours, icons, the OTTO logo, the lock-screen photo and the friend's flashback portraits. Flashback background pictures go in `customization/flashbacks/`: drop the image there and write `image: <file name>` in its entry in `content/en/story/dialogue.yaml`.
- `src/` holds the code. Writers and researchers never need to open it.
