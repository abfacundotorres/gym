-- Entrenadores y alumnos conectados (C-01). Ni tokens ni códigos se guardan en claro: solo su SHA-256.
CREATE TABLE trainers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  max_athletes INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
CREATE TABLE athletes (
  id TEXT PRIMARY KEY,
  trainer_id TEXT NOT NULL REFERENCES trainers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen INTEGER,
  plan TEXT,
  plan_version INTEGER NOT NULL DEFAULT 0,
  plan_at INTEGER,
  plan_applied INTEGER NOT NULL DEFAULT 0,
  exercises TEXT
);
CREATE INDEX athletes_trainer ON athletes(trainer_id);
CREATE TABLE tokens (
  hash TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('trainer', 'athlete')),
  subject_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX tokens_subject ON tokens(subject_id);
CREATE TABLE codes (
  hash TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('trainer', 'athlete')),
  subject_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX codes_subject ON codes(subject_id);
CREATE TABLE sessions (
  athlete_id TEXT NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  date TEXT NOT NULL,
  pain INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL,
  PRIMARY KEY (athlete_id, id)
) WITHOUT ROWID;
CREATE INDEX sessions_date ON sessions(athlete_id, date);
