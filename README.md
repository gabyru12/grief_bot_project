# The Icarus Dilemma

A short browser game about griefbots, made for the course *Artificial Intelligence and Society*. The design is in [docs/DESIGN.md](docs/DESIGN.md).

**Current state (8 Dec 2026):** a horror game with four themes (theme D was removed on 11 Dec), three endings, the survey and the reflection, in English, updated to the team's new script. The text and reflection rows still need the team's review, and the database is not deployed. See [docs/STATUS.md](docs/STATUS.md) and [docs/TODO.md](docs/TODO.md).

**Docs:** [DESIGN.md](docs/DESIGN.md) (the target game), [STATUS.md](docs/STATUS.md) (what is built), [SESSION_LOG.md](docs/SESSION_LOG.md) (what each session did), [TODO.md](docs/TODO.md) (what is left, by milestone, with deadlines), [PLAN.md](docs/PLAN.md) (the 5-step implementation plan and its progress), [GRILL_ME_SESSION.md](docs/GRILL_ME_SESSION.md) (every planning decision, question by question).

## Run it

You need [Node.js](https://nodejs.org/) installed.

```bash
npm install
npm run dev        # play at http://localhost:5173 (reloads when content changes)
npm run check      # report problems in content/ in plain English
npm run build      # build the static site into dist/
npm run preview    # play the built site at http://localhost:4173
npm run test:db    # check the answers database locally (run npm run build first)
npm run export -- --remote   # pseudonymised CSVs of the collected answers into exports/
npm run stats -- --remote    # the results for the class discussion, as plain text (first runs only)
```

Shortcuts for testing, in `npm run dev` only (the built site ignores them): `?ending2` (or `?ending2=he`, `=she`, `=they`) starts a run at the end of theme C with OTTO kept, just before ending 2; `?ads` starts a run just before OTTO's first ad (Visit Site → website → installer → introduction); `?skipintro` skips OTTO's introduction; `?fnf` starts Beat Garden, the rhythm minigame, as soon as the laptop boots.

## Where things are

- `content/en/disk/` holds the friend's laptop. Real folders and files appear as the in-game folders and files. "PDF" documents are written in Markdown as `name.pdf.md`. An optional `_meta.yaml` in a folder sets special file properties.
- `content/en/story/` holds the story: `dialogue.yaml` (thoughts, flashbacks, developers' messages), `decisions.yaml`, `ads.yaml`, `otto.yaml` (OTTO's chats), `objectives.yaml`, `triggers.yaml`, `survey.yaml`, `reflection.yaml` (the final page) and `captchas.yaml`. Each file starts with a comment explaining its format.
- `content/en/ui.yaml` holds the interface words.
- `content/settings.yaml` holds the data categories and the idle timer.
- `customization/` holds the OS name, colours, icons, the OTTO logo, the lock-screen photo and the friend's flashback portraits (one per pronoun and mood). Flashback background pictures go in `customization/flashbacks/`: drop the image there and write `image: <file name>` in its entry in `content/en/story/dialogue.yaml`. Captcha pictures go in `customization/captchas/` (`image: <file name>` in `content/en/story/captchas.yaml`); the game cuts each one into the nine squares. Beat Garden, the rhythm minigame of ending 2 (Rui's), reads its song from `customization/fnf/` (`hero.chart.json`: the notes, the looks and the part played, `from`–`until`) and its sprite sheets from `customization/sprites/song_sprites/`.
- `wrangler.jsonc`, `worker/`, `shared/` and `db/` save the answers on Cloudflare (the Worker is deployed; the database is set up with the steps below): see "The answers database" below and [docs/DATA_DICTIONARY.md](docs/DATA_DICTIONARY.md).
- `src/` holds the code. Writers and researchers never need to open it.

## The itch.io version

itch.io serves the game from its own address, so this build sends the answers to the Cloudflare site. The Worker accepts requests from itch.io's two game addresses only (`worker/index.js`).

