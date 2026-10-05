import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import next from 'next';
import db from '../lib/db.js';

let app;
let handle;
let server;
let baseUrl;

test.before(async () => {
  db.resetAndSeed();

  app = next({ dev: false, dir: process.cwd() });
  handle = app.getRequestHandler();
  await app.prepare();

  server = createServer((req, res) => {
    handle(req, res);
  });

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

async function request(path, options = {}) {
  const url = `${baseUrl}${path}`;
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  let data = null;
  if (contentType.includes('application/json')) {
    data = await res.json().catch(() => null);
  } else {
    data = await res.text().catch(() => null);
  }
  return { status: res.status, data, headers: res.headers };
}

test('Next.js Page Routes render successfully (HTML status 200)', async () => {
  const pages = ['/', '/students', '/courses', '/attendance', '/defaulters', '/reports'];
  for (const page of pages) {
    const res = await request(page);
    assert.equal(res.status, 200, `Page ${page} should return HTTP 200`);
    assert.equal(typeof res.data, 'string');
    assert.equal(res.data.includes('<!DOCTYPE html>') || res.data.includes('<html'), true);
  }
});

test('Next.js API: /api/health endpoint returns 200 ONLINE', async () => {
  const res = await request('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.data.success, true);
  assert.equal(res.data.status, 'ONLINE');
});

test('Next.js API: Student Management CRUD and Validation', async () => {
  // 1. GET /api/students
  const resAll = await request('/api/students');
  assert.equal(resAll.status, 200);
  assert.equal(resAll.data.success, true);
  assert.equal(resAll.data.count >= 30, true);

  // 2. Search student
  const resSearch = await request('/api/students?search=Rohit');
  assert.equal(resSearch.status, 200);
  assert.equal(resSearch.data.count >= 1, true);
  assert.equal(resSearch.data.data[0].roll_no, 'A01');

  // 3. Create student
  const newStudent = {
    roll_no: 'NX99',
    full_name: 'NextJS Candidate',
    semester: 6,
    batch_id: 'Batch-A',
    contact_no: '9876543210'
  };
  const resCreate = await request('/api/students', {
    method: 'POST',
    body: JSON.stringify(newStudent)
  });
  assert.equal(resCreate.status, 201);
  assert.equal(resCreate.data.data.roll_no, 'NX99');

  // 4. Reject duplicate roll_no
  const resDup = await request('/api/students', {
    method: 'POST',
    body: JSON.stringify(newStudent)
  });
  assert.equal(resDup.status, 409);
  assert.equal(resDup.data.error.code, 'DUPLICATE_ROLL_NO');

  // 5. GET /api/students/NX99
  const resGet = await request('/api/students/NX99');
  assert.equal(resGet.status, 200);
  assert.equal(resGet.data.data.full_name, 'NextJS Candidate');

  // 6. PUT /api/students/NX99
  const resUpdate = await request('/api/students/NX99', {
    method: 'PUT',
    body: JSON.stringify({ full_name: 'NextJS Candidate Updated' })
  });
  assert.equal(resUpdate.status, 200);
  assert.equal(resUpdate.data.data.full_name, 'NextJS Candidate Updated');

  // 7. DELETE /api/students/NX99
  const resDel = await request('/api/students/NX99', { method: 'DELETE' });
  assert.equal(resDel.status, 200);

  // 8. 404 on deleted student
  const res404 = await request('/api/students/NX99');
  assert.equal(res404.status, 404);
});

test('Next.js API: Course Management CRUD and Validation', async () => {
  // 1. GET /api/courses
  const resAll = await request('/api/courses');
  assert.equal(resAll.status, 200);
  assert.equal(resAll.data.success, true);
  assert.equal(resAll.data.count >= 5, true);

  // 2. Create course
  const newCourse = {
    course_id: 'CS999',
    course_name: 'Advanced Next.js Systems',
    faculty_in_charge: 'Prof. Next'
  };
  const resCreate = await request('/api/courses', {
    method: 'POST',
    body: JSON.stringify(newCourse)
  });
  assert.equal(resCreate.status, 201);
  assert.equal(resCreate.data.data.course_id, 'CS999');

  // 3. Reject duplicate course_id
  const resDup = await request('/api/courses', {
    method: 'POST',
    body: JSON.stringify(newCourse)
  });
  assert.equal(resDup.status, 409);
  assert.equal(resDup.data.error.code, 'DUPLICATE_COURSE_ID');

  // 4. PUT /api/courses/CS999
  const resUpdate = await request('/api/courses/CS999', {
    method: 'PUT',
    body: JSON.stringify({ course_name: 'Advanced Next.js Architecture' })
  });
  assert.equal(resUpdate.status, 200);
  assert.equal(resUpdate.data.data.course_name, 'Advanced Next.js Architecture');

  // 5. DELETE /api/courses/CS999
  const resDel = await request('/api/courses/CS999', { method: 'DELETE' });
  assert.equal(resDel.status, 200);

  // 6. 404 on deleted course
  const res404 = await request('/api/courses/CS999');
  assert.equal(res404.status, 404);
});

test('Next.js API: Attendance Roster, Past Sessions & Atomic Bulk Upsert', async () => {
  // 1. GET attendance for existing date
  const resGet = await request('/api/attendance?course_id=CS301&attendance_date=2026-09-28');
  assert.equal(resGet.status, 200);
  assert.equal(resGet.data.success, true);
  assert.equal(resGet.data.is_saved, true);
  assert.equal(resGet.data.records.length >= 30, true);

  // 2. GET recorded sessions list for course
  const resSessions = await request('/api/attendance/sessions?course_id=CS301');
  assert.equal(resSessions.status, 200);
  assert.equal(resSessions.data.success, true);
  assert.equal(Array.isArray(resSessions.data.data), true);

  // 3. Save new attendance session
  const records = [
    { roll_no: 'A01', status: 'Present' },
    { roll_no: 'A02', status: 'Absent' },
    { roll_no: 'A03', status: 'Present' }
  ];
  const resSave = await request('/api/attendance', {
    method: 'POST',
    body: JSON.stringify({
      course_id: 'CS301',
      attendance_date: '2026-12-01',
      records
    })
  });
  assert.equal(resSave.status, 200);
  assert.equal(resSave.data.summary.present_count, 2);
  assert.equal(resSave.data.summary.absent_count, 1);
});

test('Next.js API: Student Attendance Adjustment & Condonation', async () => {
  // 1. GET single student attendance breakdown
  const resStudentSession = await request('/api/attendance/student?roll_no=A01&course_id=CS301');
  assert.equal(resStudentSession.status, 200);
  assert.equal(resStudentSession.data.success, true);
  assert.equal(Array.isArray(resStudentSession.data.data.sessions), true);

  // 2. Adjust student attendance / condone absences
  const resAdjust = await request('/api/attendance/student', {
    method: 'POST',
    body: JSON.stringify({
      roll_no: 'A01',
      course_id: 'CS301',
      condone_all: true
    })
  });
  assert.equal(resAdjust.status, 200);
  assert.equal(resAdjust.data.success, true);
  assert.equal(resAdjust.data.data.status, 'SAFE');
  assert.equal(resAdjust.data.data.is_defaulter, false);
});

test('Next.js API: Analytics Dashboard and Defaulters Engine', async () => {
  // 1. Dashboard KPIs
  const resDash = await request('/api/analytics/dashboard');
  assert.equal(resDash.status, 200);
  assert.equal(resDash.data.success, true);
  assert.equal(typeof resDash.data.data.total_students, 'number');
  assert.equal(typeof resDash.data.data.lectures_conducted, 'number');

  // 2. Defaulters List (< 75%)
  const resDef = await request('/api/analytics/defaulters?threshold=75');
  assert.equal(resDef.status, 200);
  assert.equal(resDef.data.success, true);
  assert.equal(Array.isArray(resDef.data.defaulters), true);
  for (const d of resDef.data.defaulters) {
    assert.equal(d.percentage < 75.0, true);
    assert.equal(d.status, 'DEFAULTER');
  }
});

test('Next.js API: Reports (Student-wise & Course-wise)', async () => {
  // 1. Student report
  const resStudents = await request('/api/reports/students');
  assert.equal(resStudents.status, 200);
  assert.equal(resStudents.data.success, true);
  assert.equal(resStudents.data.count >= 30, true);

  // 2. Course report
  const resCourses = await request('/api/reports/courses');
  assert.equal(resCourses.status, 200);
  assert.equal(resCourses.data.success, true);
  assert.equal(resCourses.data.count >= 5, true);
});
