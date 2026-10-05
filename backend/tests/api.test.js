import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../server.js';
import db from '../services/db.js';

let server;
let baseUrl;

test.before(async () => {
  // Ensure schema and seed data are fresh
  db.resetAndSeed();

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const address = server.address();
      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

// Helper for fetch JSON
async function request(path, options = {}) {
  const url = `${baseUrl}${path}`;
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

test('System Health Check endpoint returns 200 ONLINE', async () => {
  const { status, data } = await request('/api/health');
  assert.equal(status, 200);
  assert.equal(data.success, true);
  assert.equal(data.status, 'ONLINE');
});

test('Student Management: CRUD, format validation, and uniqueness', async () => {
  // 1. Get all students
  const resAll = await request('/api/students');
  assert.equal(resAll.status, 200);
  assert.equal(resAll.data.success, true);
  assert.equal(resAll.data.count >= 30, true);

  // 2. Search student by name
  const resSearch = await request('/api/students?search=Rohit');
  assert.equal(resSearch.status, 200);
  assert.equal(resSearch.data.count >= 1, true);
  assert.equal(resSearch.data.data[0].roll_no, 'A01');

  // 3. Search student by roll number
  const resSearchRoll = await request('/api/students?search=A02');
  assert.equal(resSearchRoll.status, 200);
  assert.equal(resSearchRoll.data.data[0].full_name, 'Sanket Kulkarni');

  // 4. Create new student
  const newStudent = {
    roll_no: 'T99',
    full_name: 'Test Candidate',
    semester: 5,
    batch_id: 'Batch-A',
    contact_no: '9998887770'
  };
  const resCreate = await request('/api/students', {
    method: 'POST',
    body: JSON.stringify(newStudent)
  });
  assert.equal(resCreate.status, 201);
  assert.equal(resCreate.data.data.roll_no, 'T99');

  // 5. Reject duplicate roll number (HTTP 409 Conflict)
  const resDup = await request('/api/students', {
    method: 'POST',
    body: JSON.stringify(newStudent)
  });
  assert.equal(resDup.status, 409);
  assert.equal(resDup.data.error.code, 'DUPLICATE_ROLL_NO');

  // 6. Reject invalid roll number format
  const resInvalid = await request('/api/students', {
    method: 'POST',
    body: JSON.stringify({
      ...newStudent,
      roll_no: 'INV@LID!'
    })
  });
  assert.equal(resInvalid.status, 400);

  // 7. Get single student by roll number
  const resGetOne = await request('/api/students/T99');
  assert.equal(resGetOne.status, 200);
  assert.equal(resGetOne.data.data.full_name, 'Test Candidate');

  // 8. Update student
  const resUpdate = await request('/api/students/T99', {
    method: 'PUT',
    body: JSON.stringify({
      full_name: 'Test Candidate Updated',
      contact_no: '1234567890'
    })
  });
  assert.equal(resUpdate.status, 200);
  assert.equal(resUpdate.data.data.full_name, 'Test Candidate Updated');

  // 9. Delete student
  const resDel = await request('/api/students/T99', { method: 'DELETE' });
  assert.equal(resDel.status, 200);

  // 10. Verify deleted student returns 404
  const resGetDeleted = await request('/api/students/T99');
  assert.equal(resGetDeleted.status, 404);
});

test('Course Management: CRUD and duplicate validation', async () => {
  // 1. Get all courses
  const resAll = await request('/api/courses');
  assert.equal(resAll.status, 200);
  assert.equal(resAll.data.data.length >= 5, true);

  // 2. Create new course
  const newCourse = {
    course_id: 'CS999',
    course_name: 'Artificial Intelligence',
    faculty_in_charge: 'Dr. Test Faculty'
  };
  const resCreate = await request('/api/courses', {
    method: 'POST',
    body: JSON.stringify(newCourse)
  });
  assert.equal(resCreate.status, 201);
  assert.equal(resCreate.data.data.course_id, 'CS999');

  // 3. Reject duplicate course (409 Conflict)
  const resDup = await request('/api/courses', {
    method: 'POST',
    body: JSON.stringify(newCourse)
  });
  assert.equal(resDup.status, 409);

  // 4. Update course
  const resUpdate = await request('/api/courses/CS999', {
    method: 'PUT',
    body: JSON.stringify({
      course_name: 'Artificial Intelligence & Robotics'
    })
  });
  assert.equal(resUpdate.status, 200);
  assert.equal(resUpdate.data.data.course_name, 'Artificial Intelligence & Robotics');

  // 5. Delete course
  const resDel = await request('/api/courses/CS999', { method: 'DELETE' });
  assert.equal(resDel.status, 200);

  // 6. Verify 404
  const resNotFound = await request('/api/courses/CS999');
  assert.equal(resNotFound.status, 404);
});

test('Attendance Management: fetch session and bulk atomic save', async () => {
  // 1. Fetch existing session
  const resExisting = await request('/api/attendance?course_id=CS301&attendance_date=2026-09-28');
  assert.equal(resExisting.status, 200);
  assert.equal(resExisting.data.is_saved, true);
  assert.equal(resExisting.data.total_students, 30);
  assert.equal(resExisting.data.present_count, 28);
  assert.equal(resExisting.data.absent_count, 2);

  // 2. Fetch unmarked session
  const resUnmarked = await request('/api/attendance?course_id=CS301&attendance_date=2026-11-15');
  assert.equal(resUnmarked.status, 200);
  assert.equal(resUnmarked.data.is_saved, false);
  assert.equal(resUnmarked.data.records.length, 30);

  // 3. Bulk save new attendance session
  const testRecords = [
    { roll_no: 'A01', status: 'Present' },
    { roll_no: 'A02', status: 'Present' },
    { roll_no: 'A03', status: 'Absent' }
  ];
  const resSave = await request('/api/attendance', {
    method: 'POST',
    body: JSON.stringify({
      course_id: 'CS301',
      attendance_date: '2026-10-05',
      records: testRecords
    })
  });
  assert.equal(resSave.status, 200);
  assert.equal(resSave.data.summary.total_processed, 3);
  assert.equal(resSave.data.summary.present_count, 2);
  assert.equal(resSave.data.summary.absent_count, 1);

  // 4. Update session via upsert (Atomic modification)
  testRecords[2].status = 'Present'; // change A03 to Present
  const resUpsert = await request('/api/attendance', {
    method: 'POST',
    body: JSON.stringify({
      course_id: 'CS301',
      attendance_date: '2026-10-05',
      records: testRecords
    })
  });
  assert.equal(resUpsert.status, 200);
  assert.equal(resUpsert.data.summary.present_count, 3);
  assert.equal(resUpsert.data.summary.absent_count, 0);
});

test('Analytics & Defaulter Engine: strict 75% boundary rule', async () => {
  // Re-seed to base test state (4 lectures for CS301)
  db.resetAndSeed();

  // 1. Dashboard KPIs
  const resKPI = await request('/api/analytics/dashboard?course_id=CS301');
  assert.equal(resKPI.status, 200);
  assert.equal(resKPI.data.data.total_students, 30);
  assert.equal(resKPI.data.data.lectures_conducted, 4);
  assert.equal(resKPI.data.data.average_class_attendance, 91.7);
  assert.equal(resKPI.data.data.defaulter_count, 2);
  assert.equal(resKPI.data.data.safe_count, 28);

  // 2. Defaulters endpoint strictly below 75%
  const resDefaulters = await request('/api/analytics/defaulters?course_id=CS301&threshold=75');
  assert.equal(resDefaulters.status, 200);
  assert.equal(resDefaulters.data.defaulter_count, 2);

  const rollNos = resDefaulters.data.defaulters.map((d) => d.roll_no);
  assert.ok(rollNos.includes('A07')); // 0/4 = 0.0% -> DEFAULTER
  assert.ok(rollNos.includes('A12')); // 2/4 = 50.0% -> DEFAULTER

  // Critical boundary check: A09, A18, A20, A24 have 3/4 = 75.0% -> Must be SAFE, NOT in defaulters!
  assert.equal(rollNos.includes('A09'), false);
  assert.equal(rollNos.includes('A18'), false);
  assert.equal(rollNos.includes('A20'), false);
  assert.equal(rollNos.includes('A24'), false);

  // 3. Zero lectures conducted edge case (MATH-01)
  const resZeroCourse = await request('/api/analytics/dashboard?course_id=CS302');
  assert.equal(resZeroCourse.status, 200);
  assert.equal(resZeroCourse.data.data.lectures_conducted, 0);
  assert.equal(resZeroCourse.data.data.average_class_attendance, 0.0);
  assert.equal(resZeroCourse.data.data.defaulter_count, 0);

  // 4. Overall Landing Page Dashboard KPIs (No course_id filter)
  const resOverallKPI = await request('/api/analytics/dashboard');
  assert.equal(resOverallKPI.status, 200);
  assert.equal(resOverallKPI.data.success, true);
  assert.equal(resOverallKPI.data.data.total_students, 30);
  assert.equal(resOverallKPI.data.data.lectures_conducted >= 4, true);
  assert.equal(resOverallKPI.data.data.defaulter_count >= 1, true);
});

test('Reports API: student-wise and course-wise reports', async () => {
  // 1. Overall Student report across all courses (No course_id filter - Reports Page default)
  const resOverallStudents = await request('/api/reports/students');
  assert.equal(resOverallStudents.status, 200);
  assert.equal(resOverallStudents.data.success, true);
  assert.equal(resOverallStudents.data.data.length, 30);
  assert.equal(resOverallStudents.data.data[0].total_lectures >= 4, true);

  // 2. Student report for CS301
  const resStudentReport = await request('/api/reports/students?course_id=CS301');
  assert.equal(resStudentReport.status, 200);
  assert.equal(resStudentReport.data.data.length, 30);

  const a07 = resStudentReport.data.data.find((s) => s.roll_no === 'A07');
  assert.equal(a07.percentage, 0.0);
  assert.equal(a07.status, 'DEFAULTER');

  const a09 = resStudentReport.data.data.find((s) => s.roll_no === 'A09');
  assert.equal(a09.percentage, 75.0);
  assert.equal(a09.status, 'SAFE');

  // 3. Course-wise report
  const resCourseReport = await request('/api/reports/courses');
  assert.equal(resCourseReport.status, 200);
  assert.equal(resCourseReport.data.data.length >= 5, true);

  const cs301 = resCourseReport.data.data.find((c) => c.course_id === 'CS301');
  assert.equal(cs301.lectures_conducted, 4);
  assert.equal(cs301.average_attendance, 91.7);
  assert.equal(cs301.defaulters, 2);
});

test('Form & Data Integrity: VAL-01 to VAL-05 validation edge cases', async () => {
  // 1. VAL-01: Reject Duplicate Roll Number (HTTP 409 Conflict)
  const resDupStudent = await request('/api/students', {
    method: 'POST',
    body: JSON.stringify({
      roll_no: 'A01',
      full_name: 'Duplicate Student',
      semester: 5,
      batch_id: 'Batch-A'
    })
  });
  assert.equal(resDupStudent.status, 409);
  assert.equal(resDupStudent.data.error.code, 'DUPLICATE_ROLL_NO');

  // 2. VAL-02: Support Alphanumeric Roll Numbers with hyphens and underscores
  const resAlpha1 = await request('/api/students', {
    method: 'POST',
    body: JSON.stringify({
      roll_no: 'CS-2026_042',
      full_name: 'Anita Deshmukh',
      semester: 6,
      batch_id: 'Batch-B'
    })
  });
  assert.equal(resAlpha1.status, 201);
  assert.equal(resAlpha1.data.data.roll_no, 'CS-2026_042');

  const resAlpha2 = await request('/api/students', {
    method: 'POST',
    body: JSON.stringify({
      roll_no: 'MCA-11',
      full_name: 'Pooja Naik',
      semester: 4,
      batch_id: 'Batch-C'
    })
  });
  assert.equal(resAlpha2.status, 201);
  assert.equal(resAlpha2.data.data.roll_no, 'MCA-11');

  // 3. VAL-03: Empty / Whitespace-only required fields rejection (HTTP 400 Bad Request)
  const resBlankName = await request('/api/students', {
    method: 'POST',
    body: JSON.stringify({
      roll_no: 'VAL-EMPTY-01',
      full_name: '   ',
      semester: 5,
      batch_id: 'Batch-A'
    })
  });
  assert.equal(resBlankName.status, 400);

  const resBlankBatch = await request('/api/students', {
    method: 'POST',
    body: JSON.stringify({
      roll_no: 'VAL-EMPTY-02',
      full_name: 'Valid Name',
      semester: 5,
      batch_id: '   '
    })
  });
  assert.equal(resBlankBatch.status, 400);

  // 4. VAL-04: Invalid Semester Range (< 1 or > 8)
  const resSemLow = await request('/api/students', {
    method: 'POST',
    body: JSON.stringify({
      roll_no: 'VAL-SEM-LOW',
      full_name: 'Semester Zero',
      semester: 0,
      batch_id: 'Batch-A'
    })
  });
  assert.equal(resSemLow.status, 400);

  const resSemHigh = await request('/api/students', {
    method: 'POST',
    body: JSON.stringify({
      roll_no: 'VAL-SEM-HIGH',
      full_name: 'Semester Nine',
      semester: 9,
      batch_id: 'Batch-A'
    })
  });
  assert.equal(resSemHigh.status, 400);

  // 5. VAL-05: Leading & Trailing Whitespace Trimming
  const resTrimmed = await request('/api/students', {
    method: 'POST',
    body: JSON.stringify({
      roll_no: '  SPACE-01  ',
      full_name: '   Trimmed Space User   ',
      semester: 5,
      batch_id: '  Batch-Trimmed  '
    })
  });
  assert.equal(resTrimmed.status, 201);
  assert.equal(resTrimmed.data.data.roll_no, 'SPACE-01');
  assert.equal(resTrimmed.data.data.full_name, 'Trimmed Space User');
  assert.equal(resTrimmed.data.data.batch_id, 'Batch-Trimmed');

  // Clean up created students
  await request('/api/students/CS-2026_042', { method: 'DELETE' });
  await request('/api/students/MCA-11', { method: 'DELETE' });
  await request('/api/students/SPACE-01', { method: 'DELETE' });

  // 6. Course & Attendance Validation
  const resDupCourse = await request('/api/courses', {
    method: 'POST',
    body: JSON.stringify({
      course_id: 'CS301',
      course_name: 'Duplicate Course',
      faculty_in_charge: 'Dr. Test'
    })
  });
  assert.equal(resDupCourse.status, 409);

  const resBlankCourse = await request('/api/courses', {
    method: 'POST',
    body: JSON.stringify({
      course_id: '',
      course_name: 'Valid Name',
      faculty_in_charge: 'Faculty'
    })
  });
  assert.equal(resBlankCourse.status, 400);

  // Attendance bad submissions
  const resEmptyAttendance = await request('/api/attendance', {
    method: 'POST',
    body: JSON.stringify({
      course_id: 'CS301',
      attendance_date: '2026-10-10',
      records: []
    })
  });
  assert.equal(resEmptyAttendance.status, 400);

  const resInvalidStatus = await request('/api/attendance', {
    method: 'POST',
    body: JSON.stringify({
      course_id: 'CS301',
      attendance_date: '2026-10-10',
      records: [{ roll_no: 'A01', status: 'Excused' }]
    })
  });
  assert.equal(resInvalidStatus.status, 400);
});

test('End-to-End Integration: Complete Course Lifecycle, 100% Attendance, 75.0% Boundary & Defaulter Detection', async () => {
  // Re-seed to clean baseline
  db.resetAndSeed();

  // Step 1: Register New Course CS306
  const newCourse = {
    course_id: 'CS306',
    course_name: 'Cloud Architecture & DevOps',
    faculty_in_charge: 'Dr. Vikram Seth'
  };
  const resCreateCourse = await request('/api/courses', {
    method: 'POST',
    body: JSON.stringify(newCourse)
  });
  assert.equal(resCreateCourse.status, 201);

  // Step 2: Zero Lectures Conducted Verification (MATH-01)
  const resZeroDash = await request('/api/analytics/dashboard?course_id=CS306');
  assert.equal(resZeroDash.status, 200);
  assert.equal(resZeroDash.data.data.lectures_conducted, 0);
  assert.equal(resZeroDash.data.data.average_class_attendance, 0.0);
  assert.equal(resZeroDash.data.data.defaulter_count, 0);
  assert.equal(resZeroDash.data.data.safe_count, 30);

  const resZeroReport = await request('/api/reports/students?course_id=CS306');
  assert.equal(resZeroReport.status, 200);
  assert.equal(resZeroReport.data.data.length, 30);
  for (const s of resZeroReport.data.data) {
    assert.equal(s.total_lectures, 0);
    assert.equal(s.attended, 0);
    assert.equal(s.percentage, 0.0);
    assert.equal(s.status, 'SAFE'); // No lectures conducted -> compliant
  }

  // Fetch all 30 students to formulate sessions
  const resStudents = await request('/api/students');
  const allRolls = resStudents.data.data.map((s) => s.roll_no);
  assert.equal(allRolls.length, 30);

  // Step 3: Record Session 1 (2026-10-01) - All 30 students Present
  const session1 = allRolls.map((roll) => ({ roll_no: roll, status: 'Present' }));
  const resS1 = await request('/api/attendance', {
    method: 'POST',
    body: JSON.stringify({
      course_id: 'CS306',
      attendance_date: '2026-10-01',
      records: session1
    })
  });
  assert.equal(resS1.status, 200);
  assert.equal(resS1.data.summary.present_count, 30);

  // Step 4: Record Session 2 (2026-10-02) - All Present except A05
  const session2 = allRolls.map((roll) => ({
    roll_no: roll,
    status: roll === 'A05' ? 'Absent' : 'Present'
  }));
  const resS2 = await request('/api/attendance', {
    method: 'POST',
    body: JSON.stringify({
      course_id: 'CS306',
      attendance_date: '2026-10-02',
      records: session2
    })
  });
  assert.equal(resS2.status, 200);

  // Step 5: Record Session 3 (2026-10-03) - All Present except A05
  const session3 = allRolls.map((roll) => ({
    roll_no: roll,
    status: roll === 'A05' ? 'Absent' : 'Present'
  }));
  await request('/api/attendance', {
    method: 'POST',
    body: JSON.stringify({
      course_id: 'CS306',
      attendance_date: '2026-10-03',
      records: session3
    })
  });

  // Step 6: Record Session 4 (2026-10-04) - A05 Absent, A06 Absent, remaining 28 Present
  const session4 = allRolls.map((roll) => ({
    roll_no: roll,
    status: (roll === 'A05' || roll === 'A06') ? 'Absent' : 'Present'
  }));
  await request('/api/attendance', {
    method: 'POST',
    body: JSON.stringify({
      course_id: 'CS306',
      attendance_date: '2026-10-04',
      records: session4
    })
  });

  // Verification after 4 sessions:
  // - A05 attended: 1/4 = 25.0% -> DEFAULTER (< 75.0%)
  // - A06 attended: 3/4 = 75.0% -> SAFE (MATH-03 exact boundary!)
  // - A01-A04, A07-A30 attended: 4/4 = 100.0% -> SAFE (MATH-02 100% attendance!)

  // Step 7: Check Defaulters List for CS306
  const resDefaulters = await request('/api/analytics/defaulters?course_id=CS306&threshold=75');
  assert.equal(resDefaulters.status, 200);
  assert.equal(resDefaulters.data.defaulter_count, 1);
  assert.equal(resDefaulters.data.defaulters[0].roll_no, 'A05');
  assert.equal(resDefaulters.data.defaulters[0].percentage, 25.0);

  // Crucial check: A06 (75.0%) is NOT in defaulters
  const defaulterRolls = resDefaulters.data.defaulters.map((d) => d.roll_no);
  assert.equal(defaulterRolls.includes('A06'), false);

  // Step 8: Verify Student Report details
  const resRep = await request('/api/reports/students?course_id=CS306');
  assert.equal(resRep.status, 200);

  const studentA01 = resRep.data.data.find((s) => s.roll_no === 'A01');
  assert.equal(studentA01.attended, 4);
  assert.equal(studentA01.total_lectures, 4);
  assert.equal(studentA01.percentage, 100.0);
  assert.equal(studentA01.status, 'SAFE');

  const studentA06 = resRep.data.data.find((s) => s.roll_no === 'A06');
  assert.equal(studentA06.attended, 3);
  assert.equal(studentA06.percentage, 75.0);
  assert.equal(studentA06.status, 'SAFE');

  const studentA05 = resRep.data.data.find((s) => s.roll_no === 'A05');
  assert.equal(studentA05.attended, 1);
  assert.equal(studentA05.percentage, 25.0);
  assert.equal(studentA05.status, 'DEFAULTER');

  // Step 9: Atomic Upsert Edit - Update Session 4 to mark A05 as 'Present'
  session4.find((s) => s.roll_no === 'A05').status = 'Present';
  const resUpsert = await request('/api/attendance', {
    method: 'POST',
    body: JSON.stringify({
      course_id: 'CS306',
      attendance_date: '2026-10-04',
      records: session4
    })
  });
  assert.equal(resUpsert.status, 200);

  // Now A05 has 2/4 attended = 50.0%
  const resRepUpdated = await request('/api/reports/students?course_id=CS306');
  const studentA05Updated = resRepUpdated.data.data.find((s) => s.roll_no === 'A05');
  assert.equal(studentA05Updated.attended, 2);
  assert.equal(studentA05Updated.percentage, 50.0);
  assert.equal(studentA05Updated.status, 'DEFAULTER');
});
