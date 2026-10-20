-- ============================================================
-- 美工排期挂号系统 · D1 Schema
-- ============================================================

-- 用户：管理员 / 美工 / 业务
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL,              -- admin | artist | business
  company       TEXT,
  skills        TEXT NOT NULL DEFAULT '[]', -- JSON 数组
  username      TEXT UNIQUE,
  password_hash TEXT,
  password_salt TEXT,
  active        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 登录会话
CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- 任务
CREATE TABLE IF NOT EXISTS tasks (
  id              TEXT PRIMARY KEY,
  title           TEXT NOT NULL,
  description     TEXT,
  type            TEXT,
  priority        TEXT NOT NULL DEFAULT 'P2',   -- P0 | P1 | P2 | P3
  status          TEXT NOT NULL DEFAULT 'pending',
  artist_id       TEXT,
  business_id     TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  deadline        TEXT,
  estimated_hours REAL NOT NULL DEFAULT 0,
  actual_hours    REAL NOT NULL DEFAULT 0,
  paused_at       TEXT,
  pause_reason    TEXT,
  completed_at    TEXT,
  schedule        TEXT NOT NULL DEFAULT '[]',   -- JSON [{date,hours}]
  comments        TEXT NOT NULL DEFAULT '[]',   -- JSON [{user,content,time}]
  attachments     TEXT NOT NULL DEFAULT '[]',   -- JSON [name]
  version         INTEGER NOT NULL DEFAULT 1,
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_tasks_artist   ON tasks(artist_id);
CREATE INDEX IF NOT EXISTS idx_tasks_business ON tasks(business_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status   ON tasks(status);

-- 通知
CREATE TABLE IF NOT EXISTS notifications (
  id      TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title   TEXT,
  content TEXT,
  time    TEXT NOT NULL DEFAULT (datetime('now')),
  read    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);

-- 附件（文件内容以 base64 存于 data 字段，单文件上限 1MB）
CREATE TABLE IF NOT EXISTS files (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  type       TEXT,
  size       INTEGER NOT NULL,
  data       TEXT NOT NULL,
  owner_id   TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_files_owner ON files(owner_id);
