export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  phone?: string;
  isActive: boolean;
  emailVerified: boolean;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface FirmUser {
  id: string;
  firmId: string;
  userId: string;
  role: UserRole;
  title?: string;
  hourlyRate?: number;
  permissions: Permission[];
  isOwner: boolean;
  invitedAt?: Date;
  joinedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type UserRole = 'owner' | 'admin' | 'manager' | 'staff' | 'readonly';

export type Permission =
  | 'clients:read'
  | 'clients:write'
  | 'clients:delete'
  | 'documents:read'
  | 'documents:write'
  | 'documents:delete'
  | 'tasks:read'
  | 'tasks:write'
  | 'tasks:delete'
  | 'tasks:assign'
  | 'time:read'
  | 'time:write'
  | 'time:approve'
  | 'billing:read'
  | 'billing:write'
  | 'billing:delete'
  | 'payments:read'
  | 'payments:process'
  | 'reports:read'
  | 'reports:export'
  | 'analytics:read'
  | 'analytics:export'
  | 'settings:read'
  | 'settings:write'
  | 'users:read'
  | 'users:write'
  | 'users:delete';

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  owner: [
    'clients:read', 'clients:write', 'clients:delete',
    'documents:read', 'documents:write', 'documents:delete',
    'tasks:read', 'tasks:write', 'tasks:delete', 'tasks:assign',
    'time:read', 'time:write', 'time:approve',
    'billing:read', 'billing:write', 'billing:delete',
    'payments:read', 'payments:process',
    'reports:read', 'reports:export',
    'analytics:read', 'analytics:export',
    'settings:read', 'settings:write',
    'users:read', 'users:write', 'users:delete',
  ],
  admin: [
    'clients:read', 'clients:write', 'clients:delete',
    'documents:read', 'documents:write', 'documents:delete',
    'tasks:read', 'tasks:write', 'tasks:delete', 'tasks:assign',
    'time:read', 'time:write', 'time:approve',
    'billing:read', 'billing:write', 'billing:delete',
    'payments:read', 'payments:process',
    'reports:read', 'reports:export',
    'analytics:read', 'analytics:export',
    'settings:read', 'settings:write',
    'users:read', 'users:write',
  ],
  manager: [
    'clients:read', 'clients:write',
    'documents:read', 'documents:write',
    'tasks:read', 'tasks:write', 'tasks:assign',
    'time:read', 'time:write', 'time:approve',
    'billing:read', 'billing:write',
    'payments:read',
    'reports:read',
    'analytics:read',
    'users:read',
  ],
  staff: [
    'clients:read',
    'documents:read', 'documents:write',
    'tasks:read', 'tasks:write',
    'time:read', 'time:write',
    'billing:read',
  ],
  readonly: [
    'clients:read',
    'documents:read',
    'tasks:read',
    'time:read',
    'billing:read',
  ],
};

export interface CreateUserInput {
  email: string;
  firstName: string;
  lastName: string;
  password: string;
}

export interface InviteUserInput {
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  title?: string;
  hourlyRate?: number;
}

export interface UpdateUserInput {
  firstName?: string;
  lastName?: string;
  phone?: string;
  avatarUrl?: string;
}

export interface UpdateFirmUserInput {
  role?: UserRole;
  title?: string;
  hourlyRate?: number;
  permissions?: Permission[];
}
