import crypto from 'crypto';
import { PoolClient } from 'pg';
import { ping, query, tx } from '../db';
import { forbidden, notFound } from '../lib/errors';
import { toIsoTimestamp } from '../lib/dates';

function userApi(row: any) {
  return {
    id: String(row.id),
    email: row.email,
    full_name: row.full_name || '',
    role: String(row.role || 'analyst').toLowerCase(),
    status: row.status || 'active',
    last_login_at: row.last_login_at ? toIsoTimestamp(row.last_login_at) : null,
    created_at: toIsoTimestamp(row.created_at),
  };
}

export async function getAdminStats() {
  const [totals] = await query<any>(`
    SELECT
      (SELECT count(*) FROM users) AS total_users,
      (SELECT count(*) FROM users WHERE status = 'active') AS active_users,
      (SELECT count(*) FROM users WHERE status = 'suspended') AS suspended_users,
      (SELECT count(*) FROM users WHERE created_at >= now() - interval '7 days') AS signups_7d,
      (SELECT count(*) FROM users WHERE created_at >= now() - interval '30 days') AS signups_30d,
      (SELECT count(*) FROM datasets) AS total_datasets,
      (SELECT count(*) FROM dashboards) AS total_dashboards
  `);
  const storageRows = await query<{ bytes: string }>(`
    SELECT COALESCE(sum(pg_total_relation_size(c.oid)), 0)::text AS bytes
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname IN ('users','workspaces','datasets','dataset_versions','dashboards','data_models','user_settings','admin_audit_log')
  `);
  return {
    totalUsers: Number(totals.total_users),
    activeUsers: Number(totals.active_users),
    suspendedUsers: Number(totals.suspended_users),
    signups7d: Number(totals.signups_7d),
    signups30d: Number(totals.signups_30d),
    totalDatasets: Number(totals.total_datasets),
    totalDashboards: Number(totals.total_dashboards),
    approximateStorageBytes: Number(storageRows[0]?.bytes || 0),
  };
}

