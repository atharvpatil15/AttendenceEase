/**
 * AttendEase — Centralized Client-Side API Helper Library
 * Provides typed convenience methods for all Next.js REST route handlers with robust error handling.
 */

const API_BASE_URL = '/api';

export class ApiError extends Error {
  constructor(message, status = 500, code = 'API_ERROR', details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  try {
    const response = await fetch(url, { ...options, headers });
    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    const data = isJson ? await response.json() : null;

    if (!response.ok) {
      const errorMessage = data?.error?.message || data?.message || `HTTP ${response.status}: Request failed`;
      const errorCode = data?.error?.code || 'HTTP_ERROR';
      throw new ApiError(errorMessage, response.status, errorCode, data);
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      error.message || 'Network connection failed. Please verify that the AttendEase server is running.',
      0,
      'NETWORK_DISCONNECTED'
    );
  }
}

function buildQuery(params = {}) {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, value);
    }
  }
  const queryString = searchParams.toString();
  return queryString ? `?${queryString}` : '';
}

export const api = {
  students: {
    getAll: (params) => request(`/students${buildQuery(params)}`),
    getByRollNo: (rollNo) => request(`/students/${encodeURIComponent(rollNo)}`),
    create: (studentData) => request('/students', {
      method: 'POST',
      body: JSON.stringify(studentData)
    }),
    update: (rollNo, studentData) => request(`/students/${encodeURIComponent(rollNo)}`, {
      method: 'PUT',
      body: JSON.stringify(studentData)
    }),
    delete: (rollNo) => request(`/students/${encodeURIComponent(rollNo)}`, {
      method: 'DELETE'
    })
  },

  courses: {
    getAll: () => request('/courses'),
    getById: (courseId) => request(`/courses/${encodeURIComponent(courseId)}`),
    create: (courseData) => request('/courses', {
      method: 'POST',
      body: JSON.stringify(courseData)
    }),
    update: (courseId, courseData) => request(`/courses/${encodeURIComponent(courseId)}`, {
      method: 'PUT',
      body: JSON.stringify(courseData)
    }),
    delete: (courseId) => request(`/courses/${encodeURIComponent(courseId)}`, {
      method: 'DELETE'
    })
  },

  attendance: {
    get: (courseId, date) => request(`/attendance${buildQuery({ course_id: courseId, attendance_date: date })}`),
    save: (courseId, date, records) => request('/attendance', {
      method: 'POST',
      body: JSON.stringify({
        course_id: courseId,
        attendance_date: date,
        records: records
      })
    }),
    getSessions: (courseId) => request(`/attendance/sessions${buildQuery({ course_id: courseId })}`),
    deleteSession: (courseId, date) => request(`/attendance/sessions${buildQuery({ course_id: courseId, attendance_date: date })}`, {
      method: 'DELETE'
    }),
    getStudentSession: (rollNo, courseId) => request(`/attendance/student${buildQuery({ roll_no: rollNo, course_id: courseId })}`),
    updateStudentSession: (payload) => request('/attendance/student', {
      method: 'POST',
      body: JSON.stringify(payload)
    })
  },

  analytics: {
    getDashboard: (courseId) => request(`/analytics/dashboard${buildQuery({ course_id: courseId })}`),
    getDefaulters: (courseId, threshold) => request(`/analytics/defaulters${buildQuery({ course_id: courseId, threshold: threshold })}`)
  },

  reports: {
    getStudents: (courseId) => request(`/reports/students${buildQuery({ course_id: courseId })}`),
    getCourses: () => request('/reports/courses')
  },

  health: {
    check: () => request('/health')
  }
};

export default api;
