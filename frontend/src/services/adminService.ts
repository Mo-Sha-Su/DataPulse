import { buildApiError } from './apiClient';
import { getAuthHeaders } from './authService';

const BASE = '/api/admin';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { ...getAuthHeaders(), ...(init?.headers || {}) },
  });
  if (!res.ok) throw await buildApiError(res, 'Admin request');
  return res.json();
}

export async function fetchAdminStats() {
  const data = await request<any>('/stats');
  return data.stats;
}

export async function fetchAdminUsers(params: Record<string, string | number>) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => qs.set(key, String(value)));
  return request<any>(`/users?${qs.toString()}`);
}

export async function fetchAdminUser(id: string) {
  const data = await request<any>(`/users/${encodeURIComponent(id)}`);
  return data.user;
}

export async function updateAdminUser(id: string, input: { role?: string; status?: string }) {
  const data = await request<any>(`/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  return data.user;
}

export async function resetAdminUserPassword(id: string) {
  const data = await request<any>(`/users/${encodeURIComponent(id)}/reset-password`, { method: 'POST', body: '{}' });
  return data.temporaryPassword as string;
}

export async function deleteAdminUser(id: string) {
  return request<any>(`/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function fetchAdminAudit(params: Record<string, string | number>) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => qs.set(key, String(value)));
  return request<any>(`/audit?${qs.toString()}`);
}

export async function fetchAdminSystem() {
  const data = await request<any>('/system');
  return data.system;
}
