# AttendEase — System Architecture & Technical Design

> **Technical Architecture Specification for AttendEase: Student Attendance Management System with Automated Percentage Calculation.**

---

## 1. Architectural Overview

AttendEase is architected as a lightweight, high-performance **Client-Server Web Application** adhering to separation of concerns. It is specifically optimized for local departmental deployment with zero cloud dependencies required for Version 1, while maintaining complete architectural readiness for future cloud hosting and multi-role RBAC expansion.

```mermaid
graph TD
    subgraph Client ["Client Presentation Layer (Browser / Mobile / Tablet)"]
        UI_Dash["Dashboard (KPIs & Quick Actions)"]
        UI_Att["Attendance Module (Mark All Present & Toggles)"]
        UI_Stud["Student Management (Roster & Add/Edit)"]
        UI_Course["Course Registry (Courses & Faculty)"]
        UI_Def["Defaulters & Warnings (< 75%)"]
        UI_Rep["Departmental Reports (Student & Course)"]
        Client_API["Client API Service (Fetch / Async)"]
    end

    subgraph Server ["Application & API Layer (Node.js / Express)"]
        Router["Express Router & Route Handlers"]
        subgraph Controllers ["Controllers & Business Logic"]
            AttCtrl["Attendance Controller"]
            StudCtrl["Student Controller"]
            CourseCtrl["Course Controller"]
            AnalyticsCtrl["Analytics & Defaulter Engine"]
        end
        Validation["Input Validation & Sanitization"]
    end

    subgraph Data ["Data Persistence Layer"]
        DB_Driver["Database Driver / Query Builder"]
        DB[(Relational DB: SQLite / PostgreSQL)]
        Tables["Tables: students | courses | attendance_logs"]
    end

    UI_Dash & UI_Att & UI_Stud & UI_Course & UI_Def & UI_Rep --> Client_API
    Client_API -- "HTTP REST (JSON)" --> Router
    Router --> Validation
    Validation --> AttCtrl & StudCtrl & CourseCtrl & AnalyticsCtrl
    AttCtrl & StudCtrl & CourseCtrl & AnalyticsCtrl --> DB_Driver
    DB_Driver --> DB
    DB --- Tables
```

---

## 2. Layered Architecture

### 2.1 Presentation Layer (Frontend)
- **Role**: Renders responsive, touch-friendly user interfaces across desktop, tablet, and mobile screens.
- **Tech Stack**: HTML5, Semantic CSS3 (Flexbox, CSS Grid), Vanilla JavaScript (ES6+ Modules).
- **Core Responsibilities**:
  - Live client-side search filtering (filtering table rows in $<10\text{ms}$ without DOM reflows).
  - One-click bulk state transitions ("Mark All Present").
  - Instant UI feedback on toggle changes (green/red active indicator states).
  - Dynamic percentage formatting and threshold-based color coding.
  - Safe error handling and non-blocking toast notifications.

### 2.2 Application / API Layer (Backend)
- **Role**: Serves RESTful API endpoints, processes incoming requests, enforces business rules, and performs calculations.
- **Tech Stack**: Node.js, Express.js.
- **Core Responsibilities**:
  - **Student Registry Logic**: Ensures unique alphanumeric roll numbers, validates mandatory fields.
  - **Attendance Processor**: Receives bulk attendance payloads, executes upsert logic (insert new attendance or update existing records for the same course and date).
  - **Automated Percentage Engine**: Aggregates attended vs. conducted lectures for individual students and courses:
    $$\text{Percentage} = \begin{cases} 0.0 & \text{if Conducted} = 0 \\ \text{round}\left(\frac{\text{Attended}}{\text{Conducted}} \times 100, 1\right) & \text{if Conducted} > 0 \end{cases}$$
  - **Defaulter Detection Engine**: Categorizes students with attendance strictly $< 75.0\%$ as `DEFAULTER` and provides warning notice payloads.

### 2.3 Persistence Layer (Database)
- **Role**: Stores master student rosters, course definitions, and timestamped attendance logs with referential integrity.
- **Tech Stack**: SQLite (default zero-config local departmental storage) / PostgreSQL (production-ready).
- **Core Responsibilities**:
  - Referential integrity using Foreign Keys.
  - Performance optimization via composite indexes on `(course_id, attendance_date)` and `(roll_no)`.
  - Atomicity in bulk attendance recording via database transactions.

