import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../middleware/error.js';
import { portalAuthService, secureLinkService } from '../../services/portal/index.js';
import { prisma } from '../../lib/prisma.js';
import { getStorageService } from '../../services/storage/index.js';

export const portalRouter: Router = Router();

const portalAuth = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const token = authHeader.split(' ')[1];
    const user = await portalAuthService.verifyToken(token);
    (req as any).portalUser = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const acceptInviteSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8),
});

portalRouter.post(
  '/auth/login',
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const result = await portalAuthService.login(email, password);
    res.json(result);
  })
);

portalRouter.post(
  '/auth/accept-invite',
  asyncHandler(async (req, res) => {
    const { token, password } = acceptInviteSchema.parse(req.body);
    const result = await portalAuthService.acceptInvite(token, password);
    res.json(result);
  })
);

portalRouter.post(
  '/auth/refresh',
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body;
    const tokens = await portalAuthService.refreshTokens(refreshToken);
    res.json(tokens);
  })
);

portalRouter.post(
  '/auth/logout',
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body;
    await portalAuthService.logout(refreshToken);
    res.status(204).send();
  })
);

portalRouter.post(
  '/auth/forgot-password',
  asyncHandler(async (req, res) => {
    const { email } = req.body;
    await portalAuthService.requestPasswordReset(email);
    res.json({ message: 'If an account exists, a reset email has been sent' });
  })
);

portalRouter.post(
  '/auth/reset-password',
  asyncHandler(async (req, res) => {
    const { token, password } = resetPasswordSchema.parse(req.body);
    await portalAuthService.resetPassword(token, password);
    res.json({ message: 'Password reset successfully' });
  })
);

portalRouter.get(
  '/auth/me',
  portalAuth,
  asyncHandler(async (req, res) => {
    const user = (req as any).portalUser;

    const portalUser = await prisma.clientPortalUser.findUnique({
      where: { id: user.id },
      include: {
        client: { select: { id: true, name: true } },
        firm: { select: { id: true, name: true } },
      },
    });

    res.json(portalUser);
  })
);

portalRouter.get(
  '/secure/:token',
  asyncHandler(async (req, res) => {
    const result = await secureLinkService.validate(req.params.token);

    if (!result.valid) {
      return res.status(400).json({ error: result.error });
    }

    await secureLinkService.recordAccess(
      req.params.token,
      req.ip,
      req.headers['user-agent']
    );

    res.json({
      type: result.link.type,
      firm: result.link.firm,
      client: result.link.client,
      metadata: result.link.metadata,
    });
  })
);

portalRouter.get(
  '/documents',
  portalAuth,
  asyncHandler(async (req, res) => {
    const user = (req as any).portalUser;

    const documents = await prisma.document.findMany({
      where: {
        firmId: user.firmId,
        clientId: user.clientId,
        status: 'active',
        clientVisible: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json(documents);
  })
);

portalRouter.get(
  '/documents/:id/download',
  portalAuth,
  asyncHandler(async (req, res) => {
    const user = (req as any).portalUser;

    const document = await prisma.document.findFirst({
      where: {
        id: req.params.id,
        firmId: user.firmId,
        clientId: user.clientId,
        clientVisible: true,
      },
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const storage = getStorageService();
    const downloadUrl = await storage.getPresignedDownloadUrl(document.storageKey, {
      expiresIn: 3600,
    });

    res.json({ downloadUrl });
  })
);

portalRouter.get(
  '/invoices',
  portalAuth,
  asyncHandler(async (req, res) => {
    const user = (req as any).portalUser;

    const invoices = await prisma.invoice.findMany({
      where: {
        firmId: user.firmId,
        clientId: user.clientId,
        status: { notIn: ['draft', 'void'] },
      },
      orderBy: { issueDate: 'desc' },
    });

    res.json(invoices);
  })
);

portalRouter.get(
  '/invoices/:id',
  portalAuth,
  asyncHandler(async (req, res) => {
    const user = (req as any).portalUser;

    const invoice = await prisma.invoice.findFirst({
      where: {
        id: req.params.id,
        firmId: user.firmId,
        clientId: user.clientId,
        status: { notIn: ['draft', 'void'] },
      },
      include: {
        lineItems: { orderBy: { order: 'asc' } },
        payments: { orderBy: { paidAt: 'desc' } },
        firm: { select: { name: true, email: true, phone: true, address: true } },
      },
    });

    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    if (invoice.status === 'sent') {
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { status: 'viewed', viewedAt: new Date() },
      });
    }

    res.json(invoice);
  })
);

portalRouter.get(
  '/tasks',
  portalAuth,
  asyncHandler(async (req, res) => {
    const user = (req as any).portalUser;

    const tasks = await prisma.task.findMany({
      where: {
        firmId: user.firmId,
        clientId: user.clientId,
        clientVisible: true,
        status: { notIn: ['cancelled'] },
      },
      orderBy: [{ dueDate: 'asc' }, { priority: 'desc' }],
    });

    res.json(tasks);
  })
);

portalRouter.get(
  '/document-requests',
  portalAuth,
  asyncHandler(async (req, res) => {
    const user = (req as any).portalUser;

    const requests = await prisma.documentRequest.findMany({
      where: {
        firmId: user.firmId,
        clientId: user.clientId,
        status: { in: ['pending', 'partial'] },
      },
      include: {
        requestedDocuments: true,
      },
      orderBy: { dueDate: 'asc' },
    });

    res.json(requests);
  })
);

const uploadDocumentSchema = z.object({
  requestId: z.string().optional(),
  documentType: z.string().optional(),
  notes: z.string().optional(),
});

portalRouter.post(
  '/documents/upload/initiate',
  portalAuth,
  asyncHandler(async (req, res) => {
    const user = (req as any).portalUser;
    const { fileName, fileSize, mimeType, requestId } = req.body;

    const MAX_FILE_SIZE = 50 * 1024 * 1024;
    if (fileSize > MAX_FILE_SIZE) {
      return res.status(400).json({ error: 'File too large' });
    }

    const storageKey = `portal/${user.firmId}/${user.clientId}/${Date.now()}/${fileName}`;

    const uploadSession = await prisma.uploadSession.create({
      data: {
        firmId: user.firmId,
        fileName,
        fileSize: BigInt(fileSize),
        mimeType,
        storageKey,
        chunkSize: 5 * 1024 * 1024,
        totalChunks: Math.ceil(fileSize / (5 * 1024 * 1024)),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        clientId: user.clientId,
        portalUpload: true,
        documentRequestId: requestId,
      },
    });

    const storage = getStorageService();
    const uploadUrl = await storage.getPresignedUploadUrl(storageKey, {
      contentType: mimeType,
      expiresIn: 3600,
    });

    res.json({
      uploadId: uploadSession.id,
      uploadUrl,
    });
  })
);

portalRouter.post(
  '/messages',
  portalAuth,
  asyncHandler(async (req, res) => {
    const user = (req as any).portalUser;
    const { subject, message } = req.body;

    const thread = await prisma.clientMessage.create({
      data: {
        id: `msg_${Date.now()}`,
        firmId: user.firmId,
        clientId: user.clientId,
        portalUserId: user.id,
        subject,
        message,
        direction: 'inbound',
        status: 'unread',
      },
    });

    res.status(201).json(thread);
  })
);

portalRouter.get(
  '/messages',
  portalAuth,
  asyncHandler(async (req, res) => {
    const user = (req as any).portalUser;

    const messages = await prisma.clientMessage.findMany({
      where: {
        firmId: user.firmId,
        clientId: user.clientId,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(messages);
  })
);
