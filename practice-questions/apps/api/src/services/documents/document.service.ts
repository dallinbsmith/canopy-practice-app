import { PrismaClient } from '@prisma/client';
import { getStorageService } from '../storage';
import { generatePrefixedId, ID_PREFIXES } from '@canopy/utils';

type Document = any;
type Folder = any;
type UploadSession = any;

const prisma = new PrismaClient();
const storage = getStorageService();

const CHUNK_SIZE = 10 * 1024 * 1024; // 10MB chunks

export interface CreateDocumentInput {
  name: string;
  firmId: string;
  clientId?: string;
  folderId?: string;
  uploadedById: string;
  mimeType: string;
  size: number;
  category?: string;
}

export interface InitiateUploadInput {
  firmId: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  clientId?: string;
  folderId?: string;
  uploadedById: string;
}

export interface CompleteUploadInput {
  uploadSessionId: string;
  parts: Array<{ partNumber: number; etag: string }>;
}

const generateStorageKey = (firmId: string, documentId: string, fileName: string): string => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `firms/${firmId}/documents/${year}/${month}/${documentId}/${fileName}`;
};

export const documentService = {
  initiateUpload: async (input: InitiateUploadInput): Promise<{
    uploadSession: UploadSession;
    uploadUrls: string[];
    uploadId?: string;
  }> => {
    const documentId = generatePrefixedId(ID_PREFIXES.document);
    const storageKey = generateStorageKey(input.firmId, documentId, input.fileName);
    const totalParts = Math.ceil(input.fileSize / CHUNK_SIZE);

    let uploadId: string | undefined;
    let uploadUrls: string[] = [];

    if (totalParts > 1) {
      uploadId = await storage.initiateMultipartUpload(storageKey, input.mimeType);

      uploadUrls = await Promise.all(
        Array.from({ length: totalParts }, (_, i) =>
          storage.getPresignedPartUrl(storageKey, uploadId!, i + 1, 3600)
        )
      );
    } else {
      const presignedUrl = await storage.getPresignedUploadUrl(storageKey, {
        contentType: input.mimeType,
        expiresIn: 3600,
      });
      uploadUrls = [presignedUrl];
    }

    const uploadSession = await prisma.uploadSession.create({
      data: {
        id: generatePrefixedId('upl'),
        firmId: input.firmId,
        documentId,
        fileName: input.fileName,
        fileSize: input.fileSize,
        mimeType: input.mimeType,
        storageKey,
        uploadId,
        totalParts,
        uploadedParts: 0,
        status: 'pending',
        clientId: input.clientId,
        folderId: input.folderId,
        uploadedById: input.uploadedById,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    return { uploadSession, uploadUrls, uploadId };
  },

  completeUpload: async (input: CompleteUploadInput): Promise<Document> => {
    const uploadSession = await prisma.uploadSession.findUnique({
      where: { id: input.uploadSessionId },
    });

    if (!uploadSession) {
      throw new Error('Upload session not found');
    }

    if (uploadSession.status !== 'pending' && uploadSession.status !== 'uploading') {
      throw new Error('Upload session is not in a valid state');
    }

    if (uploadSession.uploadId && input.parts.length > 1) {
      await storage.completeMultipartUpload(uploadSession.storageKey, {
        uploadId: uploadSession.uploadId,
        parts: input.parts,
      });
    }

    const document = await prisma.document.create({
      data: {
        id: uploadSession.documentId,
        firmId: uploadSession.firmId,
        name: uploadSession.fileName,
        mimeType: uploadSession.mimeType,
        size: uploadSession.fileSize,
        storageKey: uploadSession.storageKey,
        version: 1,
        status: 'processing',
        clientId: uploadSession.clientId,
        folderId: uploadSession.folderId,
        uploadedById: uploadSession.uploadedById,
      },
    });

    await prisma.uploadSession.update({
      where: { id: input.uploadSessionId },
      data: { status: 'completed' },
    });

    await documentService.queueProcessing(document.id);

    return document;
  },

  abortUpload: async (uploadSessionId: string): Promise<void> => {
    const uploadSession = await prisma.uploadSession.findUnique({
      where: { id: uploadSessionId },
    });

    if (!uploadSession) {
      throw new Error('Upload session not found');
    }

    if (uploadSession.uploadId) {
      await storage.abortMultipartUpload(uploadSession.storageKey, uploadSession.uploadId);
    }

    await prisma.uploadSession.update({
      where: { id: uploadSessionId },
      data: { status: 'aborted' },
    });
  },

  queueProcessing: async (documentId: string): Promise<void> => {
    await prisma.documentProcessingJob.create({
      data: {
        id: generatePrefixedId('job'),
        documentId,
        type: 'full',
        status: 'pending',
        priority: 5,
      },
    });
  },

  getById: async (id: string, firmId: string): Promise<Document | null> => {
    return prisma.document.findFirst({
      where: { id, firmId },
      include: {
        client: true,
        folder: true,
        uploadedBy: true,
        versions: {
          orderBy: { version: 'desc' },
          take: 5,
        },
      },
    });
  },

  list: async (
    firmId: string,
    options: {
      folderId?: string | null;
      clientId?: string;
      category?: string;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) => {
    const { folderId, clientId, category, search, page = 1, limit = 50 } = options;

    const where: any = { firmId };

    if (folderId === null) {
      where.folderId = null;
    } else if (folderId) {
      where.folderId = folderId;
    }

    if (clientId) where.clientId = clientId;
    if (category) where.category = category;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { extractedText: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      prisma.document.findMany({
        where,
        include: {
          client: { select: { id: true, name: true } },
          uploadedBy: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.document.count({ where }),
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  getDownloadUrl: async (id: string, firmId: string): Promise<string> => {
    const document = await prisma.document.findFirst({
      where: { id, firmId },
    });

    if (!document) {
      throw new Error('Document not found');
    }

    return storage.getPresignedDownloadUrl(document.storageKey, { expiresIn: 3600 });
  },

  delete: async (id: string, firmId: string): Promise<void> => {
    const document = await prisma.document.findFirst({
      where: { id, firmId },
    });

    if (!document) {
      throw new Error('Document not found');
    }

    await storage.delete(document.storageKey);

    await prisma.document.delete({ where: { id } });
  },

  move: async (id: string, firmId: string, folderId: string | null): Promise<Document> => {
    const document = await prisma.document.findFirst({
      where: { id, firmId },
    });

    if (!document) {
      throw new Error('Document not found');
    }

    if (folderId) {
      const folder = await prisma.folder.findFirst({
        where: { id: folderId, firmId },
      });
      if (!folder) {
        throw new Error('Folder not found');
      }
    }

    return prisma.document.update({
      where: { id },
      data: { folderId },
    });
  },

  createFolder: async (
    firmId: string,
    name: string,
    parentId?: string,
    clientId?: string
  ): Promise<Folder> => {
    let path = '/';

    if (parentId) {
      const parent = await prisma.folder.findFirst({
        where: { id: parentId, firmId },
      });
      if (!parent) {
        throw new Error('Parent folder not found');
      }
      path = `${parent.path}${parent.name}/`;
    }

    return prisma.folder.create({
      data: {
        id: generatePrefixedId(ID_PREFIXES.folder),
        firmId,
        name,
        path,
        parentId,
        clientId,
      },
    });
  },

  listFolders: async (
    firmId: string,
    parentId?: string | null,
    clientId?: string
  ): Promise<Folder[]> => {
    const where: any = { firmId };

    if (parentId === null) {
      where.parentId = null;
    } else if (parentId) {
      where.parentId = parentId;
    }

    if (clientId) where.clientId = clientId;

    return prisma.folder.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            children: true,
            documents: true,
          },
        },
      },
    });
  },

  updateExtractedData: async (
    documentId: string,
    data: {
      extractedText?: string;
      category?: string;
      extractedFields?: Record<string, any>;
      thumbnailUrl?: string;
    }
  ): Promise<Document> => {
    return prisma.document.update({
      where: { id: documentId },
      data: {
        ...data,
        status: 'ready',
      },
    });
  },
};
