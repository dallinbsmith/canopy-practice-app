import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { generatePrefixedId } from '@canopy/utils';
import { config } from '../../config';

const prisma = new PrismaClient();

export interface ClientPortalUser {
  id: string;
  clientId: string;
  firmId: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface PortalTokenPayload {
  sub: string;
  clientId: string;
  firmId: string;
  email: string;
  type: 'portal';
}

export const portalAuthService = {
  createPortalUser: async (
    firmId: string,
    clientId: string,
    email: string,
    firstName: string,
    lastName: string,
    sendInvite = true
  ): Promise<any> => {
    const existing = await prisma.clientPortalUser.findFirst({
      where: { clientId, email },
    });

    if (existing) {
      throw new Error('Portal user already exists');
    }

    const inviteToken = crypto.randomBytes(32).toString('hex');
    const inviteExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const portalUser = await prisma.clientPortalUser.create({
      data: {
        id: generatePrefixedId('cpu'),
        firmId,
        clientId,
        email,
        firstName,
        lastName,
        status: 'invited',
        inviteToken,
        inviteExpiresAt,
      },
    });

    if (sendInvite) {
      await portalAuthService.sendInviteEmail(portalUser, inviteToken);
    }

    return portalUser;
  },

  sendInviteEmail: async (portalUser: any, token: string): Promise<void> => {
    const inviteUrl = `${config.portalUrl}/accept-invite?token=${token}`;
    console.log(`[EMAIL] Portal invite to ${portalUser.email}: ${inviteUrl}`);
  },

  acceptInvite: async (
    token: string,
    password: string
  ): Promise<{ user: any; tokens: { accessToken: string; refreshToken: string } }> => {
    const portalUser = await prisma.clientPortalUser.findFirst({
      where: {
        inviteToken: token,
        inviteExpiresAt: { gt: new Date() },
        status: 'invited',
      },
    });

    if (!portalUser) {
      throw new Error('Invalid or expired invite');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const updated = await prisma.clientPortalUser.update({
      where: { id: portalUser.id },
      data: {
        passwordHash,
        status: 'active',
        inviteToken: null,
        inviteExpiresAt: null,
        activatedAt: new Date(),
      },
    });

    const tokens = await portalAuthService.generateTokens(updated);

    return { user: updated, tokens };
  },

  login: async (
    email: string,
    password: string
  ): Promise<{ user: any; tokens: { accessToken: string; refreshToken: string } }> => {
    const portalUser = await prisma.clientPortalUser.findFirst({
      where: { email, status: 'active' },
      include: {
        client: { select: { id: true, name: true } },
        firm: { select: { id: true, name: true } },
      },
    });

    if (!portalUser || !portalUser.passwordHash) {
      throw new Error('Invalid credentials');
    }

    const validPassword = await bcrypt.compare(password, portalUser.passwordHash);
    if (!validPassword) {
      throw new Error('Invalid credentials');
    }

    await prisma.clientPortalUser.update({
      where: { id: portalUser.id },
      data: { lastLoginAt: new Date() },
    });

    const tokens = await portalAuthService.generateTokens(portalUser);

    return { user: portalUser, tokens };
  },

  generateTokens: async (
    portalUser: any
  ): Promise<{ accessToken: string; refreshToken: string }> => {
    const payload: PortalTokenPayload = {
      sub: portalUser.id,
      clientId: portalUser.clientId,
      firmId: portalUser.firmId,
      email: portalUser.email,
      type: 'portal',
    };

    const accessToken = jwt.sign(payload, config.jwtSecret, {
      expiresIn: config.jwtExpiresIn as string,
    } as jwt.SignOptions);

    const refreshToken = jwt.sign(
      { ...payload, refresh: true },
      config.jwtSecret,
      { expiresIn: config.jwtRefreshExpiresIn as string } as jwt.SignOptions
    );

    await prisma.portalRefreshToken.create({
      data: {
        id: generatePrefixedId('prt'),
        portalUserId: portalUser.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return { accessToken, refreshToken };
  },

  refreshTokens: async (
    refreshToken: string
  ): Promise<{ accessToken: string; refreshToken: string }> => {
    try {
      const decoded = jwt.verify(refreshToken, config.jwtSecret) as PortalTokenPayload & { refresh: boolean };

      if (!decoded.refresh || decoded.type !== 'portal') {
        throw new Error('Invalid token');
      }

      const storedToken = await prisma.portalRefreshToken.findFirst({
        where: {
          token: refreshToken,
          expiresAt: { gt: new Date() },
          revokedAt: null,
        },
        include: { portalUser: true },
      });

      if (!storedToken) {
        throw new Error('Invalid or expired refresh token');
      }

      await prisma.portalRefreshToken.update({
        where: { id: storedToken.id },
        data: { revokedAt: new Date() },
      });

      return portalAuthService.generateTokens(storedToken.portalUser);
    } catch {
      throw new Error('Invalid refresh token');
    }
  },

  logout: async (refreshToken: string): Promise<void> => {
    await prisma.portalRefreshToken.updateMany({
      where: { token: refreshToken },
      data: { revokedAt: new Date() },
    });
  },

  requestPasswordReset: async (email: string): Promise<void> => {
    const portalUser = await prisma.clientPortalUser.findFirst({
      where: { email, status: 'active' },
    });

    if (!portalUser) {
      return;
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await prisma.clientPortalUser.update({
      where: { id: portalUser.id },
      data: { resetToken, resetExpiresAt },
    });

    const resetUrl = `${config.portalUrl}/reset-password?token=${resetToken}`;
    console.log(`[EMAIL] Password reset to ${email}: ${resetUrl}`);
  },

  resetPassword: async (token: string, newPassword: string): Promise<void> => {
    const portalUser = await prisma.clientPortalUser.findFirst({
      where: {
        resetToken: token,
        resetExpiresAt: { gt: new Date() },
      },
    });

    if (!portalUser) {
      throw new Error('Invalid or expired reset token');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await prisma.clientPortalUser.update({
      where: { id: portalUser.id },
      data: {
        passwordHash,
        resetToken: null,
        resetExpiresAt: null,
      },
    });

    await prisma.portalRefreshToken.updateMany({
      where: { portalUserId: portalUser.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  verifyToken: async (token: string): Promise<ClientPortalUser> => {
    try {
      const decoded = jwt.verify(token, config.jwtSecret) as PortalTokenPayload;

      if (decoded.type !== 'portal') {
        throw new Error('Invalid token type');
      }

      const portalUser = await prisma.clientPortalUser.findUnique({
        where: { id: decoded.sub },
      });

      if (!portalUser || portalUser.status !== 'active') {
        throw new Error('User not found or inactive');
      }

      return {
        id: portalUser.id,
        clientId: portalUser.clientId,
        firmId: portalUser.firmId,
        email: portalUser.email,
        firstName: portalUser.firstName,
        lastName: portalUser.lastName,
      };
    } catch {
      throw new Error('Invalid token');
    }
  },
};
