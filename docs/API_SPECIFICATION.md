# AttendEase — RESTful API Specification

> **Complete HTTP API Documentation, Endpoint Contracts, Request/Response Payloads, and Status Codes.**

---

## 1. API Standards & Conventions

- **Base URL**: `/api` (e.g. `http://localhost:3000/api`)
- **Content Type**: `application/json` (for both requests and responses)
- **Standard Success Response Format**:
  ```json
  {
    "success": true,
    "data": { ... },
    "message": "Optional human-readable confirmation message"
  }
  ```
- **Standard Error Response Format**:
  ```json
  {
    "success": false,
    "error": {
      "code": "ERROR_CODE_STRING",
      "message": "Detailed description of error"
    }
  }
  ```
- **HTTP Status Codes**:
  - `200 OK`: Request succeeded.
  - `201 Created`: Resource successfully created.
  - `400 Bad Request`: Validation failure or missing required fields.
  - `404 Not Found`: Resource not found.
  - `409 Conflict`: Duplicate key conflict (e.g., student roll number already exists).
  - `500 Internal Server Error`: Unhandled server exception.

---

## 2. Student Management Endpoints

### 2.1 Get All Students
- **Endpoint**: `GET /api/students`
- **Query Parameters**:
  - `search` *(optional)*: Filter by student full name or roll number.
  - `semester` *(optional)*: Filter by semester integer (1-8).
  - `batch_id` *(optional)*: Filter by batch identifier.
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "count": 30,
    "data": [
      {
        "roll_no": "A01",
        "full_name": "Rohit Deshmukh",
        "semester": 5,
        "batch_id": "Batch-A",
        "contact_no": "9822011001",
        "created_at": "2026-10-05T09:00:00Z"
      }
    ]
  }
  ```

---

### 2.2 Add New Student
- **Endpoint**: `POST /api/students`
- **Request Body**:
  ```json
  {
    "roll_no": "A31",
    "full_name": "Deepak Shinde",
    "semester": 5,
    "batch_id": "Batch-A",
    "contact_no": "9822011031"
  }
  ```
- **Success Response (201 Created)**:
  ```json
  {
    "success": true,
    "data": {
      "roll_no": "A31",
      "full_name": "Deepak Shinde",
      "semester": 5,
      "batch_id": "Batch-A",
      "contact_no": "9822011031",
      "created_at": "2026-10-05T14:30:00Z"
    },
    "message": "Student registered successfully."
  }
  ```
- **Error Response (409 Conflict)**:
  ```json
  {
    "success": false,
    "error": {
      "code": "DUPLICATE_ROLL_NO",
      "message": "Student with roll number 'A01' already exists."
    }
  }
  ```

---

### 2.3 Update Student Record
- **Endpoint**: `PUT /api/students/:roll_no`
- **Request Body**:
  ```json
  {
    "full_name": "Rohit S. Deshmukh",
    "semester": 5,
    "batch_id": "Batch-A",
    "contact_no": "9822099999"
  }
  ```
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": { ... },
    "message": "Student details updated successfully."
  }
  ```

---

### 2.4 Delete Student Record
- **Endpoint**: `DELETE /api/students/:roll_no`
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "Student A01 and associated attendance logs removed."
  }
  ```

---

## 3. Course Management Endpoints

### 3.1 Get All Courses
- **Endpoint**: `GET /api/courses`
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": [
      {
        "course_id": "CS301",
        "course_name": "Data Structures",
        "faculty_in_charge": "Prof. Dr. R. Deshmukh",
        "created_at": "2026-10-05T09:00:00Z"
      }
    ]
  }
  ```

---

### 3.2 Add New Course
- **Endpoint**: `POST /api/courses`
- **Request Body**:
  ```json
  {
    "course_id": "CS306",
    "course_name": "Cloud Computing",
    "faculty_in_charge": "Prof. K. Verma"
  }
  ```
- **Success Response (201 Created)**:
  ```json
  {
    "success": true,
    "data": { ... },
    "message": "Course created successfully."
  }
  ```

---

## 4. Attendance Management Endpoints

