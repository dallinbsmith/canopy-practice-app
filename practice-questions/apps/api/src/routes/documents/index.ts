import { Router } from 'express';
import { z } from 'zod';
import { NotFoundError, ValidationError } from '@canopy/utils';
import { asyncHandler } from '../../middleware/error.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { getFirmId, getUserId } from '../../middleware/tenant.js';
import { prisma } from '../../lib/prisma.js';
import { normalizePaginationParams, createPaginatedResult, generateUploadKey } from '@canopy/utils';

export const documentsRouter: Router = Router();

documentsRouter.use(authenticate);

const listDocumentsSchema = z.object({
  page: z.coerce.number().optional(),
  pageSize: z.coerce.number().optional(),
  search: z.string().optional(),
  folderId: z.string().optional(),
  clientId: z.string().optional(),
  category: z.string().optional(),
  status: z.string().optional(),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt', 'size']).default('createdAt'),
  sortDirection: z.enum(['asc', 'desc']).default('desc'),
});

const createFolderSchema = z.object({
  name: z.string().min(1),
  parentId: z.string().optional(),
  clientId: z.string().optional(),
  color: z.string().optional(),
  icon: z.string().optional(),
  retentionPolicyId: z.string().optional(),
});

const initiateUploadSchema = z.object({
  fileName: z.string().min(1),
  fileSize: z.number().positive(),
  mimeType: z.string(),
  folderId: z.string().optional(),
  clientId: z.string().optional(),
  taskId: z.string().optional(),
});

const updateDocumentSchema = z.object({
  name: z.string().optional(),
  folderId: z.string().nullable().optional(),
  clientId: z.string().nullable().optional(),
  tags: z.array(z.string()).optional(),
  category: z.string().optional(),
});

documentsRouter.get(
  '/',
  requirePermission('documents:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const params = listDocumentsSchema.parse(req.query);
    const pagination = normalizePaginationParams(params);

    const where: Record<string, unknown> = {
      firmId,
      deletedAt: null,
    };

    if (params.search) {
      where.OR = [
        { name: { contains: params.search, mode: 'insensitive' } },
        { ocrText: { contains: params.search, mode: 'insensitive' } },
      ];
    }

    if (params.folderId) {
      where.folderId = params.folderId === 'root' ? null : params.folderId;
    }

    if (params.clientId) {
      where.clientId = params.clientId;
    }

    if (params.category) {
      where.category = { in: params.category.split(',') };
    }

    if (params.status) {
      where.status = { in: params.status.split(',') };
    } else {
      where.status = 'active';
    }

    const [documents, total] = await Promise.all([
      prisma.document.findMany({
        where,
        orderBy: { [params.sortBy]: params.sortDirection },
        skip: (pagination.page - 1) * pagination.pageSize,
        take: pagination.pageSize,
        include: {
          folder: {
            select: { id: true, name: true, path: true },
          },
          client: {
            select: { id: true, name: true },
          },
          uploadedBy: {
            include: {
              user: {
                select: { firstName: true, lastName: true, avatarUrl: true },
              },
            },
          },
        },
      }),
      prisma.document.count({ where }),
    ]);

    res.json(createPaginatedResult(documents, total, pagination));
  })
);

documentsRouter.get(
  '/folders',
  requirePermission('documents:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { parentId, clientId } = req.query;

    const where: Record<string, unknown> = { firmId };

    if (parentId) {
      where.parentId = parentId === 'root' ? null : parentId;
    } else {
      where.parentId = null;
    }

    if (clientId) {
      where.clientId = clientId;
    }

    const folders = await prisma.folder.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            children: true,
            documents: { where: { deletedAt: null } },
          },
        },
        retentionPolicy: {
          select: { id: true, name: true, retentionDays: true },
        },
      },
    });

    res.json(folders);
  })
);

documentsRouter.post(
  '/folders',
  requirePermission('documents:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);
    const data = createFolderSchema.parse(req.body);

    let parentPath = '';
    if (data.parentId) {
      const parent = await prisma.folder.findFirst({
        where: { id: data.parentId, firmId },
      });
      if (!parent) {
        throw new NotFoundError('Parent folder', data.parentId);
      }
      parentPath = parent.path;
    }

    const path = parentPath ? `${parentPath}/${data.name}` : `/${data.name}`;

    const existing = await prisma.folder.findFirst({
      where: { firmId, path },
    });

    if (existing) {
      throw new ValidationError('A folder with this name already exists at this location');
    }

    const folder = await prisma.folder.create({
      data: {
        firmId,
        name: data.name,
        parentId: data.parentId,
        path,
        clientId: data.clientId,
        color: data.color,
        icon: data.icon,
        retentionPolicyId: data.retentionPolicyId,
        createdById: userId,
      },
      include: {
        _count: {
          select: { children: true, documents: true },
        },
      },
    });

    res.status(201).json(folder);
  })
);

