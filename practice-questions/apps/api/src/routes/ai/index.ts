import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../middleware/error.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { getFirmId } from '../../middleware/tenant.js';
import { nlqService, embeddingService, matchingService } from '../../services/ai/index.js';

export const aiRouter: Router = Router();

aiRouter.use(authenticate);

const querySchema = z.object({
  query: z.string().min(1).max(500),
});

const searchSchema = z.object({
  query: z.string().min(1).max(500),
  limit: z.number().optional(),
  clientId: z.string().optional(),
});

const matchDocumentSchema = z.object({
  name: z.string(),
  extractedText: z.string().optional(),
  extractedFields: z.record(z.any()).optional(),
});

aiRouter.post(
  '/query',
  requirePermission('analytics:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { query } = querySchema.parse(req.body);

    const result = await nlqService.processQuery(firmId, query);

    res.json(result);
  })
);

aiRouter.post(
  '/search/documents',
  requirePermission('documents:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { query, limit, clientId } = searchSchema.parse(req.body);

    const results = await embeddingService.searchSimilarDocuments(firmId, query, {
      limit,
      clientId,
    });

    res.json(results);
  })
);

aiRouter.post(
  '/match/document-client',
  requirePermission('documents:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const document = matchDocumentSchema.parse(req.body);

    const matches = await matchingService.matchDocumentToClient(firmId, document);

    res.json(matches);
  })
);

aiRouter.post(
  '/match/time-task',
  requirePermission('time:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { description, clientId } = req.body;

    const matches = await matchingService.matchTimeEntryToTask(firmId, {
      description,
      clientId,
    });

    res.json(matches);
  })
);

aiRouter.post(
  '/suggest/category',
  requirePermission('documents:read'),
  asyncHandler(async (req, res) => {
    const { name, extractedText, mimeType } = req.body;

    const suggestions = await matchingService.suggestDocumentCategory({
      name,
      extractedText,
      mimeType,
    });

    res.json(suggestions);
  })
);

aiRouter.post(
  '/check/duplicates',
  requirePermission('documents:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { name, size, checksum } = req.body;

    const duplicates = await matchingService.findDuplicateDocuments(firmId, {
      name,
      size,
      checksum,
    });

    res.json(duplicates);
  })
);

aiRouter.get(
  '/documents/:id/related',
  requirePermission('documents:read'),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const limit = parseInt(req.query.limit as string) || 5;

    const relatedIds = await embeddingService.findRelatedDocuments(id, limit);

    res.json(relatedIds);
  })
);
