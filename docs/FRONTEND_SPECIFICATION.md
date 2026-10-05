# AttendEase — Frontend & UI/UX Specification

> **Detailed UI/UX Design System, Component Guidelines, Layout Wireframes, and Responsive Design Rules.**

---

## 1. UI/UX Design Philosophy

AttendEase is engineered around a **Dashboard-First** philosophy designed for fast, frictionless operation in high-paced classroom environments:
- ⚡ **Minimal Click Footprint**: Marking an entire class takes a single click ("Mark All Present"), requiring taps only for absentees.
- 📱 **Touch-First**: All interactive toggle elements adhere to a minimum $44 \times 44\text{px}$ touch target standard.
- 🎯 **High-Contrast Status Feedback**: Instant visual status clarity:
  - **Red (`#EF4444`)**: Defaulters ($< 75\%$) & Absent toggles.
  - **Green (`#10B981`)**: Safe students ($\ge 75\%$) & Present toggles.
- 🔍 **Zero-Latency Live Filtering**: Filter 60–80 students instantly by typing either roll number or name without page reloads.

---

## 2. Design Tokens & Color Palette

```css
:root {
  /* Brand Primary */
  --primary: #2563EB;
  --primary-hover: #1D4ED8;
  --primary-light: #EFF6FF;

  /* Safe / Present Status (Green) */
  --status-safe: #10B981;
  --status-safe-bg: #D1FAE5;
  --status-safe-border: #6EE7B7;
  --status-safe-text: #065F46;

  /* Defaulter / Absent Status (Red) */
  --status-danger: #EF4444;
  --status-danger-bg: #FEE2E2;
  --status-danger-border: #FCA5A5;
  --status-danger-text: #991B1B;

  /* Warning / Notice State (Amber) */
  --status-warning: #F59E0B;
  --status-warning-bg: #FEF3C7;
  --status-warning-text: #92400E;

  /* Neutrals & Surfaces */
  --bg-page: #F8FAFC;
  --bg-card: #FFFFFF;
  --border-light: #E2E8F0;
  --text-main: #0F172A;
  --text-muted: #64748B;

  /* Typography */
  --font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --shadow-sm: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  --shadow-md: 0 4px 6px -1px rgb(0 0 0 / 0.1);
}
```

---

## 3. Core Page Layouts & Wireframes

### 3.1 Dashboard (`dashboard.html` / `index.html`)
The primary landing view providing immediate operational intelligence.

```
+-------------------------------------------------------------------------+
| [AttendEase Logo]   Dashboard   Students   Courses   Attendance   Reports|
+-------------------------------------------------------------------------+
| Welcome, Prof. Dr. R. Deshmukh                          Date: 2026-10-05|
|                                                                         |
| +-----------------+ +-----------------+ +-----------------+ +---------+ |
| | Total Students  | | Lectures Deliv. | | Class Avg. %    | |Defaulter| |
| |      65         | |       26        | |     82.4%       | |   5     | |
| +-----------------+ +-----------------+ +-----------------+ +---------+ |
|                                                                         |
| Quick Actions:                                                          |
| [ ⚡ Mark Attendance ]   [ 👥 Manage Students ]   [ 🚨 Defaulter List ]  |
|                                                                         |
| Recent Sessions Conducted:                                               |
| - CS301 Data Structures   | 2026-10-05 | 28/30 Present (93.3%)          |
| - CS302 DBMS              | 2026-10-04 | 25/30 Present (83.3%)          |
+-------------------------------------------------------------------------+
```

---

### 3.2 Attendance Marking Interface (`attendance.html`)
The central operational screen optimized for sub-minute attendance logging.

```
+-------------------------------------------------------------------------+
| Mark Attendance                                                         |
| Course: [ CS301 - Data Structures v ]     Date: [ 2026-10-05 ]          |
+-------------------------------------------------------------------------+
| [⚡ Mark All Present]   Live Search: [ Filter by Roll No or Name...   ] |
+-------------------------------------------------------------------------+
| Roll No   | Student Name        | Semester | Attendance Status          |
+-----------+---------------------+----------+----------------------------+
| A01       | Rohit Deshmukh      | Sem 5    | [  PRESENT  ]  (  Absent ) |
| A02       | Sanket Kulkarni     | Sem 5    | [  PRESENT  ]  (  Absent ) |
| A03       | Omkar Shinde        | Sem 5    | [  PRESENT  ]  (  Absent ) |
| A07       | Pratik Jadhav       | Sem 5    | (  Present  )  [ ABSENT  ] |
| A14       | Aditya Chavan       | Sem 5    | [  PRESENT  ]  (  Absent ) |
+-------------------------------------------------------------------------+
| [Sticky Bar]: Present: 29 | Absent: 1 | Total: 30    [ 💾 Save Attendance ]|
+-------------------------------------------------------------------------+
```

#### Key Interaction Details:
1. **"Mark All Present" Button**:
   - Single click triggers an immediate batch toggle of all students to the `Present` state.
   - Updates the live summary counters (`Present: 30`, `Absent: 0`).
2. **Present [P] / Absent [A] Toggle**:
   - Segmented pill switch for each row.
   - Green active state for `Present` (`#10B981`), red active state for `Absent` (`#EF4444`).
3. **Live Search**:
   - Instant input filter on keyup. Does not re-render or reset already-toggled states of hidden rows.

---

### 3.3 Defaulter & Warning Notice Screen (`defaulters.html`)
Presents students whose attendance falls strictly below 75.0%.

```
+-------------------------------------------------------------------------+
| Defaulter Registry (< 75% Mandatory Threshold)                          |
| Filter Course: [ CS301 - Data Structures v ]      [ 🖨️ Print Notice ]  |
+-------------------------------------------------------------------------+
| Roll No | Full Name       | Attended / Delivered | Current % | Status   |
+---------+-----------------+----------------------+-----------+----------+
| A07     | Pratik Jadhav   | 17 / 26 Lectures     | 65.4%     | [DEFAUL] |
| A12     | Gaurav Ingle    | 18 / 26 Lectures     | 69.2%     | [DEFAUL] |
+-------------------------------------------------------------------------+
|                                                                         |
| PREVIEW: Defaulter Official Notice Card:                                |
| +---------------------------------------------------------------------+ |
| | ⚠️ ATTENDANCE WARNING NOTICE                                         | |
| | Student: Pratik Jadhav (Roll: A07) | Course: CS301 Data Structures   | |
| | Lectures Attended: 17 of 26 (Attendance: 65.4%)                     | |
| | Status: STRICT DEFAULTER (< 75%)                                    | |
| | Action: Student must report to Course Faculty immediately.          | |
| +---------------------------------------------------------------------+ |
+-------------------------------------------------------------------------+
```

---

## 4. Mobile & Touch Responsive Specifications

1. **Breakpoints**:
   - Mobile: `< 640px`
   - Tablet: `640px` to `1024px`
   - Desktop: `> 1024px`

2. **Mobile Table Adaptations**:
   - On screens `< 640px`, tables are wrapped in a horizontally scrollable container (`overflow-x: auto`) with a sticky left column for Roll Number and Student Name.
   - P/A toggle switches stack or expand to full-width touch buttons ($48\text{px}$ height).

3. **Sticky Bottom Action Bar**:
   - On mobile, the "Save Attendance" button and live tally are pinned to the bottom of the viewport using `position: sticky; bottom: 0;` with backdrop blur, ensuring faculty never have to scroll all the way to the bottom to submit.