documentsRouter.get(
  '/:id',
  requirePermission('documents:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const document = await prisma.document.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
      include: {
        folder: true,
        client: {
          select: { id: true, name: true },
        },
        task: {
          select: { id: true, title: true },
        },
        uploadedBy: {
          include: {
            user: {
              select: { firstName: true, lastName: true, avatarUrl: true },
            },
          },
        },
        comments: {
          orderBy: { createdAt: 'asc' },
        },
        annotations: true,
        childVersions: {
          orderBy: { version: 'desc' },
          take: 10,
        },
      },
    });

    if (!document) {
      throw new NotFoundError('Document', req.params.id);
    }

    res.json(document);
  })
);

documentsRouter.post(
  '/upload/initiate',
  requirePermission('documents:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const data = initiateUploadSchema.parse(req.body);

    const MAX_FILE_SIZE = 100 * 1024 * 1024;
    if (data.fileSize > MAX_FILE_SIZE) {
      throw new ValidationError(`File size exceeds maximum allowed size of ${MAX_FILE_SIZE / 1024 / 1024}MB`);
    }

    const storageKey = generateUploadKey(firmId, data.fileName);
    const CHUNK_SIZE = 5 * 1024 * 1024;
    const totalChunks = Math.ceil(data.fileSize / CHUNK_SIZE);

    const uploadSession = await prisma.uploadSession.create({
      data: {
        firmId,
        fileName: data.fileName,
        fileSize: BigInt(data.fileSize),
        mimeType: data.mimeType,
        chunkSize: CHUNK_SIZE,
        totalChunks,
        storageKey,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    res.status(201).json({
      uploadId: uploadSession.id,
      storageKey,
      chunkSize: CHUNK_SIZE,
      totalChunks,
      expiresAt: uploadSession.expiresAt,
    });
  })
);

documentsRouter.patch(
  '/:id',
  requirePermission('documents:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const data = updateDocumentSchema.parse(req.body);

    const existing = await prisma.document.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundError('Document', req.params.id);
    }

    const document = await prisma.document.update({
      where: { id: req.params.id },
      data: {
        name: data.name,
        folderId: data.folderId,
        clientId: data.clientId,
        tags: data.tags,
        category: data.category,
      },
      include: {
        folder: true,
        client: {
          select: { id: true, name: true },
        },
      },
    });

    res.json(document);
  })
);

documentsRouter.delete(
  '/:id',
  requirePermission('documents:delete'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const existing = await prisma.document.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundError('Document', req.params.id);
    }

    await prisma.document.update({
      where: { id: req.params.id },
      data: {
        status: 'deleted',
        deletedAt: new Date(),
      },
    });

    res.status(204).send();
  })
);

documentsRouter.post(
  '/bulk',
  requirePermission('documents:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { action, documentIds, targetFolderId, targetClientId, tags } = req.body;

    const documents = await prisma.document.findMany({
      where: {
        id: { in: documentIds },
        firmId,
        deletedAt: null,
      },
    });

    if (documents.length !== documentIds.length) {
      throw new ValidationError('Some documents were not found');
    }

    switch (action) {
      case 'move':
        await prisma.document.updateMany({
          where: { id: { in: documentIds } },
          data: { folderId: targetFolderId },
        });
        break;

      case 'assign_client':
        await prisma.document.updateMany({
          where: { id: { in: documentIds } },
          data: { clientId: targetClientId },
        });
        break;

      case 'tag':
        for (const doc of documents) {
          await prisma.document.update({
            where: { id: doc.id },
            data: {
              tags: [...new Set([...doc.tags, ...tags])],
            },
          });
        }
        break;

      case 'archive':
        await prisma.document.updateMany({
          where: { id: { in: documentIds } },
          data: { status: 'archived' },
        });
        break;

      case 'delete':
        await prisma.document.updateMany({
          where: { id: { in: documentIds } },
          data: { status: 'deleted', deletedAt: new Date() },
        });
        break;

      default:
        throw new ValidationError(`Unknown action: ${action}`);
    }

    res.json({ success: true, affected: documents.length });
  })
);

