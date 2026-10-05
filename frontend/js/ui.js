/**
 * AttendEase — Reusable UI Components & Interaction Utilities
 * Manages global toasts, modal dialogs, navigation states, and visual status badges.
 */

/**
 * Toast Notification System
 */
let toastContainer = null;

function ensureToastContainer() {
  if (!toastContainer) {
    toastContainer = document.querySelector('.toast-container');
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.className = 'toast-container';
      toastContainer.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastContainer);
    }
  }
  return toastContainer;
}

/**
 * Display a toast notification alert
 * @param {string} message - Message text to display
 * @param {'success'|'error'|'warning'|'info'} [type='info'] - Notification style
 * @param {string} [title] - Optional bold title header
 * @param {number} [duration=3500] - Duration in ms before auto-dismissal
 */
export function showToast(message, type = 'info', title = null, duration = 3500) {
  const container = ensureToastContainer();

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.setAttribute('role', 'alert');

  const icons = {
    success: '✅',
    error: '❌',
    warning: '⚠️',
    info: 'ℹ️'
  };

  const defaultTitles = {
    success: 'Success',
    error: 'Error',
    warning: 'Warning',
    info: 'Information'
  };

  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || 'ℹ️'}</span>
    <div class="toast-content">
      <div class="toast-title">${title || defaultTitles[type] || 'Notice'}</div>
      <div class="toast-message">${escapeHtml(message)}</div>
    </div>
  `;

  container.appendChild(toast);

  const timeoutId = setTimeout(() => {
    dismissToast(toast);
  }, duration);

  toast.addEventListener('click', () => {
    clearTimeout(timeoutId);
    dismissToast(toast);
  });
}

function dismissToast(toast) {
  toast.style.opacity = '0';
  toast.style.transform = 'translateX(20px)';
  setTimeout(() => {
    if (toast.parentElement) {
      toast.parentElement.removeChild(toast);
    }
  }, 200);
}

/**
 * Modal Dialog Management
 */
export function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';

    // Auto-focus first input in modal if available
    const firstInput = modal.querySelector('input, select, textarea, button:not(.modal-close)');
    if (firstInput) {
      setTimeout(() => firstInput.focus(), 50);
    }
  }
}

export function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove('open');
    document.body.style.overflow = '';
  }
}

/**
 * Initialize global modal listeners (ESC key & background click dismissal)
 */
export function initModals() {
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const openModals = document.querySelectorAll('.modal-overlay.open');
      openModals.forEach((m) => closeModal(m.id));
    }
  });

  document.querySelectorAll('.modal-overlay').forEach((overlay) => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        closeModal(overlay.id);
      }
    });

    const closeBtn = overlay.querySelector('.modal-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => closeModal(overlay.id));
    }
  });
}

/**
 * Render standard navigation header across pages
 * @param {'dashboard'|'attendance'|'defaulters'|'students'|'courses'|'reports'} activeKey
 */
export function renderNavigation(activeKey = 'dashboard') {
  const header = document.querySelector('.app-header');
  if (!header) return;

  const links = [
    { key: 'dashboard', label: '📊 Dashboard', url: '/index.html' },
    { key: 'attendance', label: '⚡ Mark Attendance', url: '/attendance.html' },
    { key: 'defaulters', label: '🚨 Defaulters', url: '/defaulters.html' },
    { key: 'students', label: '👥 Students', url: '/students.html' },
    { key: 'courses', label: '📚 Courses', url: '/courses.html' },
    { key: 'reports', label: '📑 Reports', url: '/reports.html' }
  ];

  header.innerHTML = `
    <div class="header-inner">
      <a href="/index.html" class="brand-logo" aria-label="AttendEase Home">
        <div class="brand-icon">✓</div>
        <span>AttendEase</span>
        <span class="brand-badge">PRO</span>
      </a>

      <nav aria-label="Main Navigation">
        <ul class="nav-links">
          ${links.map((link) => `
            <li>
              <a href="${link.url}" class="nav-link ${activeKey === link.key ? 'active' : ''}">
                ${link.label}
              </a>
            </li>
          `).join('')}
        </ul>
      </nav>

      <div class="header-right-meta">
        <span class="live-status-chip">
          <span class="badge-dot" style="background-color: var(--status-safe);"></span>
          Academic Year 2026-27
        </span>
        <button class="mobile-menu-btn" id="mobileMenuBtn" aria-label="Toggle Navigation Menu">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>
      </div>
    </div>

    <div class="mobile-nav-drawer" id="mobileNavDrawer">
      <ul class="mobile-nav-links">
        ${links.map((link) => `
          <li>
            <a href="${link.url}" class="mobile-nav-link ${activeKey === link.key ? 'active' : ''}">
              ${link.label}
            </a>
          </li>
        `).join('')}
      </ul>
    </div>
  `;

  const menuBtn = document.getElementById('mobileMenuBtn');
  const drawer = document.getElementById('mobileNavDrawer');
  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', () => {
      drawer.classList.toggle('open');
    });
  }
}

/**
 * Return formatted percentage string (e.g. "88.5%")
 */
export function formatPercentage(pct) {
  if (pct === undefined || pct === null || isNaN(pct)) return '0.0%';
  return `${Number(pct).toFixed(1)}%`;
}

/**
 * Return HTML string for safe or defaulter badge
 */
export function getStatusBadge(pct, threshold = 75.0, delivered = 1) {
  if (delivered === 0) {
    return `<span class="badge badge-safe"><span class="badge-dot"></span> NO SESSIONS</span>`;
  }
  const isSafe = pct >= threshold;
  if (isSafe) {
    return `<span class="badge badge-safe"><span class="badge-dot"></span> SAFE</span>`;
  }
  return `<span class="badge badge-defaulter"><span class="badge-dot"></span> DEFAULTER</span>`;
}

/**
 * Sanitize untrusted string for HTML output
 */
export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export default {
  showToast,
  openModal,
  closeModal,
  initModals,
  renderNavigation,
  formatPercentage,
  getStatusBadge,
  escapeHtml
};
