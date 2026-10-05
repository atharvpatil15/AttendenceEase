/**
 * AttendEase — Centralized Client-Side API Helper Library
 * Provides typed convenience methods for all backend REST endpoints with robust error handling.
 */

const API_BASE_URL = '/api';

/**
 * Custom API Error class wrapping backend error responses
 */
export class ApiError extends Error {
  constructor(message, status = 500, code = 'API_ERROR', details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Generic Fetch Wrapper with JSON parsing and standardized error handling
 * @param {string} endpoint - Path relative to /api (e.g. '/students')
 * @param {object} [options={}] - Standard Fetch options
 * @returns {Promise<any>}
 */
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
    // Network failures or offline errors
    throw new ApiError(
      error.message || 'Network connection failed. Please verify that the AttendEase server is running.',
      0,
      'NETWORK_DISCONNECTED'
    );
  }
}

/**
 * Build URL search query string from parameters object
 */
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
  /**
   * Student Management Endpoints
   */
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

  /**
   * Course Management Endpoints
   */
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

  /**
   * Attendance Management Endpoints
   */
  attendance: {
    get: (courseId, date) => request(`/attendance${buildQuery({ course_id: courseId, attendance_date: date })}`),
    save: (courseId, date, records) => request('/attendance', {
      method: 'POST',
      body: JSON.stringify({
        course_id: courseId,
        attendance_date: date,
        records: records
      })
    })
  },

  /**
   * Analytics & Defaulters Endpoints
   */
  analytics: {
    getDashboard: (courseId) => request(`/analytics/dashboard${buildQuery({ course_id: courseId })}`),
    getDefaulters: (courseId, threshold) => request(`/analytics/defaulters${buildQuery({ course_id: courseId, threshold: threshold })}`)
  },

  /**
   * Reports Endpoints
   */
  reports: {
    getStudents: (courseId) => request(`/reports/students${buildQuery({ course_id: courseId })}`),
    getCourses: () => request('/reports/courses')
  },

  /**
   * System Health Check
   */
  health: {
    check: () => request('/health')
  }
};

export default api;
