// Database schema and migrations for BlueBlood v2

export const SCHEMA_SQL = `
-- posts table
CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  tagline TEXT,
  description TEXT,
  url TEXT,
  website TEXT,
  votes_count INTEGER DEFAULT 0,
  comments_count INTEGER DEFAULT 0,
  reviews_rating REAL,
  created_at TEXT,
  featured_at TEXT,
  thumbnail_url TEXT,
  raw_json TEXT,
  synced_at TEXT DEFAULT (datetime('now'))
);

-- makers table
CREATE TABLE IF NOT EXISTS makers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  username TEXT UNIQUE NOT NULL,
  headline TEXT,
  profile_image TEXT,
  website_url TEXT,
  twitter_username TEXT,
  created_at TEXT,
  is_maker INTEGER DEFAULT 1,
  raw_json TEXT,
  synced_at TEXT DEFAULT (datetime('now'))
);

-- post_makers join
CREATE TABLE IF NOT EXISTS post_makers (
  post_id TEXT NOT NULL,
  maker_id TEXT NOT NULL,
  PRIMARY KEY (post_id, maker_id)
);

-- topics
CREATE TABLE IF NOT EXISTS topics (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  followers_count INTEGER DEFAULT 0,
  posts_count INTEGER DEFAULT 0,
  synced_at TEXT DEFAULT (datetime('now'))
);

-- post_topics join
CREATE TABLE IF NOT EXISTS post_topics (
  post_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  PRIMARY KEY (post_id, topic_id)
);

-- vote snapshots (time series)
CREATE TABLE IF NOT EXISTS vote_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id TEXT NOT NULL,
  votes_count INTEGER NOT NULL,
  snapshot_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (post_id) REFERENCES posts(id)
);
CREATE INDEX IF NOT EXISTS idx_vote_snapshots_post_id ON vote_snapshots(post_id);

-- bookmarks
CREATE TABLE IF NOT EXISTS bookmarks (
  post_id TEXT PRIMARY KEY,
  created_at TEXT DEFAULT (datetime('now')),
  notes TEXT
);

-- maker stats (computed/cached)
CREATE TABLE IF NOT EXISTS maker_stats (
  maker_id TEXT PRIMARY KEY,
  total_votes INTEGER DEFAULT 0,
  total_launches INTEGER DEFAULT 0,
  avg_votes_per_launch REAL DEFAULT 0,
  best_post_id TEXT,
  computed_at TEXT DEFAULT (datetime('now'))
);

-- scraper state (for resuming)
CREATE TABLE IF NOT EXISTS scraper_state (
  key TEXT PRIMARY KEY,
  value TEXT
);

-- digests
CREATE TABLE IF NOT EXISTS digests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT UNIQUE NOT NULL,
  content_md TEXT,
  ai_summary TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
`;

export function runMigrations(db) {
  db.exec(SCHEMA_SQL);
  console.log('Database migrations applied.');
}
