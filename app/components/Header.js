'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Header() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const links = [
    { href: '/', label: '📊 Dashboard', match: (p) => p === '/' },
    { href: '/attendance', label: '⚡ Mark Attendance', match: (p) => p.startsWith('/attendance') },
    { href: '/defaulters', label: '🚨 Defaulters', match: (p) => p.startsWith('/defaulters') },
    { href: '/students', label: '👥 Students', match: (p) => p.startsWith('/students') },
    { href: '/courses', label: '📚 Courses', match: (p) => p.startsWith('/courses') },
    { href: '/reports', label: '📑 Reports', match: (p) => p.startsWith('/reports') }
  ];

  return (
    <header className="app-header">
      <div className="header-inner">
        <Link href="/" className="brand-logo" aria-label="AttendEase Home">
          <img
            src="/favicon.svg"
            alt="AttendEase Logo"
            className="brand-logo-img"
          />
          <span>AttendEase</span>
          <span className="brand-badge">PRO</span>
        </Link>

        <nav aria-label="Main Navigation">
          <ul className="nav-links">
            {links.map((link) => {
              const isActive = link.match(pathname);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={`nav-link ${isActive ? 'active' : ''}`}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="header-right-meta">
          <span className="live-status-chip">
            <span className="badge-dot" style={{ backgroundColor: 'var(--status-safe)' }}></span>
            Academic Year 2026-27
          </span>
          <button
            className="mobile-menu-btn"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Toggle Navigation Menu"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>

      <div className={`mobile-nav-drawer ${isMobileMenuOpen ? 'open' : ''}`}>
        <ul className="mobile-nav-links">
          {links.map((link) => {
            const isActive = link.match(pathname);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={`mobile-nav-link ${isActive ? 'active' : ''}`}
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </header>
  );
}
