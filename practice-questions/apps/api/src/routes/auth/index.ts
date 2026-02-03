import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { ValidationError, AuthenticationError, ConflictError, AuthorizationError } from '@canopy/utils';
import { generateSecureToken } from '@canopy/utils';
import { asyncHandler } from '../../middleware/error.js';
import { authenticate } from '../../middleware/auth.js';
import { prisma } from '../../lib/prisma.js';
import { config } from '../../config/index.js';
import type { JWTPayload, AuthTokens } from '@canopy/types';

export const authRouter: Router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  firmName: z.string().min(1),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
  firmSlug: z.string().optional(),
});

const createTokens = async (
  userId: string,
  firmId?: string,
  role?: string,
  permissions?: string[]
): Promise<AuthTokens> => {
  const accessPayload: JWTPayload = {
    sub: userId,
    email: '',
    firmId,
    role,
    permissions: permissions as JWTPayload['permissions'],
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 24 * 60 * 60,
    type: 'access',
  };

  const accessToken = jwt.sign(accessPayload, config.jwtSecret);

  const refreshToken = generateSecureToken(64);
  const refreshExpiresAt = new Date();
  refreshExpiresAt.setDate(refreshExpiresAt.getDate() + 7);

  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId,
      expiresAt: refreshExpiresAt,
    },
  });

  return {
    accessToken,
    refreshToken,
    expiresIn: 24 * 60 * 60,
    tokenType: 'Bearer',
  };
};

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body);

    const existingUser = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase() },
    });

    if (existingUser) {
      throw new ConflictError('User with this email already exists');
    }

    const slug = data.firmName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const existingFirm = await prisma.firm.findUnique({
      where: { slug },
    });

    if (existingFirm) {
      throw new ConflictError('Firm with this name already exists');
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: data.email.toLowerCase(),
          passwordHash,
          firstName: data.firstName,
          lastName: data.lastName,
        },
      });

      const firm = await tx.firm.create({
        data: {
          name: data.firmName,
          slug,
          email: data.email.toLowerCase(),
        },
      });

      const firmUser = await tx.firmUser.create({
        data: {
          firmId: firm.id,
          userId: user.id,
          role: 'owner',
          isOwner: true,
          joinedAt: new Date(),
        },
      });

      return { user, firm, firmUser };
    });

    const tokens = await createTokens(
      result.user.id,
      result.firm.id,
      'owner',
      []
    );

    res.status(201).json({
      user: {
        id: result.user.id,
        email: result.user.email,
        firstName: result.user.firstName,
        lastName: result.user.lastName,
      },
      firm: {
        id: result.firm.id,
        name: result.firm.name,
        slug: result.firm.slug,
      },
      tokens,
    });
  })
);

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase() },
      include: {
        firmUsers: {
          include: {
            firm: true,
          },
        },
      },
    });

    if (!user) {
      throw new AuthenticationError('Invalid credentials');
    }

    const validPassword = await bcrypt.compare(data.password, user.passwordHash);
    if (!validPassword) {
      throw new AuthenticationError('Invalid credentials');
    }

    if (!user.isActive) {
      throw new AuthenticationError('Account is inactive');
    }

    let firmUser = user.firmUsers[0];

    if (data.firmSlug) {
      const targetFirmUser = user.firmUsers.find(
        (fu) => fu.firm.slug === data.firmSlug
      );
      if (!targetFirmUser) {
        throw new AuthenticationError('You do not have access to this firm');
      }
      firmUser = targetFirmUser;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const tokens = await createTokens(
      user.id,
      firmUser?.firmId,
      firmUser?.role,
      firmUser?.permissions
    );

    res.json({
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        avatarUrl: user.avatarUrl,
      },
      firm: firmUser
        ? {
            id: firmUser.firm.id,
            name: firmUser.firm.name,
            slug: firmUser.firm.slug,
          }
        : null,
      firms: user.firmUsers.map((fu) => ({
        id: fu.firm.id,
        name: fu.firm.name,
        slug: fu.firm.slug,
        role: fu.role,
      })),
      tokens,
    });
  })
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      throw new ValidationError('Refresh token required');
    }

    const storedToken = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: {
        user: {
          include: {
            firmUsers: {
              include: {
                firm: true,
              },
            },
          },
        },
      },
    });

    if (!storedToken) {
      throw new AuthenticationError('Invalid refresh token');
    }

    if (storedToken.revokedAt) {
      throw new AuthenticationError('Token has been revoked');
    }

    if (storedToken.expiresAt < new Date()) {
      throw new AuthenticationError('Token has expired');
    }

    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: new Date() },
    });

    const firmUser = storedToken.user.firmUsers[0];

    const tokens = await createTokens(
      storedToken.user.id,
      firmUser?.firmId,
      firmUser?.role,
      firmUser?.permissions
    );

    res.json({ tokens });
  })
);

authRouter.post(
  '/logout',
  authenticate,
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body;

    if (refreshToken) {
      await prisma.refreshToken.updateMany({
        where: {
          token: refreshToken,
          userId: req.auth!.user.id,
        },
        data: { revokedAt: new Date() },
      });
    }

    res.json({ message: 'Logged out successfully' });
  })
);

authRouter.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.user.id },
      include: {
        firmUsers: {
          include: {
            firm: true,
          },
        },
      },
    });

    if (!user) {
      throw new AuthenticationError('User not found');
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        avatarUrl: user.avatarUrl,
        phone: user.phone,
        emailVerified: user.emailVerified,
      },
      currentFirm: req.auth?.firm,
      currentFirmUser: req.auth?.firmUser,
      firms: user.firmUsers.map((fu) => ({
        id: fu.firm.id,
        name: fu.firm.name,
        slug: fu.firm.slug,
        role: fu.role,
        isOwner: fu.isOwner,
      })),
    });
  })
);

authRouter.post(
  '/switch-firm',
  authenticate,
  asyncHandler(async (req, res) => {
    const { firmId } = req.body;

    const firmUser = await prisma.firmUser.findUnique({
      where: {
        firmId_userId: {
          firmId,
          userId: req.auth!.user.id,
        },
      },
      include: {
        firm: true,
      },
    });

    if (!firmUser) {
      throw new AuthorizationError('You do not have access to this firm');
    }

    const tokens = await createTokens(
      req.auth!.user.id,
      firmUser.firmId,
      firmUser.role,
      firmUser.permissions
    );

    res.json({
      firm: {
        id: firmUser.firm.id,
        name: firmUser.firm.name,
        slug: firmUser.firm.slug,
      },
      tokens,
    });
  })
);