### 4.1 Get Attendance for Course & Date
Retrieves attendance statuses for all students for a specific course and date session. If the session has not been marked yet, returns all enrolled students with an `unmarked` status.

- **Endpoint**: `GET /api/attendance`
- **Query Parameters**:
  - `course_id` *(required)*: e.g. `CS301`
  - `attendance_date` *(required)*: `YYYY-MM-DD`
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "course_id": "CS301",
    "attendance_date": "2026-10-05",
    "is_saved": true,
    "total_students": 30,
    "present_count": 28,
    "absent_count": 2,
    "records": [
      {
        "roll_no": "A01",
        "full_name": "Rohit Deshmukh",
        "status": "Present"
      },
      {
        "roll_no": "A07",
        "full_name": "Pratik Jadhav",
        "status": "Absent"
      }
    ]
  }
  ```

---

### 4.2 Save / Upsert Bulk Attendance
Records or updates the daily attendance session for an entire class. Executed as an atomic transaction.

- **Endpoint**: `POST /api/attendance`
- **Request Body**:
  ```json
  {
    "course_id": "CS301",
    "attendance_date": "2026-10-05",
    "records": [
      { "roll_no": "A01", "status": "Present" },
      { "roll_no": "A02", "status": "Present" },
      { "roll_no": "A07", "status": "Absent" }
    ]
  }
  ```
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "Attendance successfully saved for 30 students on 2026-10-05.",
    "summary": {
      "course_id": "CS301",
      "attendance_date": "2026-10-05",
      "total_processed": 30,
      "present_count": 29,
      "absent_count": 1
    }
  }
  ```

---

## 5. Analytics & Defaulters Endpoints

### 5.1 Dashboard Summary KPIs
Provides the aggregated departmental metrics for the main dashboard view.

- **Endpoint**: `GET /api/analytics/dashboard`
- **Query Parameters**:
  - `course_id` *(optional)*: Filter metrics by a specific course.
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "total_students": 30,
      "lectures_conducted": 26,
      "average_class_attendance": 82.4,
      "defaulter_count": 4,
      "safe_count": 26
    }
  }
  ```

---

### 5.2 Defaulter List & Warning Status
Returns students whose attendance percentage is strictly below the threshold (default: 75.0%).

- **Endpoint**: `GET /api/analytics/defaulters`
- **Query Parameters**:
  - `course_id` *(optional)*: Filter by course.
  - `threshold` *(optional, default 75.0)*: Custom threshold percentage.
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "threshold": 75.0,
    "defaulter_count": 1,
    "defaulters": [
      {
        "roll_no": "A07",
        "full_name": "Pratik Jadhav",
        "course_id": "CS301",
        "course_name": "Data Structures",
        "lectures_conducted": 26,
        "lectures_attended": 17,
        "percentage": 65.4,
        "status": "DEFAULTER",
        "warning_notice_generated": true,
        "warning_message": "Attendance 65.4% is strictly below the mandatory 75% threshold."
      }
    ]
  }
  ```

---

## 6. Departmental Reports Endpoints

### 6.1 Student-Wise Comprehensive Attendance Report
- **Endpoint**: `GET /api/reports/students`
- **Query Parameters**:
  - `course_id` *(optional)*: Specific course or all courses combined.
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": [
      {
        "roll_no": "A01",
        "full_name": "Rohit Deshmukh",
        "total_lectures": 26,
        "attended": 23,
        "absent": 3,
        "percentage": 88.5,
        "status": "SAFE"
      },
      {
        "roll_no": "A07",
        "full_name": "Pratik Jadhav",
        "total_lectures": 26,
        "attended": 17,
        "absent": 9,
        "percentage": 65.4,
        "status": "DEFAULTER"
      }
    ]
  }
  ```

---

### 6.2 Course-Wise Departmental Summary Report
- **Endpoint**: `GET /api/reports/courses`
- **Success Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": [
      {
        "course_id": "CS301",
        "course_name": "Data Structures",
        "faculty_in_charge": "Prof. Dr. R. Deshmukh",
        "total_enrolled": 30,
        "lectures_conducted": 26,
        "average_attendance": 82.4,
        "defaulters": 4
      }
    ]
  }
  ```
