import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';

// Database path resolution
const dbFilePath = process.env.DB_FILE 
  ? path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.DB_FILE)
  : path.join(/*turbopackIgnore: true*/ process.cwd(), 'database', 'attendease.db');

// Ensure database directory exists
const dbDir = path.dirname(dbFilePath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

let dbInstance = null;

export function getDb() {
  if (!dbInstance) {
    if (globalThis._attendease_db) {
      dbInstance = globalThis._attendease_db;
    } else {
      dbInstance = new DatabaseSync(dbFilePath);
      dbInstance.exec('PRAGMA foreign_keys = ON;');
      dbInstance.exec('PRAGMA journal_mode = WAL;');
      dbInstance.exec('PRAGMA busy_timeout = 5000;');
      globalThis._attendease_db = dbInstance;
      initSchema();
    }
  }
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
 * Automatically rolls back on error.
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
 * Initialize database tables from database/schema.sql
 */
export function initSchema() {
  const schemaPath = path.join(/*turbopackIgnore: true*/ process.cwd(), 'database', 'schema.sql');
  if (fs.existsSync(schemaPath)) {
    try {
      const db = globalThis._attendease_db || dbInstance;
      if (db) {
        const schemaSql = fs.readFileSync(schemaPath, 'utf8');
        db.exec(schemaSql);
      }
    } catch {
      // Ignore if locked or already created
    }
  }
}

/**
 * Populate database with synthetic seed data from database/seed.sql
 */
export function seedData() {
  initSchema();
  const seedPath = path.join(/*turbopackIgnore: true*/ process.cwd(), 'database', 'seed.sql');
  if (fs.existsSync(seedPath)) {
    const db = getDb();
    const seedSql = fs.readFileSync(seedPath, 'utf8');
    db.exec(seedSql);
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
  resetAndSeed,
  dbFilePath
};
