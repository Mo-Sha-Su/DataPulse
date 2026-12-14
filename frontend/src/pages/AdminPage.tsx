import React, { useEffect, useState } from 'react';
import { Chart as ChartJS, ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import { Activity, Database, Users, ShieldCheck } from 'lucide-react';
import { AppNavbar } from '../components/Navbar/AppNavbar';
import { UsersTable, AdminUserRow } from '../components/Admin/UsersTable';
import { Card, StatCard, Segmented, Button, EmptyState, PageHeader, Badge, Input, Select } from '../ui';
import { useLanguage } from '../i18n/LanguageContext';
import { User } from '../types/auth';
import {
  fetchAdminStats,
  fetchAdminUsers,
  fetchAdminUser,
  updateAdminUser,
  resetAdminUserPassword,
  deleteAdminUser,
  fetchAdminAudit,
  fetchAdminSystem,
} from '../services/adminService';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

type Tab = 'overview' | 'users' | 'audit' | 'system';

interface Props {
  currentUser: User;
  initialUserId?: string;
  onLogout: () => void;
  onNavigate: (page: any, dashboardId?: string) => void;
}

export const AdminPage: React.FC<Props> = ({ currentUser, initialUserId, onLogout, onNavigate }) => {
  const { t } = useLanguage();
  const [tab, setTab] = useState<Tab>(initialUserId ? 'users' : 'overview');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [userDetail, setUserDetail] = useState<any>(null);
  const [audit, setAudit] = useState<any[]>([]);
  const [system, setSystem] = useState<any>(null);

  const run = async (fn: () => Promise<void>) => {
    setLoading(true);
    setError('');
    try { await fn(); } catch (e: any) { setError(e?.message || t('adminError')); }
    finally { setLoading(false); }
  };

  const loadOverview = () => run(async () => setStats(await fetchAdminStats()));
  const loadUsers = (page = pagination.page) => run(async () => {
    const data = await fetchAdminUsers({ page, limit: pagination.limit, search, role, status, sort: 'created_at', order: 'desc' });
    setUsers(data.users);
    setPagination(data.pagination);
  });
  const loadAudit = () => run(async () => {
    const data = await fetchAdminAudit({ page: 1, limit: 100 });
    setAudit(data.entries);
  });
  const loadSystem = () => run(async () => setSystem(await fetchAdminSystem()));

  useEffect(() => {
    if (tab === 'overview') void loadOverview();
    if (tab === 'users') {
      void loadUsers(1);
      if (initialUserId) void run(async () => setUserDetail(await fetchAdminUser(initialUserId)));
    }
    if (tab === 'audit') void loadAudit();
    if (tab === 'system') void loadSystem();
  }, [tab]);

  useEffect(() => {
    if (tab !== 'users') return;
    const timer = setTimeout(() => void loadUsers(1), 300);
    return () => clearTimeout(timer);
  }, [search, role, status]);

  const updateUser = async (id: string, input: { role?: string; status?: string }) => {
    await run(async () => {
      const updated = await updateAdminUser(id, input);
      setUsers((prev) => prev.map((u) => u.id === id ? { ...u, ...updated } : u));
    });
  };

  const resetUser = async (id: string) => {
    let password = '';
    await run(async () => { password = await resetAdminUserPassword(id); });
    return password;
  };

  const removeUser = async (id: string) => {
    await run(async () => {
      await deleteAdminUser(id);
      await loadUsers(1);
    });
  };

  const chartData = stats ? {
    labels: [t('adminActive'), t('adminSuspended')],
    datasets: [{ data: [stats.activeUsers, stats.suspendedUsers], backgroundColor: ['#0ea5e9', '#f43f5e'], borderWidth: 0 }],
  } : null;

  return (
    <div className="min-h-dvh bg-slate-100 text-slate-900">
      <AppNavbar
        active="admin"
        currentUser={currentUser}
        onLogout={onLogout}
        onNavigate={onNavigate}
      />
      <main className="mx-auto max-w-[1440px] px-3 sm:px-6 py-5 sm:py-7 space-y-5">
        <PageHeader eyebrow="Data Pulse" title={t('adminArea')} description={t('workspaceEyebrow')} />
        <Segmented
          value={tab}
          onChange={(value) => setTab(value)}
          options={[
            { value: 'overview', label: t('adminOverview') },
            { value: 'users', label: t('adminUsers') },
            { value: 'audit', label: t('adminAudit') },
            { value: 'system', label: t('adminSystemHealth') },
          ]}
        />

        {error && (
          <Card className="border-rose-200 bg-rose-50 flex items-center justify-between gap-3">
            <p role="alert" className="text-sm font-semibold text-rose-700">{error}</p>
            <Button size="sm" onClick={() => {
              if (tab === 'overview') void loadOverview();
              else if (tab === 'users') void loadUsers();
              else if (tab === 'audit') void loadAudit();
              else void loadSystem();
            }}>{t('adminRetry')}</Button>
          </Card>
        )}

        {loading && <p className="text-sm text-slate-500" role="status">{t('adminLoading')}</p>}

        {tab === 'overview' && stats && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              <StatCard icon={<Users className="w-5 h-5" />} value={stats.totalUsers} label={t('adminTotalUsers')} tone="sky" />
              <StatCard icon={<Activity className="w-5 h-5" />} value={stats.signups7d} label={t('adminSignups7d')} tone="emerald" />
              <StatCard icon={<ShieldCheck className="w-5 h-5" />} value={stats.signups30d} label={t('adminSignups30d')} tone="violet" />
              <StatCard icon={<Database className="w-5 h-5" />} value={`${(stats.approximateStorageBytes / 1048576).toFixed(1)} MB`} label={t('adminStorage')} tone="amber" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <h2 className="font-bold mb-4">{t('adminStatus')}</h2>
                {chartData && <div className="h-64 max-w-md mx-auto"><Doughnut data={chartData} options={{ responsive: true, maintainAspectRatio: false }} /></div>}
              </Card>
            </div>
          </div>
        )}

        {tab === 'users' && (
          <Card className="p-0 overflow-hidden">
            {userDetail && (
              <div className="px-4 py-3 border-b border-slate-100 bg-sky-50/50">
                <p className="font-bold">{userDetail.full_name || userDetail.email}</p>
                <p className="text-xs text-slate-500" dir="ltr">{userDetail.email}</p>
              </div>
            )}
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-2">
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('adminSearchUsers')} className="sm:max-w-sm" />
              <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label={t('adminRole')}>
                <option value="all">{t('all')}</option>
                <option value="admin">Admin</option>
                <option value="analyst">Analyst</option>
                <option value="developer">Developer</option>
                <option value="viewer">Viewer</option>
              </Select>
              <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('adminStatus')}>
                <option value="all">{t('all')}</option>
                <option value="active">{t('adminActive')}</option>
                <option value="suspended">{t('adminSuspended')}</option>
              </Select>
            </div>
            <UsersTable users={users} currentUserId={String(currentUser.id)} onUpdate={updateUser} onReset={resetUser} onDelete={removeUser} />
            {pagination.totalPages > 1 && (
              <div className="p-3 flex justify-end gap-2 border-t border-slate-100">
                <Button size="sm" variant="secondary" disabled={pagination.page <= 1} onClick={() => void loadUsers(pagination.page - 1)}>{t('previous')}</Button>
                <span className="px-2 py-2 text-xs text-slate-500">{pagination.page}/{pagination.totalPages}</span>
                <Button size="sm" variant="secondary" disabled={pagination.page >= pagination.totalPages} onClick={() => void loadUsers(pagination.page + 1)}>{t('next')}</Button>
              </div>
            )}
          </Card>
        )}

        {tab === 'audit' && (
          <Card>
            {!audit.length ? <EmptyState icon={<ShieldCheck className="w-5 h-5" />} title={t('adminNoAudit')} description="" /> : (
              <div className="space-y-2">{audit.map((entry) => (
                <div key={entry.id} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2"><Badge tone="sky">{entry.action}</Badge><time className="text-xs text-slate-500">{new Date(entry.createdAt).toLocaleString()}</time></div>
                  <p className="mt-2 text-sm text-slate-700"><span dir="ltr">{entry.actorEmail}</span>{entry.targetEmail ? ` → ${entry.targetEmail}` : ''}</p>
                </div>
              ))}</div>
            )}
          </Card>
        )}

        {tab === 'system' && system && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card><h2 className="font-bold mb-3">PostgreSQL</h2><dl className="space-y-2 text-sm"><div className="flex justify-between"><dt>{t('adminStatus')}</dt><dd><Badge tone={system.databaseConnected ? 'emerald' : 'rose'}>{system.databaseConnected ? t('adminActive') : t('adminSuspended')}</Badge></dd></div><div className="flex justify-between"><dt>Latency</dt><dd>{system.dbLatencyMs} ms</dd></div></dl></Card>
            <Card><h2 className="font-bold mb-3">Runtime</h2><dl className="space-y-2 text-sm"><div className="flex justify-between"><dt>Node</dt><dd dir="ltr">{system.nodeVersion}</dd></div><div className="flex justify-between"><dt>Python</dt><dd><Badge tone={system.pythonAvailable ? 'emerald' : 'rose'}>{system.pythonAvailable ? t('adminActive') : t('adminSuspended')}</Badge></dd></div><div className="flex justify-between"><dt>Uptime</dt><dd>{system.uptimeSeconds}s</dd></div></dl></Card>
            <Card className="md:col-span-2"><h2 className="font-bold mb-3">Configured Features</h2><div className="flex flex-wrap gap-2">{Object.entries(system.features).map(([key, value]) => <Badge key={key} tone={value ? 'emerald' : 'slate'}>{key}: {value ? 'on' : 'off'}</Badge>)}</div></Card>
            <Card className="md:col-span-2"><h2 className="font-bold mb-3">Migrations</h2><div className="flex flex-wrap gap-2">{system.appliedMigrations.map((m: any) => <Badge key={m.id} tone="sky">{m.id}</Badge>)}</div></Card>
          </div>
        )}
      </main>
    </div>
  );
};