documentsRouter.get(
  '/:id/download',
  requirePermission('documents:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const document = await prisma.document.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
    });

    if (!document) {
      throw new NotFoundError('Document', req.params.id);
    }

    const { getStorageService } = await import('../../services/storage/index.js');
    const storage = getStorageService();
    const downloadUrl = await storage.getPresignedDownloadUrl(document.storageKey, {
      expiresIn: 3600,
    });

    res.json({ downloadUrl, expiresIn: 3600 });
  })
);

const completeUploadSchema = z.object({
  parts: z.array(
    z.object({
      partNumber: z.number(),
      etag: z.string(),
    })
  ).optional(),
});

documentsRouter.post(
  '/upload/:uploadId/complete',
  requirePermission('documents:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);
    const { parts } = completeUploadSchema.parse(req.body);

    const uploadSession = await prisma.uploadSession.findFirst({
      where: { id: req.params.uploadId, firmId },
    });

    if (!uploadSession) {
      throw new NotFoundError('Upload session', req.params.uploadId);
    }

    if (uploadSession.status === 'completed') {
      throw new ValidationError('Upload already completed');
    }

    const { getStorageService } = await import('../../services/storage/index.js');
    const storage = getStorageService();

    if (uploadSession.s3UploadId && parts && parts.length > 1) {
      await storage.completeMultipartUpload(uploadSession.storageKey, {
        uploadId: uploadSession.s3UploadId,
        parts,
      });
    }

    const document = await prisma.document.create({
      data: {
        firmId,
        name: uploadSession.fileName,
        mimeType: uploadSession.mimeType,
        size: uploadSession.fileSize,
        storageKey: uploadSession.storageKey,
        status: 'processing',
        version: 1,
        uploadedById: userId,
        folderId: uploadSession.folderId,
        clientId: uploadSession.clientId,
      },
    });

    await prisma.uploadSession.update({
      where: { id: req.params.uploadId },
      data: { status: 'completed', documentId: document.id },
    });

    await prisma.documentProcessingJob.create({
      data: {
        documentId: document.id,
        type: 'full',
        status: 'pending',
        priority: 5,
      },
    });

    res.status(201).json(document);
  })
);

documentsRouter.post(
  '/upload/:uploadId/abort',
  requirePermission('documents:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const uploadSession = await prisma.uploadSession.findFirst({
      where: { id: req.params.uploadId, firmId },
    });

    if (!uploadSession) {
      throw new NotFoundError('Upload session', req.params.uploadId);
    }

    if (uploadSession.s3UploadId) {
      const { getStorageService } = await import('../../services/storage/index.js');
      const storage = getStorageService();
      await storage.abortMultipartUpload(uploadSession.storageKey, uploadSession.s3UploadId);
    }

    await prisma.uploadSession.update({
      where: { id: req.params.uploadId },
      data: { status: 'aborted' },
    });

    res.status(204).send();
  })
);

documentsRouter.get(
  '/:id/versions',
  requirePermission('documents:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const document = await prisma.document.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
    });

    if (!document) {
      throw new NotFoundError('Document', req.params.id);
    }

    const versions = await prisma.document.findMany({
      where: {
        OR: [
          { id: document.id },
          { parentVersionId: document.id },
        ],
      },
      orderBy: { version: 'desc' },
      include: {
        uploadedBy: {
          include: {
            user: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });

    res.json(versions);
  })
);

documentsRouter.post(
  '/:id/process',
  requirePermission('documents:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const document = await prisma.document.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
    });

    if (!document) {
      throw new NotFoundError('Document', req.params.id);
    }

    const existingJob = await prisma.documentProcessingJob.findFirst({
      where: {
        documentId: document.id,
        status: { in: ['pending', 'processing'] },
      },
    });

    if (existingJob) {
      return res.json({ message: 'Processing already in progress', jobId: existingJob.id });
    }

    const job = await prisma.documentProcessingJob.create({
      data: {
        documentId: document.id,
        type: 'full',
        status: 'pending',
        priority: 10,
      },
    });

    res.status(201).json({ message: 'Processing queued', jobId: job.id });
  })
);
