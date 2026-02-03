import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';
import { generatePrefixedId } from '@canopy/utils';

const prisma = new PrismaClient();

type SecureLinkType = 'view' | 'sign' | 'upload' | 'pay' | 'document' | 'invoice' | 'document_request' | 'signature';

export interface CreateSecureLinkInput {
  firmId: string;
  type: SecureLinkType;
  resourceId: string;
  clientId?: string;
  email?: string;
  expiresIn?: number;
  maxUses?: number;
  requiresAuth?: boolean;
  metadata?: Record<string, unknown>;
}

export interface ValidateLinkResult {
  valid: boolean;
  link?: any;
  error?: string;
}

export const secureLinkService = {
  create: async (input: CreateSecureLinkInput): Promise<any> => {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(
      Date.now() + (input.expiresIn || 7 * 24 * 60 * 60) * 1000
    );

    const link = await prisma.secureLink.create({
      data: {
        id: generatePrefixedId('slk'),
        firmId: input.firmId,
        token,
        type: input.type,
        resourceId: input.resourceId,
        clientId: input.clientId,
        email: input.email,
        expiresAt,
        maxUses: input.maxUses,
        usedCount: 0,
        requiresAuth: input.requiresAuth ?? false,
        metadata: input.metadata || {},
        isActive: true,
      },
    });

    return {
      ...link,
      url: secureLinkService.generateUrl(token, input.type),
    };
  },

  generateUrl: (token: string, type: SecureLinkType): string => {
    const baseUrl = process.env.PORTAL_URL || 'http://localhost:5174';
    return `${baseUrl}/secure/${type}/${token}`;
  },

  validate: async (token: string): Promise<ValidateLinkResult> => {
    const link = await prisma.secureLink.findUnique({
      where: { token },
      include: {
        firm: { select: { id: true, name: true } },
        client: { select: { id: true, name: true, email: true } },
      },
    });

    if (!link) {
      return { valid: false, error: 'Link not found' };
    }

    if (!link.isActive) {
      return { valid: false, error: 'Link has been deactivated' };
    }

    if (link.expiresAt < new Date()) {
      return { valid: false, error: 'Link has expired' };
    }

    if (link.maxUses && link.usedCount >= link.maxUses) {
      return { valid: false, error: 'Link has reached maximum uses' };
    }

    return { valid: true, link };
  },

  recordAccess: async (token: string, ipAddress?: string, userAgent?: string): Promise<void> => {
    const link = await prisma.secureLink.findUnique({ where: { token } });
    if (!link) return;

    await prisma.$transaction([
      prisma.secureLink.update({
        where: { token },
        data: {
          usedCount: { increment: 1 },
          lastAccessedAt: new Date(),
        },
      }),
      prisma.secureLinkAccess.create({
        data: {
          id: generatePrefixedId('sla'),
          secureLinkId: link.id,
          accessedAt: new Date(),
          ipAddress,
          userAgent,
        },
      }),
    ]);
  },

  revoke: async (id: string, firmId: string): Promise<void> => {
    await prisma.secureLink.updateMany({
      where: { id, firmId },
      data: { isActive: false },
    });
  },

  revokeAllForResource: async (resourceId: string, firmId: string): Promise<number> => {
    const result = await prisma.secureLink.updateMany({
      where: { resourceId, firmId, isActive: true },
      data: { isActive: false },
    });
    return result.count;
  },

  list: async (
    firmId: string,
    options: {
      type?: SecureLinkType;
      clientId?: string;
      resourceId?: string;
      activeOnly?: boolean;
      page?: number;
      limit?: number;
    }
  ) => {
    const { type, clientId, resourceId, activeOnly, page = 1, limit = 50 } = options;

    const where: any = { firmId };
    if (type) where.type = type;
    if (clientId) where.clientId = clientId;
    if (resourceId) where.resourceId = resourceId;
    if (activeOnly) {
      where.isActive = true;
      where.expiresAt = { gt: new Date() };
    }

    const [data, total] = await Promise.all([
      prisma.secureLink.findMany({
        where,
        include: {
          client: { select: { id: true, name: true } },
          _count: { select: { accessLogs: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.secureLink.count({ where }),
    ]);

    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  },

  createDocumentShareLink: async (
    firmId: string,
    documentId: string,
    options?: { clientId?: string; email?: string; expiresIn?: number }
  ) => {
    return secureLinkService.create({
      firmId,
      type: 'document',
      resourceId: documentId,
      clientId: options?.clientId,
      email: options?.email,
      expiresIn: options?.expiresIn || 7 * 24 * 60 * 60,
    });
  },

  createInvoicePaymentLink: async (
    firmId: string,
    invoiceId: string,
    clientId: string
  ) => {
    return secureLinkService.create({
      firmId,
      type: 'invoice',
      resourceId: invoiceId,
      clientId,
      expiresIn: 30 * 24 * 60 * 60,
    });
  },

  createDocumentRequestLink: async (
    firmId: string,
    requestId: string,
    clientId: string,
    email: string
  ) => {
    return secureLinkService.create({
      firmId,
      type: 'document_request',
      resourceId: requestId,
      clientId,
      email,
      expiresIn: 14 * 24 * 60 * 60,
    });
  },

  createSignatureLink: async (
    firmId: string,
    documentId: string,
    clientId: string,
    email: string
  ) => {
    return secureLinkService.create({
      firmId,
      type: 'signature',
      resourceId: documentId,
      clientId,
      email,
      expiresIn: 7 * 24 * 60 * 60,
      maxUses: 1,
    });
  },
};
