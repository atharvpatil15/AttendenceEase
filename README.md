# AttendEase — Student Attendance Management System

> **A responsive, web-based Student Attendance Management System with automated percentage calculation, real-time defaulter detection (<75%), and one-click rapid attendance marking.**

---

## 📌 Project Overview

**AttendEase** is designed to eliminate paper registers and manual spreadsheet calculations in academic departments. Developed on the findings of actual field research conducted with faculty and students, AttendEase automates the entire attendance lifecycle: from student and course enrollment to daily attendance recording, real-time percentage computation, instant defaulter classification, and comprehensive departmental reporting.

### Key Highlights
- ⚡ **Rapid Daily Attendance Entry**: Single-click **"Mark All Present"** button with quick toggles for absentees reduces attendance marking time from ~6 minutes to under 1 minute.
- 🔍 **Live Search**: Instant real-time filtering by roll number or student name without page reloads.
- 🧮 **Automated Percentage Engine**: Continuous calculation:
  $$\text{Attendance \%} = \left(\frac{\text{Lectures Attended}}{\text{Lectures Conducted}}\right) \times 100$$
  rounded to one decimal place, preventing human calculation errors and saving ~3 hours per course every month.
- 🚨 **Defaulter Detection Engine**: Automatic threshold analysis highlighting students falling strictly below **75%** with clear visual indicators (Danger Red vs. Safe Green) and warning status generation.
- 📱 **Mobile & Desktop Responsive**: Fully functional on smartphones, tablets, and desktop workstations without requiring native app installations.

---

## 📂 Documentation Directory

Detailed specifications, architecture, database schemas, and developer roadmaps are organized in the [`docs/`](file:///E:/AttendenceEase/docs/) directory:

| Document | Description |
| :--- | :--- |
| [**`TODO.md`**](file:///E:/AttendenceEase/docs/TODO.md) | **Actionable step-by-step development roadmap and progress checklist** |
| [**`AttendEase_Complete_Project_Specification.md`**](file:///E:/AttendenceEase/docs/AttendEase_Complete_Project_Specification.md) | Original comprehensive project specification & field survey documentation |
| [**`ARCHITECTURE.md`**](file:///E:/AttendenceEase/docs/ARCHITECTURE.md) | System architecture, data flow diagrams, layer separation, and tech stack choices |
| [**`DATABASE_SCHEMA.md`**](file:///E:/AttendenceEase/docs/DATABASE_SCHEMA.md) | Relational database schema, ER diagrams, SQL DDL scripts, and synthetic seed datasets |
| [**`API_SPECIFICATION.md`**](file:///E:/AttendenceEase/docs/API_SPECIFICATION.md) | RESTful API endpoint definitions, request/response contracts, and error handling |
| [**`FRONTEND_SPECIFICATION.md`**](file:///E:/AttendenceEase/docs/FRONTEND_SPECIFICATION.md) | UI/UX component specifications, design tokens, color coding, and responsive layouts |
| [**`TESTING_AND_EDGE_CASES.md`**](file:///E:/AttendenceEase/docs/TESTING_AND_EDGE_CASES.md) | Edge cases matrix (0 lectures, exact 75% boundary, duplicates), test plans, and validation |

---

## 🏗️ System Architecture & Workflow

```mermaid
flowchart TD
    User([Faculty Member]) --> Dashboard[AttendEase Dashboard]
    
    Dashboard --> Students[Student Management<br/>Add / Edit / Search]
    Dashboard --> Courses[Course Management<br/>Add / View / Assign]
    Dashboard --> Attendance[Attendance Entry<br/>Course & Date Select]
    Dashboard --> Defaulters[Defaulters & Warning Notices<br/>Threshold &lt; 75%]
    Dashboard --> Reports[Departmental Reports<br/>Student & Course Analytics]

    Attendance --> BulkAction["Mark All Present (1-Click)"]
    BulkAction --> Toggle["Toggle Absent Students (P / A)"]
    Toggle --> Save[Save Attendance Record]

    Save --> DB[(Central Database<br/>Students | Courses | AttendanceLogs)]
    DB --> CalcEngine[Automated Percentage Engine]
    CalcEngine --> Check{Attendance &lt; 75%?}
    
    Check -- Yes --> DefaulterBadge[Status: DEFAULTER<br/>Color: Red #EF4444<br/>Notice Generated]
    Check -- No --> SafeBadge[Status: SAFE<br/>Color: Green #10B981]

    DefaulterBadge --> Defaulters
    SafeBadge --> Reports
```

---

## 💻 Tech Stack Specification

- **Frontend**: HTML5, Modern CSS3 (Grid/Flexbox/Tailwind), Vanilla JavaScript (ES6+) or lightweight component framework.
- **Backend**: Node.js with Express.js (or Python with FastAPI) providing a RESTful API layer.
- **Database**: SQLite (for rapid local departmental deployment) / PostgreSQL (for production multi-departmental deployment).
- **Design Philosophy**: Dashboard-first, touch-friendly, high-contrast visual status indicators.

---

## 📁 Repository Structure

```
AttendEase/
├── docs/
│   ├── AttendEase_Complete_Project_Specification.md   # Core project specification
│   ├── ARCHITECTURE.md                               # Architectural design & data flows
│   ├── DATABASE_SCHEMA.md                            # Database schema, DDL & seed data
│   ├── API_SPECIFICATION.md                          # REST API endpoint specifications
│   ├── FRONTEND_SPECIFICATION.md                     # UI/UX design tokens & page layouts
│   ├── TESTING_AND_EDGE_CASES.md                     # Edge cases & validation test suites
│   └── TODO.md                                       # Actionable development checklist
├── backend/                                          # Server application & API endpoints
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── services/
│   └── server.js
├── frontend/                                         # User interface templates & assets
│   ├── index.html                                    # Entry / Dashboard
│   ├── students.html                                 # Student master roster
│   ├── courses.html                                  # Course registry
│   ├── attendance.html                               # Daily attendance marking
│   ├── defaulters.html                               # Defaulters list & warning notices
│   ├── reports.html                                  # Academic reports
│   ├── css/                                          # Stylesheets
│   └── js/                                           # Client-side scripts
├── database/                                         # Migrations, DDL & seed scripts
│   ├── schema.sql
│   └── seed.sql
├── TODO.md                                           # Root quick-link to docs/TODO.md
└── README.md                                         # Project README
```

---

## 🚀 Quick Start Guide

### Prerequisites
- **Node.js**: v20+ or v24+ (uses native `node:sqlite` — zero external DB installation or binary build steps required).

### 1. Installation & Dependency Setup
```bash
# Clone repository and install dependencies
npm run install:all
```

### 2. Database Initialization
```bash
# Seed initial 30 students, 5 courses, and 4 sample attendance sessions
npm run seed
```

### 3. Launch AttendEase
```bash
# Option A: Normal production startup (Port 5000)
npm start

# Option B: Development mode with auto-reload
npm run dev

# Option C: Windows single-click launcher
start.bat
```
Open **`http://localhost:5000`** in any web browser.

### 4. Running Automated Tests
```bash
# Runs full test suite (17 tests covering all calculations, API endpoints & boundary edge cases)
npm test
```

---

## 🛡️ License & Academic Context
Designed and engineered based on empirical field research at the **Department of Computer Science & IT, MGM University / Dr. G. Y. Pathrikar College, Chhatrapati Sambhajinagar**.

