const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const crypto = require('crypto');

const DB_PATH = path.join(__dirname, '..', 'tbm.db');

let db;

function getDb() {
  if (!db) {
    db = new DatabaseSync(DB_PATH);
    db.exec('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA foreign_keys = ON');
    initSchema();
  }
  return db;
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT,
      department TEXT,
      role TEXT NOT NULL DEFAULT 'worker' CHECK(role IN ('admin','supervisor','worker')),
      hire_date TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS education_contents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('tbm','orientation')),
      duration_minutes INTEGER NOT NULL DEFAULT 10,
      created_by INTEGER REFERENCES users(id),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS tbm_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_date TEXT NOT NULL,
      supervisor_id INTEGER REFERENCES users(id),
      content_id INTEGER REFERENCES education_contents(id),
      location TEXT,
      report_text TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS education_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER REFERENCES tbm_sessions(id),
      worker_id INTEGER REFERENCES users(id),
      started_at TEXT DEFAULT (datetime('now', 'localtime')),
      completed_at TEXT,
      duration_minutes INTEGER DEFAULT 10,
      status TEXT NOT NULL DEFAULT 'incomplete' CHECK(status IN ('completed','incomplete')),
      UNIQUE(session_id, worker_id)
    );

    CREATE TABLE IF NOT EXISTS orientation_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      worker_id INTEGER UNIQUE REFERENCES users(id),
      content_id INTEGER REFERENCES education_contents(id),
      started_at TEXT DEFAULT (datetime('now', 'localtime')),
      completed_at TEXT,
      certificate_printed_at TEXT,
      status TEXT NOT NULL DEFAULT 'incomplete' CHECK(status IN ('completed','incomplete'))
    );

    CREATE TABLE IF NOT EXISTS session_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER REFERENCES tbm_sessions(id),
      uploaded_by INTEGER REFERENCES users(id),
      file_path TEXT NOT NULL,
      original_name TEXT,
      uploaded_at TEXT DEFAULT (datetime('now', 'localtime'))
    );
  `);

  const adminExists = db.prepare("SELECT id FROM users WHERE role = 'admin'").get();
  if (!adminExists) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync('admin1234', salt, 64).toString('hex');
    db.prepare(
      "INSERT INTO users (username, password_hash, name, role, department) VALUES (?, ?, ?, 'admin', '관리부')"
    ).run('admin', `${salt}:${hash}`, '관리자');
    console.log('✅ 초기 관리자 계정 생성: admin / admin1234');
  }
}

module.exports = { getDb };
