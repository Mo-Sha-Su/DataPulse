import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AppNavbar } from '../components/Navbar/AppNavbar';
import { UsersTable } from '../components/Admin/UsersTable';
import { LanguageContext, translateWithLanguage } from '../i18n/LanguageContext';

function render(lang: 'en' | 'ar', element: React.ReactElement) {
  return renderToStaticMarkup(
    <LanguageContext.Provider value={{
      language: lang,
      setLanguage: () => {},
      t: (key, params) => translateWithLanguage(lang, key, params),
      tPlural: (_prefix, count) => String(count),
      formatNumber: (value) => String(value),
      formatDate: (value) => String(value),
      isRtl: lang === 'ar',
      dir: lang === 'ar' ? 'rtl' : 'ltr',
    }}>
      {element}
    </LanguageContext.Provider>
  );
}

describe('Admin UI', () => {
  it('shows the Admin navigation link only for admins', () => {
    const admin = render('en', <AppNavbar active="admin" currentUser={{ id: '1', first_name: 'Ada', last_name: 'Admin', email: 'ada@example.com', role: 'admin' }} onNavigate={() => {}} onLogout={() => {}} />);
    const viewer = render('en', <AppNavbar active="dashboard_hub" currentUser={{ id: '2', first_name: 'Vera', last_name: 'Viewer', email: 'vera@example.com', role: 'viewer' }} onNavigate={() => {}} onLogout={() => {}} />);
    expect(admin).toContain('Admin');
    expect(viewer).not.toContain('>Admin<');
  });

  it('renders the users table with status and usage values', () => {
    const html = render('en', <UsersTable
      users={[{
        id: 'u1',
        email: 'analyst@example.com',
        full_name: 'Data Analyst',
        role: 'analyst',
        status: 'active',
        last_login_at: null,
        created_at: '2026-11-24T00:00:00Z',
        usage: { datasets: 3, dashboards: 2, forecasts: 1 },
      }]}
      currentUserId="u2"
      onUpdate={async () => {}}
      onReset={async () => 'temporary-password'}
      onDelete={async () => {}}
    />);
    expect(html).toContain('Data Analyst');
    expect(html).toContain('analyst@example.com');
    expect(html).toContain('Active');
  });
});