export async function listAdminUsers(input: {
  page: number;
  limit: number;
  search: string;
  role: string;
  status: string;
  sort: string;
  order: 'asc' | 'desc';
}) {
  const allowedSort: Record<string, string> = {
    created_at: 'u.created_at',
    email: 'u.email',
    full_name: 'u.full_name',
    last_login_at: 'u.last_login_at',
    role: 'u.role',
    status: 'u.status',
  };
  const sort = allowedSort[input.sort] || 'u.created_at';
  const direction = input.order === 'asc' ? 'ASC' : 'DESC';
  const where: string[] = [];
  const params: unknown[] = [];
  if (input.search) {
    params.push(`%${input.search.toLowerCase()}%`);
    where.push(`(lower(u.email) LIKE $${params.length} OR lower(coalesce(u.full_name,'')) LIKE $${params.length})`);
  }
  if (input.role !== 'all') {
    params.push(input.role);
    where.push(`u.role = $${params.length}`);
  }
  if (input.status !== 'all') {
    params.push(input.status);
    where.push(`u.status = $${params.length}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  params.push(input.limit);
  const limitParam = params.length;
  params.push((input.page - 1) * input.limit);
  const offsetParam = params.length;

  const countRows = await query<{ count: string }>(`SELECT count(*)::text AS count FROM users u ${whereSql}`, params.slice(0, -2));
  const rows = await query<any>(`
    SELECT u.id, u.email, u.full_name, u.role, u.status, u.last_login_at, u.created_at,
      COALESCE(w.dataset_count, 0)::int AS dataset_count,
      COALESCE(w.dashboard_count, 0)::int AS dashboard_count
    FROM users u
    LEFT JOIN (
      SELECT ws.owner_id,
        (SELECT count(*) FROM datasets d WHERE d.workspace_id = ws.id) AS dataset_count,
        (SELECT count(*) FROM dashboards d WHERE d.workspace_id = ws.id) AS dashboard_count
      FROM workspaces ws
    ) w ON w.owner_id = u.id
    ${whereSql}
    ORDER BY ${sort} ${direction} NULLS LAST
    LIMIT $${limitParam} OFFSET $${offsetParam}
  `, params);
  return {
    users: rows.map((row) => ({
      ...userApi(row),
      usage: {
        datasets: Number(row.dataset_count),
        dashboards: Number(row.dashboard_count),
      },
    })),
    pagination: {
      page: input.page,
      limit: input.limit,
      total: Number(countRows[0]?.count || 0),
      totalPages: Math.max(1, Math.ceil(Number(countRows[0]?.count || 0) / input.limit)),
    },
  };
}

export async function getAdminUser(id: string) {
  const rows = await query<any>(`
    SELECT u.*,
      (SELECT count(*) FROM workspaces ws WHERE ws.owner_id = u.id) AS workspace_count,
      (SELECT count(*) FROM datasets d JOIN workspaces ws ON ws.id=d.workspace_id WHERE ws.owner_id=u.id) AS dataset_count,
      (SELECT count(*) FROM dashboards d JOIN workspaces ws ON ws.id=d.workspace_id WHERE ws.owner_id=u.id) AS dashboard_count
    FROM users u WHERE u.id=$1::uuid LIMIT 1
  `, [id]);
  if (!rows[0]) throw notFound('User not found');
  const row = rows[0];
  return {
    ...userApi(row),
    usage: {
      workspaces: Number(row.workspace_count),
      datasets: Number(row.dataset_count),
      dashboards: Number(row.dashboard_count),
    },
  };
}

export async function assertAdminMutationAllowed(actorId: string, targetId: string, desiredRole?: string, desiredStatus?: string) {
  if (targetId === actorId && (desiredRole === 'viewer' || desiredRole === 'developer' || desiredRole === 'analyst' || desiredStatus === 'suspended' || desiredRole === undefined && desiredStatus === undefined)) {
    throw forbidden('You cannot demote or suspend yourself');
  }
  if (targetId === actorId && desiredRole === 'admin' && desiredStatus === 'active') return;
  if (targetId === actorId) return;

  const target = await query<{ role: string; status: string }>(`SELECT role, status FROM users WHERE id=$1::uuid`, [targetId]);
  if (!target[0]) throw notFound('User not found');
  if ((desiredRole && desiredRole !== 'admin') || desiredStatus === 'suspended') {
    if (String(target[0].role).toLowerCase() === 'admin') {
      const activeAdmins = await query<{ count: string }>(`SELECT count(*)::text AS count FROM users WHERE role='admin' AND status='active'`);
      if (Number(activeAdmins[0].count) <= 1) throw forbidden('The last active admin cannot be changed');
    }
  }
}

export async function updateAdminUser(actorId: string, id: string, input: { role?: string; status?: string }) {
  if (id === actorId) {
    if (input.status === 'suspended' || (input.role && input.role !== 'admin')) {
      throw forbidden('You cannot demote or suspend yourself');
    }
  }
  await assertAdminMutationAllowed(actorId, id, input.role, input.status);
  const rows = await query<any>(`
    UPDATE users SET
      role = COALESCE($2, role),
      status = COALESCE($3, status),
      suspended_at = CASE WHEN $3 = 'suspended' THEN COALESCE(suspended_at, now()) WHEN $3 = 'active' THEN NULL ELSE suspended_at END,
      updated_at = now()
    WHERE id=$1::uuid
    RETURNING id, email, full_name, role, status, last_login_at, created_at
  `, [id, input.role ?? null, input.status ?? null]);
  if (!rows[0]) throw notFound('User not found');
  return userApi(rows[0]);
}

export function generateTemporaryPassword(): string {
  return crypto.randomBytes(18).toString('base64').replace(/[+/=]/g, '').slice(0, 24) + 'A1!';
}

export async function resetAdminUserPassword(id: string, passwordHash: string) {
  const rows = await query<any>(`UPDATE users SET hashed_password=$2, updated_at=now() WHERE id=$1::uuid RETURNING id, email`, [id, passwordHash]);
  if (!rows[0]) throw notFound('User not found');
  return rows[0];
}

export async function deleteAdminUser(actorId: string, id: string) {
  if (id === actorId) throw forbidden('You cannot delete yourself');
  return tx(async (client) => {
    const target = await client.query(`SELECT id, email, role, status FROM users WHERE id=$1::uuid FOR UPDATE`, [id]);
    if (!target.rows[0]) throw notFound('User not found');
    if (String(target.rows[0].role).toLowerCase() === 'admin' && String(target.rows[0].status).toLowerCase() === 'active') {
      const active = await client.query(`SELECT count(*)::int AS count FROM users WHERE role='admin' AND status='active'`);
      if (Number(active.rows[0].count) <= 1) throw forbidden('The last active admin cannot be deleted');
    }

    const workspaces = await client.query(`SELECT id FROM workspaces WHERE owner_id=$1::uuid`, [id]);
    for (const ws of workspaces.rows) {
      await client.query(`DELETE FROM dataset_versions WHERE dataset_id IN (SELECT id::varchar FROM datasets WHERE workspace_id=$1::uuid)`, [ws.id]);
      await client.query(`DELETE FROM datasets WHERE workspace_id=$1::uuid`, [ws.id]);
      await client.query(`DELETE FROM data_models WHERE workspace_id=$1::uuid`, [ws.id]);
      await client.query(`DELETE FROM dashboards WHERE workspace_id=$1::uuid`, [ws.id]);
      await client.query(`DELETE FROM user_settings WHERE user_id=$1::uuid`, [id]);
      await client.query(`DELETE FROM workspaces WHERE id=$1::uuid`, [ws.id]);
    }
    await client.query(`DELETE FROM user_settings WHERE user_id=$1::uuid`, [id]);
    await client.query(`DELETE FROM users WHERE id=$1::uuid`, [id]);
    return { id: String(target.rows[0].id), email: String(target.rows[0].email) };
  });
}

export async function addAdminAudit(input: {
  actorId: string;
  actorEmail: string;
  action: string;
  targetUserId?: string | null;
  targetEmail?: string | null;
  details?: Record<string, unknown>;
  ip?: string;
}) {
  await query(
    `INSERT INTO admin_audit_log (id, actor_id, actor_email, action, target_user_id, target_email, details, ip)
     VALUES ($1::uuid,$2::uuid,$3,$4,$5::uuid,$6,$7::jsonb,$8)`,
    [
      crypto.randomUUID(), input.actorId, input.actorEmail, input.action,
      input.targetUserId || null, input.targetEmail || null,
      JSON.stringify(input.details || {}), input.ip || null,
    ],
  );
}

export async function listAdminAudit(input: { page: number; limit: number; action?: string; actor_email?: string; target_email?: string }) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (input.action) { params.push(input.action); where.push(`action=$${params.length}`); }
  if (input.actor_email) { params.push(`%${input.actor_email.toLowerCase()}%`); where.push(`lower(actor_email) LIKE $${params.length}`); }
  if (input.target_email) { params.push(`%${input.target_email.toLowerCase()}%`); where.push(`lower(target_email) LIKE $${params.length}`); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  params.push(input.limit);
  const limitParam = params.length;
  params.push((input.page - 1) * input.limit);
  const offsetParam = params.length;
  const count = await query<{ count: string }>(`SELECT count(*)::text AS count FROM admin_audit_log ${whereSql}`, params.slice(0, -2));
  const rows = await query<any>(`
    SELECT * FROM admin_audit_log ${whereSql} ORDER BY created_at DESC LIMIT $${limitParam} OFFSET $${offsetParam}
  `, params);
  return {
    entries: rows.map((r) => ({
      id: String(r.id),
      actorId: r.actor_id ? String(r.actor_id) : null,
      actorEmail: r.actor_email,
      action: r.action,
      targetUserId: r.target_user_id ? String(r.target_user_id) : null,
      targetEmail: r.target_email,
      details: r.details || {},
      ip: r.ip,
      createdAt: toIsoTimestamp(r.created_at),
    })),
    pagination: { page: input.page, limit: input.limit, total: Number(count[0]?.count || 0), totalPages: Math.max(1, Math.ceil(Number(count[0]?.count || 0) / input.limit)) },
  };
}

export async function getAdminSystemHealth() {
  let dbLatencyMs = -1;
  try { dbLatencyMs = await ping(); } catch { /* reported as unavailable */ }
  const migrations = await query<{ id: string; applied_at: string }>(`SELECT id, applied_at FROM schema_migrations ORDER BY applied_at DESC`);
  return {
    dbLatencyMs,
    databaseConnected: dbLatencyMs >= 0,
    appliedMigrations: migrations.map((m) => ({ id: m.id, appliedAt: toIsoTimestamp(m.applied_at) })),
    nodeVersion: process.version,
    uptimeSeconds: Math.floor(process.uptime()),
    features: {
      neonConfigured: Boolean(process.env.DATABASE_URL),
      corsConfigured: Boolean(process.env.ALLOWED_ORIGINS),
      jwtConfigured: Boolean(process.env.JWT_SECRET),
      cspEnabled: process.env.CSP_MODE !== 'off',
      autoMigrate: process.env.AUTO_MIGRATE !== 'false',
    },
  };
}