---

## 3. Core Data Workflows

### 3.1 Attendance Recording & Recalculation Flow

```mermaid
sequenceDiagram
    autonumber
    actor Faculty as Faculty Member
    participant UI as Attendance UI
    participant API as Backend API
    participant Engine as Calculation Engine
    participant DB as Relational Database

    Faculty->>UI: Selects Course (e.g. CS301) and Date
    UI->>API: GET /api/attendance?course_id=CS301&date=YYYY-MM-DD
    API->>DB: Query existing logs or fetch student roster
    DB-->>API: Student roster + attendance states
    API-->>UI: Return student records
    UI-->>Faculty: Render attendance table

    Faculty->>UI: Clicks "Mark All Present"
    UI->>UI: Set all rows to 'Present' (Green)
    Faculty->>UI: Toggles absent students to 'Absent' (Red)
    Faculty->>UI: Clicks "Save Attendance"
    UI->>API: POST /api/attendance (Bulk payload: roll_no, status, date, course_id)
    
    API->>DB: BEGIN TRANSACTION (Upsert logs)
    DB-->>API: Logs Committed
    API->>Engine: Trigger Percentage Recalculation
    Engine->>DB: Aggregate Attended / Total per student
    DB-->>Engine: Raw counts
    Engine-->>API: Updated student percentages & defaulter states
    API-->>UI: 200 OK + Updated Statistics
    UI-->>Faculty: Display success toast + updated dashboard counts
```

### 3.2 Defaulter Identification & Warning Notice Flow

```mermaid
flowchart TD
    Start([Fetch Student Attendance Aggregates]) --> Calc[Compute Percentage: Attended / Delivered * 100]
    Calc --> Round[Round to 1 Decimal Place]
    Round --> Check{Attendance &lt; 75.0%?}
    
    Check -- Yes --> Defaulter[Status: DEFAULTER]
    Defaulter --> RedColor[Color Code: Red #EF4444]
    Defaulter --> GenNotice[Generate Warning Notice State]
    Defaulter --> AddList[Include in Defaulters Report Table]

    Check -- No --> Safe[Status: SAFE]
    Safe --> GreenColor[Color Code: Green #10B981]
    Safe --> CleanStatus[Standard Good Standing]
```

---

## 4. Key Architectural Decisions & Rationale

| Decision | Chosen Approach | Rationale | Alternatives Considered |
| :--- | :--- | :--- | :--- |
| **Client Tech Stack** | Semantic HTML5 + CSS3 + Vanilla ES6+ | Lightweight, zero build-step overhead for local departmental labs, instant loading, highly maintainable. | React/Next.js (Added complexity for initial offline departmental deployment, though easily migratable via API). |
| **Backend Framework** | Node.js + Express.js | Non-blocking I/O handles rapid concurrent requests, lightweight footprint, ubiquitous JavaScript runtime. | Python FastAPI, Flask, PHP. |
| **Database Engine** | SQLite (Default) / PostgreSQL | SQLite is self-contained with zero server setup needed for departmental PCs. Strict SQL schemas make upgrading to PostgreSQL seamless. | In-memory arrays (data lost on restart), MongoDB (relational joins required for attendance logs). |
| **Defaulter Threshold** | Strict `< 75.0%` boundary | Academic regulations state 75.0% is compliant. A student with exactly 75.0% must remain SAFE. | Floating-point fuzzy matching without rounding. |
| **Attendance Upsert** | Unique composite constraint on `(roll_no, course_id, attendance_date)` | Allows faculty to re-open and correct attendance on the same day without duplicating records. | Separate audit trail table for edits (future expansion). |

---

## 5. Security, Reliability & Performance Guardrails

1. **Division by Zero Protection**: All percentage calculations check for `total_lectures == 0` before division, returning `0.0%` or `"N/A"` to prevent `NaN` or unhandled exceptions.
2. **Transaction Atomicity**: Bulk attendance saves are wrapped in database transactions so that partial failures (e.g. invalid roll number) do not leave half-recorded lectures.
3. **Sub-second Attendance Recording**: The "Mark All Present" flow allows marking 60+ students in under 3 seconds client-side, reducing overall entry time from 6 minutes to under 1 minute.
4. **Touch Target Sizing**: On mobile screens, all toggle buttons have a minimum tap area of $44 \times 44\text{px}$ to prevent mis-clicks during physical classroom entry.
