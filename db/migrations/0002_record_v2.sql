-- Record v2: the time to the end of the main part, the consent text agreed to, and the first option chosen
-- for each decision (the player can change some later). Field-by-field sources: docs/DATA_DICTIONARY.md.
--
-- Every new column is nullable: rows sent before this migration, and records from an older client, stay valid.

-- Minutes from the names screen to the end of the main part (before the closing scene and the reflection).
ALTER TABLE runs ADD COLUMN minutes_main INTEGER CHECK (minutes_main IS NULL OR minutes_main BETWEEN 0 AND 240);

-- "consent_version" in content/<lang>/ui.yaml when the player agreed; NULL if it is not known.
ALTER TABLE runs ADD COLUMN consent_version TEXT CHECK (consent_version IS NULL OR length(consent_version) <= 20);

-- The first option chosen; option_id stays the last one. NULL if it is not known.
ALTER TABLE decisions ADD COLUMN first_option_id TEXT CHECK (first_option_id IS NULL OR length(first_option_id) <= 40);
