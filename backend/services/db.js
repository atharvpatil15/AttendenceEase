import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '../..');

// Database path resolution
const dbFilePath = process.env.DB_FILE 
  ? path.resolve(projectRoot, process.env.DB_FILE)
  : path.join(projectRoot, 'database', 'attendease.db');

// Ensure database directory exists
const dbDir = path.dirname(dbFilePath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Initialize SQLite connection
const db = new DatabaseSync(dbFilePath);

// Enable foreign key constraints
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

/**
 * Execute a SQL query returning multiple rows as an array of plain JavaScript objects.
 * @param {string} sql
 * @param  {...any} params
 * @returns {Array<object>}
 */
export function query(sql, ...params) {
  const stmt = db.prepare(sql);
  const rows = stmt.all(...params);
  // Clone to standard plain objects
  return rows.map(row => ({ ...row }));
}

/**
 * Execute a SQL query returning a single row as a plain JavaScript object or null.
 * @param {string} sql
 * @param  {...any} params
 * @returns {object|null}
 */
export function get(sql, ...params) {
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
  const stmt = db.prepare(sql);
  return stmt.run(...params);
}

/**
 * Execute raw DDL or batch SQL statements.
 * @param {string} sql
 */
export function exec(sql) {
  return db.exec(sql);
}

/**
 * Execute a series of operations inside an atomic transaction.
 * Automatically rolls back on error.
 * @param {Function} callback
 * @returns {any}
 */
export function transaction(callback) {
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
  const schemaPath = path.join(projectRoot, 'database', 'schema.sql');
  if (fs.existsSync(schemaPath)) {
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    db.exec(schemaSql);
    console.log('✅ Database schema verified and initialized.');
  } else {
    console.warn('⚠️ schema.sql not found at:', schemaPath);
  }
}

/**
 * Populate database with synthetic seed data from database/seed.sql
 */
export function seedData() {
  initSchema();
  const seedPath = path.join(projectRoot, 'database', 'seed.sql');
  if (fs.existsSync(seedPath)) {
    const seedSql = fs.readFileSync(seedPath, 'utf8');
    db.exec(seedSql);
    console.log('🌱 Seed dataset loaded successfully into database.');
  } else {
    console.warn('⚠️ seed.sql not found at:', seedPath);
  }
}

/**
 * Clear all records from database tables
 */
export function cleanDatabase() {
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

// Auto-initialize schema on import
initSchema();

// Support direct CLI execution: node backend/services/db.js --seed
if (process.argv.includes('--seed')) {
  resetAndSeed();
  const studentCount = get('SELECT COUNT(*) as count FROM students').count;
  const courseCount = get('SELECT COUNT(*) as count FROM courses').count;
  const logCount = get('SELECT COUNT(*) as count FROM attendance_logs').count;
  console.log(`📊 Current DB Stats: ${studentCount} students, ${courseCount} courses, ${logCount} attendance logs.`);
  process.exit(0);
}

export default {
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
