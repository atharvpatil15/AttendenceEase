'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Header() {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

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
          <span className="brand-name">AttendEase</span>
          <span className="brand-badge">PRO</span>
        </Link>

        <nav aria-label="Main Navigation" className="desktop-nav">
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
            AY 2026-27
          </span>
          <button
            className="mobile-menu-btn"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isMobileMenuOpen ? "Close Navigation Menu" : "Open Navigation Menu"}
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="12" x2="21" y2="12"></line>
                <line x1="3" y1="6" x2="21" y2="6"></line>
                <line x1="3" y1="18" x2="21" y2="18"></line>
              </svg>
            )}
          </button>
        </div>
      </div>

      {isMobileMenuOpen && (
        <div className="mobile-nav-backdrop" onClick={() => setIsMobileMenuOpen(false)} />
      )}

      <div className={`mobile-nav-drawer ${isMobileMenuOpen ? 'open' : ''}`}>
        <div className="mobile-drawer-header">
          <div className="mobile-drawer-status">
            <span className="badge-dot" style={{ backgroundColor: 'var(--status-safe)' }}></span>
            <span>Academic Year 2026-27</span>
          </div>
        </div>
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
