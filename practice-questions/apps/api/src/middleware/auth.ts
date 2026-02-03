import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AuthenticationError, AuthorizationError } from '@canopy/utils';
import type { Permission, JWTPayload, AuthContext } from '@canopy/types';
import { config } from '../config/index.js';
import { prisma } from '../lib/prisma.js';

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      throw new AuthenticationError('No token provided');
    }

    const token = authHeader.slice(7);

    const payload = jwt.verify(token, config.jwtSecret) as JWTPayload;

    if (payload.type !== 'access') {
      throw new AuthenticationError('Invalid token type');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user || !user.isActive) {
      throw new AuthenticationError('User not found or inactive');
    }

    let firmUser: any = null;
    let firm: any = null;

    if (payload.firmId) {
      firmUser = await prisma.firmUser.findUnique({
        where: {
          firmId_userId: {
            firmId: payload.firmId,
            userId: user.id,
          },
        },
      });

      if (firmUser) {
        firm = await prisma.firm.findUnique({
          where: { id: payload.firmId },
        });
      }
    }

    req.auth = {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        avatarUrl: user.avatarUrl ?? undefined,
        phone: user.phone ?? undefined,
        isActive: user.isActive,
        emailVerified: user.emailVerified,
        lastLoginAt: user.lastLoginAt ?? undefined,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      firmUser: firmUser
        ? {
            id: firmUser.id,
            firmId: firmUser.firmId,
            userId: firmUser.userId,
            role: firmUser.role as 'owner' | 'admin' | 'manager' | 'staff' | 'readonly',
            title: firmUser.title ?? undefined,
            hourlyRate: firmUser.hourlyRate ? Number(firmUser.hourlyRate) : undefined,
            permissions: firmUser.permissions as Permission[],
            isOwner: firmUser.isOwner,
            invitedAt: firmUser.invitedAt ?? undefined,
            joinedAt: firmUser.joinedAt ?? undefined,
            createdAt: firmUser.createdAt,
            updatedAt: firmUser.updatedAt,
          }
        : undefined,
      firm: firm
        ? {
            id: firm.id,
            name: firm.name,
            slug: firm.slug,
            email: firm.email,
            phone: firm.phone ?? undefined,
            settings: {
              timezone: firm.timezone,
              dateFormat: firm.dateFormat,
              currency: firm.currency,
              fiscalYearStart: firm.fiscalYearStart,
              defaultHourlyRate: Number(firm.defaultHourlyRate),
              invoicePrefix: firm.invoicePrefix,
              invoiceNextNumber: firm.invoiceNextNumber,
              brandingColor: firm.brandingColor ?? undefined,
              logoUrl: firm.logoUrl ?? undefined,
              documentRetentionDays: firm.documentRetentionDays,
              autoReminders: firm.autoReminders,
              reminderDaysBefore: firm.reminderDaysBefore,
            },
            subscription: firm.subscription as 'starter' | 'professional' | 'enterprise',
            stripeConnectAccountId: firm.stripeConnectAccountId ?? undefined,
            createdAt: firm.createdAt,
            updatedAt: firm.updatedAt,
          }
        : undefined,
      permissions: (firmUser?.permissions ?? []) as Permission[],
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      next(new AuthenticationError('Invalid token'));
    } else if (error instanceof jwt.TokenExpiredError) {
      next(new AuthenticationError('Token expired'));
    } else {
      next(error);
    }
  }
};

export const requireFirm = (req: Request, _res: Response, next: NextFunction) => {
  if (!req.auth?.firm || !req.auth?.firmUser) {
    return next(new AuthorizationError('Firm context required'));
  }
  next();
};

export const requirePermission = (...permissions: Permission[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new AuthenticationError());
    }

    if (req.auth.firmUser?.isOwner || req.auth.firmUser?.role === 'owner') {
      return next();
    }

    const hasPermission = permissions.some((p) =>
      req.auth!.permissions.includes(p)
    );

    if (!hasPermission) {
      return next(new AuthorizationError(`Required permission: ${permissions.join(' or ')}`));
    }

    next();
  };
};

export const requireRole = (...roles: string[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth?.firmUser) {
      return next(new AuthorizationError('Firm membership required'));
    }

    if (req.auth.firmUser.isOwner) {
      return next();
    }

    if (!roles.includes(req.auth.firmUser.role)) {
      return next(new AuthorizationError(`Required role: ${roles.join(' or ')}`));
    }

    next();
  };
};
