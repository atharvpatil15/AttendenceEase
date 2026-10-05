# AttendEase — Database Schema & Data Dictionary

> **Comprehensive Relational Database Design, DDL Specifications, and Synthetic Datasets for AttendEase.**

---

## 1. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    STUDENTS ||--o{ ATTENDANCE_LOGS : "has records logged"
    COURSES ||--o{ ATTENDANCE_LOGS : "conducts lectures logged"

    STUDENTS {
        string roll_no PK "Unique Alphanumeric Roll Number (e.g. A01, CS2026-01)"
        string full_name "Student's Complete Name"
        int semester "Current Academic Semester (1 to 8)"
        string batch_id "Batch / Division Identifier (e.g. Batch A, CS-1)"
        string contact_no "Student or Guardian Contact Number"
        datetime created_at "Timestamp of Registration"
        datetime updated_at "Timestamp of Last Modification"
    }

    COURSES {
        string course_id PK "Course Identifier Code (e.g. CS301)"
        string course_name "Full Title of the Course (e.g. Data Structures)"
        string faculty_in_charge "Assigned Faculty Member / Professor"
        datetime created_at "Timestamp of Course Creation"
        datetime updated_at "Timestamp of Last Modification"
    }

    ATTENDANCE_LOGS {
        int log_id PK "Auto-incrementing Unique Identifier"
        string roll_no FK "References STUDENTS(roll_no)"
        string course_id FK "References COURSES(course_id)"
        date attendance_date "Date of Attendance (YYYY-MM-DD)"
        string status "Attendance State: 'Present' or 'Absent'"
        datetime created_at "Timestamp of Attendance Entry"
    }
```

---

## 2. Table Specifications & Data Dictionary

### 2.1 Table: `students`
Stores the master roster of enrolled students. Duplicate roll numbers are strictly disallowed.

| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `roll_no` | `VARCHAR(32)` | `PRIMARY KEY, NOT NULL` | Student roll number (e.g., `A01`, `CS301-01`). |
| `full_name` | `VARCHAR(128)` | `NOT NULL` | Full legal name of the student. |
| `semester` | `INTEGER` | `NOT NULL, CHECK (semester BETWEEN 1 AND 8)` | Current academic semester. |
| `batch_id` | `VARCHAR(32)` | `NOT NULL` | Batch / Section code (e.g., `Batch A`, `Div-1`). |
| `contact_no` | `VARCHAR(20)` | `NULL` | Student or parent phone number for contact. |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Record creation timestamp. |
| `updated_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Record last updated timestamp. |

---

### 2.2 Table: `courses`
Maintains academic courses taught within the department.

| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `course_id` | `VARCHAR(16)` | `PRIMARY KEY, NOT NULL` | Unique course code (e.g., `CS301`, `CS302`). |
| `course_name` | `VARCHAR(128)` | `NOT NULL` | Full course title (e.g., `Data Structures`). |
| `faculty_in_charge` | `VARCHAR(128)` | `NOT NULL` | Faculty member teaching the course. |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Record creation timestamp. |
| `updated_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Record last updated timestamp. |

---

### 2.3 Table: `attendance_logs`
Logs the daily attendance status of each student for a specific course session.

| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `log_id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Auto-incrementing primary key. |
| `roll_no` | `VARCHAR(32)` | `NOT NULL, REFERENCES students(roll_no) ON DELETE CASCADE` | Student roll number. |
| `course_id` | `VARCHAR(16)` | `NOT NULL, REFERENCES courses(course_id) ON DELETE CASCADE` | Course identifier. |
| `attendance_date` | `DATE` | `NOT NULL` | Session date format: `YYYY-MM-DD`. |
| `status` | `VARCHAR(10)` | `NOT NULL, CHECK (status IN ('Present', 'Absent'))` | Marked attendance state. |
| `created_at` | `TIMESTAMP` | `DEFAULT CURRENT_TIMESTAMP` | Entry creation timestamp. |

---

## 3. Database Indexes & Performance Optimizations

To ensure real-time response times ($< 50\text{ms}$) when loading attendance sessions and computing semester percentages:

1. **Unique Composite Constraint**:
   ```sql
   CREATE UNIQUE INDEX uq_attendance_entry 
   ON attendance_logs (roll_no, course_id, attendance_date);
   ```
   *Purpose:* Guarantees that a student cannot be logged more than once for the same course on the same date. Enables atomic upsert (`INSERT OR REPLACE` / `ON CONFLICT DO UPDATE`).

2. **Course & Date Composite Index**:
   ```sql
   CREATE INDEX idx_attendance_course_date 
   ON attendance_logs (course_id, attendance_date);
   ```
   *Purpose:* Optimizes querying existing attendance for a specific lecture session.

3. **Roll Number Index**:
   ```sql
   CREATE INDEX idx_attendance_roll 
   ON attendance_logs (roll_no);
   ```
   *Purpose:* Accelerates student-wise attendance percentage aggregations and defaulter calculations.

---

## 4. SQL DDL Statements (SQLite & PostgreSQL Compatible)

```sql
-- AttendEase DDL Schema Script
-- Supports SQLite and PostgreSQL

PRAGMA foreign_keys = ON;

-- 1. Students Table
CREATE TABLE IF NOT EXISTS students (
    roll_no VARCHAR(32) PRIMARY KEY NOT NULL,
    full_name VARCHAR(128) NOT NULL,
    semester INTEGER NOT NULL CHECK (semester BETWEEN 1 AND 8),
    batch_id VARCHAR(32) NOT NULL,
    contact_no VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Courses Table
CREATE TABLE IF NOT EXISTS courses (
    course_id VARCHAR(16) PRIMARY KEY NOT NULL,
    course_name VARCHAR(128) NOT NULL,
    faculty_in_charge VARCHAR(128) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Attendance Logs Table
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

-- 4. Indexes & Constraints
CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_entry 
ON attendance_logs (roll_no, course_id, attendance_date);

CREATE INDEX IF NOT EXISTS idx_attendance_course_date 
ON attendance_logs (course_id, attendance_date);

CREATE INDEX IF NOT EXISTS idx_attendance_roll 
ON attendance_logs (roll_no);
```

---

## 5. Seed Dataset (30 Synthetic Students & 5 Courses)

Based on the field research conducted at Dr. G. Y. Pathrikar College, the following seed dataset models a standard departmental batch:

### 5.1 Courses Seed Data
```sql
INSERT INTO courses (course_id, course_name, faculty_in_charge) VALUES
('CS301', 'Data Structures', 'Prof. Dr. R. Deshmukh'),
('CS302', 'Database Management Systems', 'Prof. S. Patil'),
('CS303', 'Operating Systems', 'Prof. V. Sharma'),
('CS304', 'Computer Networks', 'Prof. A. Kulkarni'),
('CS305', 'Web Technologies', 'Prof. M. Joshi');
```

### 5.2 Students Seed Data (30 Synthetic Records)
```sql
INSERT INTO students (roll_no, full_name, semester, batch_id, contact_no) VALUES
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
```
