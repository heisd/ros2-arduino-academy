-- Neon PostgreSQL Schema for RoboStudio (ROS 2, Arduino & Embedded Academy)

CREATE TABLE IF NOT EXISTS learner_progress (
  id SERIAL PRIMARY KEY,
  learner_id VARCHAR(128) NOT NULL,
  lesson_slug VARCHAR(128) NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  quiz_score INTEGER DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(learner_id, lesson_slug)
);

CREATE TABLE IF NOT EXISTS learner_notes (
  id SERIAL PRIMARY KEY,
  learner_id VARCHAR(128) NOT NULL,
  lesson_slug VARCHAR(128) NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(learner_id, lesson_slug)
);

CREATE TABLE IF NOT EXISTS lesson_bookmarks (
  id SERIAL PRIMARY KEY,
  learner_id VARCHAR(128) NOT NULL,
  lesson_slug VARCHAR(128) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(learner_id, lesson_slug)
);

CREATE TABLE IF NOT EXISTS lesson_discussions (
  id SERIAL PRIMARY KEY,
  lesson_slug VARCHAR(128) NOT NULL,
  author_name VARCHAR(80) NOT NULL,
  question TEXT NOT NULL,
  code_snippet TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS learner_practice_attempts (
  id SERIAL PRIMARY KEY,
  learner_id VARCHAR(128) NOT NULL,
  question_id VARCHAR(128) NOT NULL,
  selected_index INTEGER NOT NULL,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(learner_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_progress_learner ON learner_progress(learner_id);
CREATE INDEX IF NOT EXISTS idx_notes_learner ON learner_notes(learner_id);
CREATE INDEX IF NOT EXISTS idx_discussions_slug ON lesson_discussions(lesson_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_practice_learner ON learner_practice_attempts(learner_id);
