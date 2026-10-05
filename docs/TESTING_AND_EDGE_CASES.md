# AttendEase — Testing Matrix & Edge Case Specification

> **Comprehensive Verification Protocols, Mathematical Edge Cases, Form Validations, and Acceptance Criteria.**

---

## 1. Mathematical Edge Cases & Calculation Rules

The automated percentage engine is the core calculation unit of AttendEase. It must strictly conform to these algorithmic rules:

$$\text{Percentage} = \begin{cases} 
0.0\% & \text{if Conducted Lectures} = 0 \\
\text{round}\left(\frac{\text{Attended Lectures}}{\text{Conducted Lectures}} \times 100, 1\right) & \text{if Conducted Lectures} > 0 
\end{cases}$$

### 1.1 Mathematical Edge Cases Matrix

| Case ID | Scenario | Input Data | Expected Mathematical Output | Expected Status | Guardrail Verification |
| :---: | :--- | :--- | :---: | :---: | :--- |
| **MATH-01** | Zero Lectures Conducted | Attended: `0`, Delivered: `0` | `0.0%` (or `N/A`) | `SAFE` / `NO_DATA` | **Zero Division Check**: Must NOT output `NaN` or crash server. |
| **MATH-02** | Perfect Attendance | Attended: `26`, Delivered: `26` | `100.0%` | `SAFE` (Green) | Division equals `1.0`, multiplied by 100. |
| **MATH-03** | Exact 75.0% Threshold Boundary | Attended: `15`, Delivered: `20` | `75.0%` | **`SAFE`** (Green) | **Strict Rule**: Defaulter is strictly `< 75.0%`. Exactly 75.0% is compliant. |
| **MATH-04** | Just Below Threshold | Attended: `149`, Delivered: `200` | `74.5%` | **`DEFAULTER`** (Red) | Value strictly $< 75.0\%$ triggers Defaulter badge and warning state. |
| **MATH-05** | One Decimal Rounding (Up) | Attended: `23`, Delivered: `26` | `88.5%` | `SAFE` (Green) | Raw $88.4615\dots\%$ rounds to $88.5\%$. |
| **MATH-06** | One Decimal Rounding (Down) | Attended: `17`, Delivered: `24` | `70.8%` | `DEFAULTER` (Red) | Raw $70.8333\dots\%$ rounds to $70.8\%$. |
| **MATH-07** | Zero Attendance | Attended: `0`, Delivered: `10` | `0.0%` | `DEFAULTER` (Red) | Valid calculation resulting in $0.0\%$. |

---

## 2. Form & Data Integrity Edge Cases

### 2.1 Student Roster Validation

| Case ID | Test Condition | Input Data | Expected Behavior |
| :---: | :--- | :--- | :--- |
| **VAL-01** | Duplicate Roll Number | Adding student with roll number `A01` when `A01` already exists. | Database rejects via `PRIMARY KEY` violation; API returns `HTTP 409 Conflict`; UI displays inline error: *"Student with roll number A01 already exists"*. |
| **VAL-02** | Alphanumeric Roll Number | Roll numbers like `CS2026-042`, `MCA-11`, `A01`. | Accepted and saved properly without sanitization corruption. |
| **VAL-03** | Empty Required Fields | Blank `full_name` or `semester`. | API rejects with `HTTP 400 Bad Request`; Frontend displays red focus border on required inputs. |
| **VAL-04** | Invalid Semester Range | Semester `< 1` or `> 8` (e.g. `12`). | DB check constraint / API validation rejects input. |
| **VAL-05** | Whitespace In Roll Number | Roll number input: `"  A05  "`. | Backend trims leading and trailing whitespace to `"A05"`. |

---

## 3. Daily Attendance Marking Edge Cases

| Case ID | Workflow Test | Action Steps | Expected System Behavior |
| :---: | :--- | :--- | :--- |
| **ATT-01** | Rapid "Mark All Present" | 1. Select Course & Date.<br>2. Click **"Mark All Present"**.<br>3. Verify all 30 students. | All 30 rows toggle to `Present` instantly; tally displays `Present: 30, Absent: 0`. |
| **ATT-02** | Partial Absentee Modification | 1. Click "Mark All Present".<br>2. Toggle Roll `A07` and `A12` to `Absent`. | Tally updates to `Present: 28, Absent: 2`. Only two records marked absent. |
| **ATT-03** | Live Search With Active Toggles | 1. Mark `A01` as Absent.<br>2. Search `"Pratik"` in search bar (hiding `A01`).<br>3. Clear search bar. | `A01` still retains the `Absent` status. Filtering does not wipe state of hidden rows. |
| **ATT-04** | Session Re-submission (Upsert) | Faculty marks attendance for `2026-10-05`, saves, and later edits `A03` from Present to Absent. | System updates existing attendance logs for that date/course without creating duplicate rows (`uq_attendance_entry` constraint). |
| **ATT-05** | Unselected Course / Date | Faculty attempts to mark attendance without selecting course or date. | System disables entry table until both valid course and date are selected. |

---

## 4. UI Responsiveness & Hardware Edge Cases

| Case ID | Screen / Viewport | Resolution | Verification Criteria |
| :---: | :--- | :---: | :--- |
| **RESP-01** | Mobile Smartphone (Narrow) | $320 \times 640\text{px}$ | Attendance table horizontally scrollable with sticky student name; no layout overflow or broken headers. |
| **RESP-02** | Standard Smartphone | $375 \times 812\text{px}$ | Toggle buttons maintain minimum $44 \times 44\text{px}$ touch targets; "Save Attendance" bar remains fixed at bottom. |
| **RESP-03** | Tablet (Portrait & Landscape) | $768 \times 1024\text{px}$ | Multi-column grid for KPI cards; full table width visible without horizontal scroll. |
| **RESP-04** | High-DPI Desktop | $1920 \times 1080\text{px}$ | Content max-width constrained to `1280px` for optimal readability and ergonomics. |

---

## 5. End-to-End Integration Verification Checklist

- [x] Execute `database/seed.sql` to load 30 students and 5 courses.
- [x] Log in / open AttendEase Dashboard and verify 0 lectures initially conducted.
- [x] Record 5 attendance sessions for `CS301 Data Structures`.
- [x] Confirm attended lectures tally correctly for all students.
- [x] Intentionally mark student `A07 Pratik Jadhav` absent across 3 sessions to drop attendance below 75%.
- [x] Open `defaulters.html` and verify `A07` is listed with red warning badge.
- [x] Confirm student `A01` with $>75\%$ is categorized as SAFE with green badge.
- [x] Test mobile view in Chrome DevTools Device Mode (touch target $\ge 44\text{px}$, responsive horizontal scroll).
