-- AttendEase Database Schema
-- Compatible with SQLite and PostgreSQL

PRAGMA foreign_keys = ON;

-- 1. Master Students Table
CREATE TABLE IF NOT EXISTS students (
    roll_no VARCHAR(32) PRIMARY KEY NOT NULL,
    full_name VARCHAR(128) NOT NULL,
    semester INTEGER NOT NULL CHECK (semester BETWEEN 1 AND 8),
    batch_id VARCHAR(32) NOT NULL,
    contact_no VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Master Courses Table
CREATE TABLE IF NOT EXISTS courses (
    course_id VARCHAR(16) PRIMARY KEY NOT NULL,
    course_name VARCHAR(128) NOT NULL,
    faculty_in_charge VARCHAR(128) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Daily Attendance Logs Table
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

-- 4. Unique composite constraint: 1 attendance entry per student per course per date
CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_entry 
ON attendance_logs (roll_no, course_id, attendance_date);

-- 5. Performance index: Fast query by course session & date
CREATE INDEX IF NOT EXISTS idx_attendance_course_date 
ON attendance_logs (course_id, attendance_date);

-- 6. Performance index: Fast query by student roll number for percentage computations
CREATE INDEX IF NOT EXISTS idx_attendance_roll 
ON attendance_logs (roll_no);
