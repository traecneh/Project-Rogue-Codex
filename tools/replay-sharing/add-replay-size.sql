-- Run once on pre-limit databases, before applying the current schema.sql.
ALTER TABLE replays ADD COLUMN size_bytes INTEGER;
UPDATE replays SET size_bytes=length(CAST(payload AS BLOB)) WHERE payload IS NOT NULL;
