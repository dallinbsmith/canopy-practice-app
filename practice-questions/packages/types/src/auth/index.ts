import type { User, FirmUser, Permission } from '../entities/user';
import type { Firm } from '../entities/firm';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: 'Bearer';
}

export interface JWTPayload {
  sub: string;
  email: string;
  firmId?: string;
  role?: string;
  permissions?: Permission[];
  iat: number;
  exp: number;
  type: 'access' | 'refresh';
}

export interface AuthContext {
  user: User;
  firmUser?: FirmUser;
  firm?: Firm;
  permissions: Permission[];
}

export interface LoginInput {
  email: string;
  password: string;
  firmSlug?: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  firmName: string;
}

export interface RefreshTokenInput {
  refreshToken: string;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface ResetPasswordInput {
  token: string;
  password: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface VerifyEmailInput {
  token: string;
}

export interface AuthResponse {
  user: User;
  firmUser?: FirmUser;
  firm?: Firm;
  tokens: AuthTokens;
}

export interface SecureLinkToken {
  id: string;
  firmId: string;

  type: SecureLinkType;

  resourceType: 'document' | 'invoice' | 'engagement' | 'task';
  resourceId: string;

  clientId?: string;

  permissions: SecureLinkPermission[];

  accessCode?: string;

  expiresAt: Date;
  maxUses?: number;
  useCount: number;

  lastAccessedAt?: Date;
  lastAccessedIp?: string;

  createdById: string;
  createdAt: Date;
}

export type SecureLinkType = 'view' | 'sign' | 'upload' | 'pay';

export type SecureLinkPermission =
  | 'view'
  | 'download'
  | 'sign'
  | 'upload'
  | 'pay'
  | 'comment';

export interface CreateSecureLinkInput {
  type: SecureLinkType;
  resourceType: 'document' | 'invoice' | 'engagement' | 'task';
  resourceId: string;
  clientId?: string;
  permissions?: SecureLinkPermission[];
  expiresInDays?: number;
  maxUses?: number;
  accessCode?: string;
}

export interface ValidateSecureLinkInput {
  token: string;
  accessCode?: string;
}
