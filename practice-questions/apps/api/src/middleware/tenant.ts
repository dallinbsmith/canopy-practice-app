import type { Request, Response, NextFunction } from 'express';
import { AuthorizationError } from '@canopy/utils';

export const tenantContext = (req: Request, _res: Response, next: NextFunction) => {
  if (!req.auth?.firm) {
    return next(new AuthorizationError('Tenant context required'));
  }
  next();
};

export const getFirmId = (req: Request): string => {
  if (!req.auth?.firm) {
    throw new AuthorizationError('Tenant context required');
  }
  return req.auth.firm.id;
};

export const getUserId = (req: Request): string => {
  if (!req.auth?.firmUser) {
    throw new AuthorizationError('User context required');
  }
  return req.auth.firmUser.id;
};

export const createTenantFilter = (req: Request) => {
  return {
    firmId: getFirmId(req),
  };
};
