import React, { useState } from 'react';
import { Shield, Trash2, RotateCcw, UserCheck, UserX } from 'lucide-react';
import { Badge, Button, EmptyState, Modal } from '../../ui';
import { useLanguage } from '../../i18n/LanguageContext';

export interface AdminUserRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  status: 'active' | 'suspended';
  last_login_at: string | null;
  created_at: string;
  usage: { datasets: number; dashboards: number };
}

interface Props {
  users: AdminUserRow[];
  currentUserId: string;
  onUpdate: (id: string, input: { role?: string; status?: string }) => Promise<void>;
  onReset: (id: string) => Promise<string>;
  onDelete: (id: string) => Promise<void>;
}

export const UsersTable: React.FC<Props> = ({ users, currentUserId, onUpdate, onReset, onDelete }) => {
  const { t } = useLanguage();
  const [selected, setSelected] = useState<AdminUserRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [deleteEmail, setDeleteEmail] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [busy, setBusy] = useState(false);

  if (!users.length) {
    return <EmptyState icon={<UserCheck className="w-5 h-5" />} title={t('adminNoUsers')} description="" />;
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-start text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500">
              <th className="px-3 py-3 text-start font-semibold">{t('account')}</th>
              <th className="px-3 py-3 text-start font-semibold">{t('adminRole')}</th>
              <th className="px-3 py-3 text-start font-semibold">{t('adminStatus')}</th>
              <th className="px-3 py-3 text-start font-semibold">{t('datasets')}</th>
              <th className="px-3 py-3 text-start font-semibold">{t('dashboards')}</th>
              <th className="px-3 py-3 text-end font-semibold">{t('edit')}</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => {
              const isSelf = user.id === currentUserId;
              return (
                <tr key={user.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                  <td className="px-3 py-3">
                    <p className="font-bold text-slate-900">{user.full_name || user.email}</p>
                    <p className="text-xs text-slate-500" dir="ltr">{user.email}</p>
                  </td>
                  <td className="px-3 py-3">
                    <select
                      aria-label={`${t('adminRole')}: ${user.email}`}
                      value={user.role}
                      disabled={isSelf || busy}
                      onChange={(e) => void onUpdate(user.id, { role: e.target.value })}
                      className="rounded-lg border border-slate-200 px-2 py-1.5 bg-white text-xs"
                    >
                      <option value="admin">Admin</option>
                      <option value="analyst">Analyst</option>
                      <option value="developer">Developer</option>
                      <option value="viewer">Viewer</option>
                    </select>
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={user.status === 'active' ? 'emerald' : 'rose'}>
                      {user.status === 'active' ? t('adminActive') : t('adminSuspended')}
                    </Badge>
                  </td>
                  <td className="px-3 py-3 tabular text-slate-700">{user.usage.datasets}</td>
                  <td className="px-3 py-3 tabular text-slate-700">{user.usage.dashboards}</td>
                  <td className="px-3 py-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isSelf || busy}
                        aria-label={user.status === 'active' ? t('adminSuspend') : t('adminActivate')}
                        onClick={() => void onUpdate(user.id, { status: user.status === 'active' ? 'suspended' : 'active' })}
                      >
                        {user.status === 'active' ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        aria-label={t('adminResetPassword')}
                        onClick={() => setSelected({ ...user })}
                      >
                        <RotateCcw className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isSelf || busy}
                        aria-label={t('adminDeleteUser')}
                        onClick={() => { setDeleteTarget(user); setDeleteEmail(''); setTemporaryPassword(''); }}
                      >
                        <Trash2 className="w-4 h-4 text-rose-600" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal
        isOpen={Boolean(selected && !temporaryPassword)}
        onClose={() => setSelected(null)}
        title={selected ? t('adminResetPassword') : ''}
      >
        {selected && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">{selected.email}</p>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => setSelected(null)}>{t('cancel')}</Button>
              <Button
                type="button"
                onClick={async () => {
                  setBusy(true);
                  try {
                    const password = await onReset(selected.id);
                    setTemporaryPassword(password);
                    setSelected(null);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {t('adminResetPassword')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={t('adminDeleteUser')}
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">{t('adminDeleteConfirm')}</p>
            <p className="text-sm font-bold" dir="ltr">{deleteTarget.email}</p>
            <label className="block">
              <span className="sr-only">{t('adminDeleteConfirm')}</span>
              <input
                value={deleteEmail}
                onChange={(e) => setDeleteEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                dir="ltr"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setDeleteTarget(null)}>{t('cancel')}</Button>
              <Button
                type="button"
                variant="danger"
                disabled={deleteEmail !== deleteTarget.email || busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onDelete(deleteTarget.id);
                    setDeleteTarget(null);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {t('delete')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(temporaryPassword)}
        onClose={() => setTemporaryPassword('')}
        title={t('adminTemporaryPassword')}
      >
        <code className="block rounded-xl bg-slate-100 border border-slate-200 px-4 py-3 text-sm select-text break-all" dir="ltr">{temporaryPassword}</code>
      </Modal>
    </>
  );
};
