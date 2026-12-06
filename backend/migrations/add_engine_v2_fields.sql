-- Turnierengine v2.0: Persistenz für Phasen-Config
-- Offline / 1.95

ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS engine_version SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS engine_config JSONB NULL;
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS archived_at TIMESTAMP NULL;

CREATE INDEX IF NOT EXISTS ix_tournaments_engine_version ON tournaments (engine_version);
CREATE INDEX IF NOT EXISTS ix_tournaments_archived_at ON tournaments (archived_at);
