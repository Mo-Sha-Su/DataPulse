import { Request } from 'express';

export interface AuthenticatedUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  plan: 'basic' | 'upgrade' | 'enterprise';
  status?: 'active' | 'suspended';
  last_login_at?: string | null;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
  workspaceId?: string;
  requestId?: string;
}
