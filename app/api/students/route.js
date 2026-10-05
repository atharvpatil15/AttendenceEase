import { NextResponse } from 'next/server';
import db from '@/lib/db';

export const dynamic = 'force-dynamic';

const ROLL_NO_REGEX = /^[A-Za-z0-9_-]+$/;

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const semester = searchParams.get('semester');
    const batch_id = searchParams.get('batch_id');

    let sql = 'SELECT roll_no, full_name, semester, batch_id, contact_no, created_at, updated_at FROM students WHERE 1=1';
    const params = [];

    if (search && search.trim() !== '') {
      sql += ' AND (LOWER(roll_no) LIKE ? OR LOWER(full_name) LIKE ?)';
      const term = `%${search.trim().toLowerCase()}%`;
      params.push(term, term);
    }

    if (semester !== null && semester !== undefined && semester !== '') {
      const semNum = parseInt(semester, 10);
      if (!isNaN(semNum)) {
        sql += ' AND semester = ?';
        params.push(semNum);
      }
    }

    if (batch_id && batch_id.trim() !== '') {
      sql += ' AND batch_id = ?';
      params.push(batch_id.trim());
    }

    sql += ' ORDER BY roll_no ASC';

    const students = db.query(sql, ...params);
    return NextResponse.json({
      success: true,
      count: students.length,
      data: students
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while fetching students.'
      }
    }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    let { roll_no, full_name, semester, batch_id, contact_no } = body;

    if (!roll_no || typeof roll_no !== 'string' || roll_no.trim() === '') {
      return NextResponse.json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Roll number is required and cannot be empty.'
        }
      }, { status: 400 });
    }

    roll_no = roll_no.trim();

    if (!ROLL_NO_REGEX.test(roll_no)) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'INVALID_ROLL_NO_FORMAT',
          message: 'Roll number must be alphanumeric (letters, numbers, hyphens, and underscores only).'
        }
      }, { status: 400 });
    }

    if (!full_name || typeof full_name !== 'string' || full_name.trim() === '') {
      return NextResponse.json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Full name is required and cannot be empty.'
        }
      }, { status: 400 });
    }
    full_name = full_name.trim();

    const semNum = parseInt(semester, 10);
    if (isNaN(semNum) || semNum < 1 || semNum > 8) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Semester must be an integer between 1 and 8.'
        }
      }, { status: 400 });
    }

    if (!batch_id || typeof batch_id !== 'string' || batch_id.trim() === '') {
      return NextResponse.json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Batch identifier is required and cannot be empty.'
        }
      }, { status: 400 });
    }
    batch_id = batch_id.trim();

    contact_no = contact_no ? String(contact_no).trim() : null;

    // Check duplicate roll number
    const existing = db.get('SELECT roll_no FROM students WHERE LOWER(roll_no) = LOWER(?)', roll_no);
    if (existing) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'DUPLICATE_ROLL_NO',
          message: `Student with roll number '${roll_no}' already exists.`
        }
      }, { status: 409 });
    }

    db.run(
      `INSERT INTO students (roll_no, full_name, semester, batch_id, contact_no) 
       VALUES (?, ?, ?, ?, ?)`,
      roll_no, full_name, semNum, batch_id, contact_no
    );

    const createdStudent = db.get('SELECT * FROM students WHERE roll_no = ?', roll_no);

    return NextResponse.json({
      success: true,
      data: createdStudent,
      message: 'Student registered successfully.'
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: error.message || 'An error occurred while creating student.'
      }
    }, { status: 500 });
  }
}
