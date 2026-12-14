import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth';
import { asyncHandler, validate } from '../middleware/errors';
import { badRequest, forbidden, notFound } from '../lib/errors';
import { hashPassword } from '../lib/password';
import {
  addAdminAudit,
  deleteAdminUser,
  generateTemporaryPassword,
  getAdminStats,
  getAdminSystemHealth,
  getAdminUser,
  listAdminAudit,
  listAdminUsers,
  resetAdminUserPassword,
  updateAdminUser,
} from '../repositories/admin';
import {
  adminAuditQuerySchema,
  adminUserUpdateSchema,
  adminUsersQuerySchema,
  idSchema,
} from '../schemas';
import { AuthenticatedRequest } from '../types';

const router = Router();
router.use(requireAuth, requireRole('admin'));

function audit(req: AuthenticatedRequest, action: string, target?: { id?: string; email?: string }, details: Record<string, unknown> = {}) {
  return addAdminAudit({
    actorId: req.user!.id,
    actorEmail: req.user!.email,
    action,
    targetUserId: target?.id,
    targetEmail: target?.email,
    details,
    ip: req.ip,
  });
}

router.get('/stats', asyncHandler(async (_req, res) => {
  res.json({ success: true, stats: await getAdminStats() });
}));

router.get('/users', validate(adminUsersQuerySchema, 'query'), asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await listAdminUsers(req.query as unknown as z.infer<typeof adminUsersQuerySchema>)) });
}));

router.get('/users/:id', asyncHandler(async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) throw badRequest('Invalid user id');
  res.json({ success: true, user: await getAdminUser(id.data) });
}));

router.patch('/users/:id', validate(adminUserUpdateSchema), asyncHandler(async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) throw badRequest('Invalid user id');
  const body = req.body as z.infer<typeof adminUserUpdateSchema>;
  const before = await getAdminUser(id.data);
  const updated = await updateAdminUser(req.user!.id, id.data, body);
  await audit(req as AuthenticatedRequest, 'user.updated', { id: id.data, email: before.email }, {
    role: body.role,
    status: body.status,
  });
  res.json({ success: true, user: updated });
}));

router.post('/users/:id/reset-password', asyncHandler(async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) throw badRequest('Invalid user id');
  const target = await getAdminUser(id.data);
  const temporaryPassword = generateTemporaryPassword();
  await resetAdminUserPassword(id.data, await hashPassword(temporaryPassword));
  await audit(req as AuthenticatedRequest, 'user.password_reset', { id: id.data, email: target.email });
  res.json({ success: true, temporaryPassword });
}));

router.delete('/users/:id', asyncHandler(async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) throw badRequest('Invalid user id');
  const target = await getAdminUser(id.data);
  const deleted = await deleteAdminUser(req.user!.id, id.data);
  await audit(req as AuthenticatedRequest, 'user.deleted', { id: deleted.id, email: deleted.email });
  res.json({ success: true, deleted: { id: deleted.id, email: deleted.email } });
}));

router.get('/audit', validate(adminAuditQuerySchema, 'query'), asyncHandler(async (req, res) => {
  res.json({ success: true, ...(await listAdminAudit(req.query as unknown as z.infer<typeof adminAuditQuerySchema>)) });
}));

router.get('/system', asyncHandler(async (_req, res) => {
  res.json({ success: true, system: await getAdminSystemHealth() });
}));

export default router;