1. Put the site's address in a file `.env.itch` (git-ignored): `ITCH_API_URL=https://your-site`
2. `npm run build:itch` (builds into `dist-itch/`).
3. Zip the **contents** of `dist-itch/`, so that `index.html` is at the top of the ZIP.
4. The Worker must already be deployed with these changes and the migrations applied, or nothing can be sent.
5. On itch.io: kind of project **HTML**, upload the ZIP, tick "This file will be played in the browser", size 1280×720, fullscreen button on. Keep it a draft until a test run has been sent, checked in the database and withdrawn.

## The answers database (Cloudflare D1)

Players' answers go to a Cloudflare **D1** database through a small Worker (`worker/index.js`, with `submit.js` and `withdraw.js`) that sits in front of the game's static files. The game calls only its own site (`/api/submit`, `/api/withdraw`), so no CORS and no change to the CSP. [`wrangler.jsonc`](wrangler.jsonc) declares the Worker, the `dist/` assets and the database binding. What is stored, and why: [docs/DESIGN.md §6](docs/DESIGN.md) and [docs/DATA_DICTIONARY.md](docs/DATA_DICTIONARY.md). **There are no environment variables or secrets to set**: the only configuration is `wrangler.jsonc`.

### Check it on your computer first

```bash
npm run build
npm run test:db
```

This applies the migrations to a throw-away local database (`.wrangler-test/`, git-ignored), starts the Worker with `wrangler dev`, and checks that the game page is still served, records (with and without the v2 fields) are stored and read back, replays share a participant, bad input is refused, free text is not logged, and withdrawal removes every row and says whether there was anything to delete. Nothing leaves your computer.

### Cloudflare setup (already done)

The game is hosted as a Cloudflare **Worker with static assets** named `grief-bot-project` (the dashboard says "Bindings cannot be added to a Worker that only has static assets", so the binding comes from `wrangler.jsonc`, not the dashboard). Every push to `horror-direction` builds (`npm run build`) and deploys (`npx wrangler deploy`) it. The D1 database `icarus-dilemma` was made in the **EU jurisdiction** (`npx wrangler d1 create icarus-dilemma --jurisdiction=eu`; the jurisdiction cannot be added later), and its `database_id` is in `wrangler.jsonc`. It is an identifier, not a secret. Run the commands below in a terminal in this folder, after `npx wrangler login`.

### A new migration: apply it BEFORE the push

A file in `db/migrations/` changes the tables, and the Worker code that needs it goes live with the push. So apply it to the real database first, from the branch that adds it:

```bash
npx wrangler d1 migrations list icarus-dilemma --remote    # what is not applied yet
npx wrangler d1 migrations apply icarus-dilemma --remote   # applies only those, in order
```

`0002_record_v2.sql` only adds nullable columns, so the code already live keeps working after it. Then push or merge, and try it: play to the end, send, check the row, then use *Withdraw my answers* (it should say the answers were removed) and check it is gone.

```bash
npx wrangler d1 execute icarus-dilemma --remote --command "SELECT COUNT(*) AS runs FROM runs"
```

From now on `wrangler.jsonc` is the source of truth for the Worker's assets and bindings: change them there, not in the dashboard. Before real players arrive, empty the test rows with `npx wrangler d1 execute icarus-dilemma --remote --command "DELETE FROM participants"` (the cascade removes the rest).

### During collection

- Results for the class, on screen (read-only, first runs only): `npm run stats -- --remote`. With fewer than 5 participants it shows only counts.
- Export for analysis (read-only; codes are replaced by participant numbers): `npm run export -- --remote`. The files go to `exports/` (git-ignored). `feedback.csv` is players' free text: read it before sharing.
- A player who deletes their answers does so with the button on the end screen. If someone writes to you with their code instead, run `DELETE FROM participants WHERE session_code = '<code>'` with `wrangler d1 execute` as above; the cascade removes the rest.

### After the retention date (31 January 2027)

1. Run the export one last time and read `feedback.csv` for names or personal details.
2. Wipe everything: `npx wrangler d1 execute icarus-dilemma --remote --command "DELETE FROM participants"`
3. Delete the database in the dashboard if you do not need it, and tell the team the exported files are the only copy.
4. Update the consent text if you keep collecting after that date.

The consent text (`consent_*` in `content/en/ui.yaml`) is a draft that promises exactly this: stored in the EU, kept until 31 January 2027, then exported without the code and wiped. It is not legal advice and is awaiting the team's review.
