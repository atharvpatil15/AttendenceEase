import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import os from 'os';

// Detect Serverless environments (e.g. Vercel, AWS Lambda, Netlify)
const isServerless = Boolean(
  process.env.VERCEL || 
  process.env.VERCEL_ENV ||
  process.env.VERCEL_REGION ||
  process.env.NOW_REGION ||
  process.env.AWS_LAMBDA_FUNCTION_NAME || 
  process.env.LAMBDA_TASK_ROOT
);

const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS students (
    roll_no VARCHAR(32) PRIMARY KEY NOT NULL,
    full_name VARCHAR(128) NOT NULL,
    semester INTEGER NOT NULL CHECK (semester BETWEEN 1 AND 8),
    batch_id VARCHAR(32) NOT NULL,
    contact_no VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS courses (
    course_id VARCHAR(16) PRIMARY KEY NOT NULL,
    course_name VARCHAR(128) NOT NULL,
    faculty_in_charge VARCHAR(128) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS attendance_logs (
    log_id INTEGER PRIMARY KEY AUTOINCREMENT,
    roll_no VARCHAR(32) NOT NULL,
    course_id VARCHAR(16) NOT NULL,
    attendance_date DATE NOT NULL,
    status VARCHAR(10) NOT NULL CHECK (status IN ('Present', 'Absent')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (roll_no) REFERENCES students(roll_no) ON DELETE CASCADE,
    FOREIGN KEY (course_id) REFERENCES courses(course_id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_entry 
ON attendance_logs (roll_no, course_id, attendance_date);

CREATE INDEX IF NOT EXISTS idx_attendance_course_date 
ON attendance_logs (course_id, attendance_date);

CREATE INDEX IF NOT EXISTS idx_attendance_roll 
ON attendance_logs (roll_no);
`;

const SEED_SQL = `
INSERT OR IGNORE INTO courses (course_id, course_name, faculty_in_charge) VALUES
('CS301', 'Data Structures', 'Prof. Dr. R. Deshmukh'),
('CS302', 'Database Management Systems', 'Prof. S. Patil'),
('CS303', 'Operating Systems', 'Prof. V. Sharma'),
('CS304', 'Computer Networks', 'Prof. A. Kulkarni'),
('CS305', 'Web Technologies', 'Prof. M. Joshi');

INSERT OR IGNORE INTO students (roll_no, full_name, semester, batch_id, contact_no) VALUES
('A01', 'Rohit Deshmukh', 5, 'Batch-A', '9822011001'),
('A02', 'Sanket Kulkarni', 5, 'Batch-A', '9822011002'),
('A03', 'Omkar Shinde', 5, 'Batch-A', '9822011003'),
('A04', 'Sneha Patil', 5, 'Batch-A', '9822011004'),
('A05', 'Pooja Kadam', 5, 'Batch-A', '9822011005'),
('A06', 'Tanvi Joshi', 5, 'Batch-A', '9822011006'),
('A07', 'Pratik Jadhav', 5, 'Batch-A', '9822011007'),
('A08', 'Shubham Pawar', 5, 'Batch-A', '9822011008'),
('A09', 'Aniket Gaikwad', 5, 'Batch-A', '9822011009'),
('A10', 'Neha More', 5, 'Batch-A', '9822011010'),
('A11', 'Kunal Salunke', 5, 'Batch-A', '9822011011'),
('A12', 'Gaurav Ingle', 5, 'Batch-A', '9822011012'),
('A13', 'Akshay Chavan', 5, 'Batch-A', '9822011013'),
('A14', 'Aditya Chavan', 5, 'Batch-A', '9822011014'),
('A15', 'Komal Wagh', 5, 'Batch-A', '9822011015'),
('A16', 'Vaibhav Bhosale', 5, 'Batch-A', '9822011016'),
('A17', 'Pallavi Kale', 5, 'Batch-A', '9822011017'),
('A18', 'Chetan Sonawane', 5, 'Batch-A', '9822011018'),
('A19', 'Rutuja Mane', 5, 'Batch-A', '9822011019'),
('A20', 'Abhishek Jagtap', 5, 'Batch-A', '9822011020'),
('A21', 'Kiran Thorat', 5, 'Batch-A', '9822011021'),
('A22', 'Priyanka Ghodke', 5, 'Batch-A', '9822011022'),
('A23', 'Mayur Gite', 5, 'Batch-A', '9822011023'),
('A24', 'Swapnil Mhaske', 5, 'Batch-A', '9822011024'),
('A25', 'Tejaswini Bagul', 5, 'Batch-A', '9822011025'),
('A26', 'Digvijay Raje', 5, 'Batch-A', '9822011026'),
('A27', 'Shraddha Nikam', 5, 'Batch-A', '9822011027'),
('A28', 'Yogesh Sutar', 5, 'Batch-A', '9822011028'),
('A29', 'Ashwini Tambe', 5, 'Batch-A', '9822011029'),
('A30', 'Harshal Borse', 5, 'Batch-A', '9822011030');

INSERT OR IGNORE INTO attendance_logs (roll_no, course_id, attendance_date, status)
SELECT roll_no, 'CS301', '2026-09-28', 
       CASE WHEN roll_no IN ('A07', 'A12') THEN 'Absent' ELSE 'Present' END
FROM students;

INSERT OR IGNORE INTO attendance_logs (roll_no, course_id, attendance_date, status)
SELECT roll_no, 'CS301', '2026-09-29', 
       CASE WHEN roll_no IN ('A07', 'A18', 'A24') THEN 'Absent' ELSE 'Present' END
FROM students;

INSERT OR IGNORE INTO attendance_logs (roll_no, course_id, attendance_date, status)
SELECT roll_no, 'CS301', '2026-09-30', 
       CASE WHEN roll_no IN ('A07', 'A12', 'A20') THEN 'Absent' ELSE 'Present' END
FROM students;

INSERT OR IGNORE INTO attendance_logs (roll_no, course_id, attendance_date, status)
SELECT roll_no, 'CS301', '2026-10-01', 
       CASE WHEN roll_no IN ('A07', 'A09') THEN 'Absent' ELSE 'Present' END
FROM students;
`;

let dbInstance = null;

function createDbInstance() {
  const candidatePaths = [];

  if (process.env.DB_FILE) {
    candidatePaths.push(
      path.isAbsolute(process.env.DB_FILE)
        ? process.env.DB_FILE
        : path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.DB_FILE)
    );
  }

  if (isServerless) {
    candidatePaths.push(path.join(os.tmpdir(), 'attendease.db'));
  } else {
    candidatePaths.push(path.join(/*turbopackIgnore: true*/ process.cwd(), 'database', 'attendease.db'));
    candidatePaths.push(path.join(os.tmpdir(), 'attendease.db'));
  }

  let db = null;
  let lastError = null;

  for (const candidatePath of candidatePaths) {
    try {
      const dir = path.dirname(candidatePath);
      if (!fs.existsSync(dir)) {
        try {
          fs.mkdirSync(dir, { recursive: true });
        } catch {
          // Ignore mkdir error on read-only systems
        }
      }

      // If serverless and candidate is in temp directory and doesn't exist, try to copy bundled DB
      if (candidatePath.startsWith(os.tmpdir()) && !fs.existsSync(candidatePath)) {
        try {
          const bundledDb = path.join(/*turbopackIgnore: true*/ process.cwd(), 'database', 'attendease.db');
          if (fs.existsSync(bundledDb)) {
            fs.copyFileSync(bundledDb, candidatePath);
          }
        } catch {}
      }

      db = new DatabaseSync(candidatePath);
      break;
    } catch (err) {
      lastError = err;
      db = null;
    }
  }

  // Absolute fallback: in-memory database if all filesystem paths fail
  if (!db) {
    try {
      db = new DatabaseSync(':memory:');
    } catch (err) {
      throw lastError || err;
    }
  }

  // Apply base PRAGMAs safely
  try {
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec('PRAGMA busy_timeout = 5000;');
  } catch {}

  return db;
}

export function getDb() {
  if (dbInstance) return dbInstance;
  if (globalThis._attendease_db) {
    dbInstance = globalThis._attendease_db;
    return dbInstance;
  }

  dbInstance = createDbInstance();
  globalThis._attendease_db = dbInstance;

  initSchema();
  ensureInitialData();

  return dbInstance;
}

/**
 * Execute a SQL query returning multiple rows as an array of plain JavaScript objects.
 * @param {string} sql
 * @param  {...any} params
 * @returns {Array<object>}
 */
export function query(sql, ...params) {
  const db = getDb();
  const stmt = db.prepare(sql);
  const rows = stmt.all(...params);
  return rows.map(row => ({ ...row }));
}

/**
 * Execute a SQL query returning a single row as a plain JavaScript object or null.
 * @param {string} sql
 * @param  {...any} params
 * @returns {object|null}
 */
export function get(sql, ...params) {
  const db = getDb();
  const stmt = db.prepare(sql);
  const row = stmt.get(...params);
  return row ? { ...row } : null;
}

/**
 * Execute an INSERT, UPDATE, or DELETE statement.
 * @param {string} sql
 * @param  {...any} params
 * @returns {{ lastInsertRowid: number, changes: number }}
 */
export function run(sql, ...params) {
  const db = getDb();
  const stmt = db.prepare(sql);
  return stmt.run(...params);
}

/**
 * Execute raw DDL or batch SQL statements.
 * @param {string} sql
 */
export function exec(sql) {
  const db = getDb();
  return db.exec(sql);
}

/**
 * Execute a series of operations inside an atomic transaction.
 * @param {Function} callback
 * @returns {any}
 */
export function transaction(callback) {
  const db = getDb();
  db.exec('BEGIN TRANSACTION;');
  try {
    const result = callback();
    db.exec('COMMIT;');
    return result;
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }
}

/**
 * Initialize database tables
 */
export function initSchema() {
  const db = globalThis._attendease_db || dbInstance;
  if (!db) return;

  try {
    const schemaFile = path.join(/*turbopackIgnore: true*/ process.cwd(), 'database', 'schema.sql');
    if (fs.existsSync(schemaFile)) {
      const sql = fs.readFileSync(schemaFile, 'utf8');
      db.exec(sql);
    } else {
      db.exec(SCHEMA_SQL);
    }
  } catch {
    try {
      db.exec(SCHEMA_SQL);
    } catch {
      // Schema already initialized
    }
  }
}

/**
 * Ensure baseline seed data is loaded if students table is empty
 */
export function ensureInitialData() {
  try {
    const db = globalThis._attendease_db || dbInstance;
    if (!db) return;
    const row = db.prepare('SELECT COUNT(*) as count FROM students').get();
    if (row && row.count === 0) {
      seedData();
    }
  } catch {
    // Handled on next query
  }
}

/**
 * Populate database with synthetic seed data
 */
export function seedData() {
  initSchema();
  const db = getDb();
  try {
    const seedFile = path.join(/*turbopackIgnore: true*/ process.cwd(), 'database', 'seed.sql');
    if (fs.existsSync(seedFile)) {
      const sql = fs.readFileSync(seedFile, 'utf8');
      db.exec(sql);
    } else {
      db.exec(SEED_SQL);
    }
  } catch {
    db.exec(SEED_SQL);
  }
}

/**
 * Clear all records from database tables
 */
export function cleanDatabase() {
  const db = getDb();
  db.exec('DELETE FROM attendance_logs;');
  db.exec('DELETE FROM courses;');
  db.exec('DELETE FROM students;');
}

/**
 * Reset database to fresh seed state
 */
export function resetAndSeed() {
  cleanDatabase();
  seedData();
}

export default {
  getDb,
  query,
  get,
  run,
  exec,
  transaction,
  initSchema,
  seedData,
  cleanDatabase,
  resetAndSeed
};
