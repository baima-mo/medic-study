-- wiki 互动层 D1 schema（一期全建：含 v1b 表与投稿表，免线上迁移）。
-- 执行：npx wrangler d1 execute DB --local --file server/schema.sql

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname TEXT NOT NULL UNIQUE COLLATE NOCASE,
  pw_hash TEXT NOT NULL,
  pw_salt TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',        -- user | teacher | admin
  banned INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  page_path TEXT NOT NULL,
  parent_id INTEGER,
  root_id INTEGER,
  user_id INTEGER NOT NULL,
  body TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'page',        -- page | selection
  sel_text TEXT,
  sel_prefix TEXT,
  sel_suffix TEXT,
  para_index INTEGER,
  occurrence INTEGER,
  status TEXT NOT NULL DEFAULT 'open',      -- open | adopted | rejected | hidden
  is_pinned INTEGER NOT NULL DEFAULT 0,
  reports INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_page ON comments(page_path, status);

CREATE TABLE IF NOT EXISTS likes (
  user_id INTEGER NOT NULL,
  target_type TEXT NOT NULL,                -- comment | page
  target_key TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, target_type, target_key)
);

CREATE TABLE IF NOT EXISTS page_stats (
  page_path TEXT PRIMARY KEY,
  likes INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS rate_limit (
  bucket TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS votes (
  voter_key TEXT NOT NULL,
  page_path TEXT NOT NULL,
  choice TEXT NOT NULL,                     -- hard | ok | got
  created_at INTEGER NOT NULL,
  PRIMARY KEY (voter_key, page_path)
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id INTEGER NOT NULL,
  page_path TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, page_path)
);

CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  body_md TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',   -- pending | adopted | rejected
  result_path TEXT,
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER
);
