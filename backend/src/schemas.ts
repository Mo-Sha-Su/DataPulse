import { z } from 'zod';

export const idSchema = z.string().min(1).max(128);

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address')),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  first_name: z.string().trim().max(100).optional(),
  last_name: z.string().trim().max(100).optional(),
  role: z.enum(['analyst', 'developer', 'viewer']).optional().default('analyst'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254),
  password: z.string().min(1).max(128),
});

export const datasetSchema = z.looseObject({
  id: idSchema,
  name: z.string().trim().min(1).max(255),
  description: z.string().max(5000).optional(),
  columns: z.array(z.any()).optional(),
  data: z.array(z.any()).optional(),
  cleanedData: z.array(z.any()).nullable().optional(),
  cleaningPipeline: z.array(z.any()).optional(),
  tags: z.array(z.string().max(100)).max(100).optional(),
  sourceFileSizeBytes: z.number().int().nonnegative().optional(),
});

export const datasetUpdateSchema = datasetSchema.partial().extend({ name: datasetSchema.shape.name.optional() });

export const versionSchema = z.object({
  transformation_steps: z.array(z.any()).optional(),
  row_count: z.number().int().nonnegative().optional(),
  column_count: z.number().int().nonnegative().optional(),
});

export const dashboardSchema = z.looseObject({
  id: idSchema,
  name: z.string().trim().min(1).max(255).optional(),
  description: z.string().max(5000).optional(),
  thumbnail: z.string().trim().max(32).optional(),
  usedFor: z.string().trim().max(255).optional(),
  globalFilters: z.array(z.any()).optional(),
  canvas: z.any().optional(),
  widgets: z.array(z.any()).optional(),
  dataModel: z.any().optional(),
});

export const modelSchema = z.looseObject({
  id: idSchema,
  name: z.string().max(255).optional(),
});

export const settingsSchema = z.object({
  preferences: z.record(z.string(), z.any()).optional(),
  theme: z.string().max(20).optional(),
});

export const adminUsersQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(25),
  search: z.string().trim().max(254).optional().default(''),
  role: z.enum(['admin', 'analyst', 'developer', 'viewer', 'all']).optional().default('all'),
  status: z.enum(['active', 'suspended', 'all']).optional().default('all'),
  sort: z.enum(['created_at', 'email', 'full_name', 'last_login_at', 'role', 'status']).optional().default('created_at'),
  order: z.enum(['asc', 'desc']).optional().default('desc'),
});

export const adminUserUpdateSchema = z.object({
  role: z.enum(['admin', 'analyst', 'developer', 'viewer']).optional(),
  status: z.enum(['active', 'suspended']).optional(),
}).refine((v) => v.role !== undefined || v.status !== undefined, {
  message: 'role or status is required',
});

export const adminAuditQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(25),
  action: z.string().trim().max(100).optional(),
  actor_email: z.string().trim().max(254).optional(),
  target_email: z.string().trim().max(254).optional(),
});

