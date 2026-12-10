-- The Icarus Dilemma: research database (Cloudflare D1, SQLite).
-- Field-by-field sources: docs/DATA_DICTIONARY.md. Design decisions: docs/GRILL_ME_SESSION.md (fifth session).
--
-- D1 enforces foreign keys, so deleting a participant removes every row below it (that is the withdrawal).
-- Nothing here stores names, pronouns, IP addresses or device details.

-- One row per browser. The code is made in the browser (12 random characters) and is also the withdrawal key.
-- AUTOINCREMENT: a participant number is never reused after a withdrawal, so exported numbers stay stable.
CREATE TABLE participants (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  session_code TEXT NOT NULL UNIQUE CHECK (length(session_code) = 12)
);

-- One row per finished playthrough. run = 1 is the first one sent from that browser: the main analysis uses it.
CREATE TABLE runs (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  participant_id INTEGER NOT NULL REFERENCES participants (id) ON DELETE CASCADE,
  run            INTEGER NOT NULL CHECK (run BETWEEN 1 AND 20),
  lang           TEXT NOT NULL CHECK (lang IN ('en', 'pt')),
  played_on      TEXT NOT NULL CHECK (played_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  minutes        INTEGER NOT NULL CHECK (minutes BETWEEN 0 AND 240),
  ads_ignored    INTEGER NOT NULL CHECK (ads_ignored BETWEEN 0 AND 4),
  ending         TEXT NOT NULL CHECK (length(ending) <= 40),
  app_version    TEXT NOT NULL CHECK (length(app_version) <= 20),
  UNIQUE (participant_id, run)
);

-- The initial survey, one row per question (only the first run asks it).
CREATE TABLE survey_answers (
  run_id      INTEGER NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
  question_id TEXT NOT NULL CHECK (length(question_id) <= 20),
  value       INTEGER NOT NULL CHECK (value BETWEEN 1 AND 5),
  PRIMARY KEY (run_id, question_id)
);

-- The decisions taken in the game: decision_id (decisions.yaml) and the option chosen.
CREATE TABLE decisions (
  run_id      INTEGER NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
  decision_id TEXT NOT NULL CHECK (length(decision_id) <= 40),
  option_id   TEXT NOT NULL CHECK (length(option_id) <= 40),
  PRIMARY KEY (run_id, decision_id)
);

-- The two optional written answers. Free text is sensitive: keep it apart from the numbers.
CREATE TABLE feedback (
  run_id INTEGER NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
  kind   TEXT NOT NULL CHECK (kind IN ('theme_opinion', 'game_feedback')),
  text   TEXT NOT NULL CHECK (length(text) BETWEEN 1 AND 500),
  PRIMARY KEY (run_id, kind)
);
