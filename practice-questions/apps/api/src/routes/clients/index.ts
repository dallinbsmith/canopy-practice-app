import { Router } from 'express';
import { z } from 'zod';
import { NotFoundError } from '@canopy/utils';
import { asyncHandler } from '../../middleware/error.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { getFirmId, getUserId } from '../../middleware/tenant.js';
import { prisma } from '../../lib/prisma.js';
import { normalizePaginationParams, createPaginatedResult } from '@canopy/utils';

export const clientsRouter: Router = Router();

clientsRouter.use(authenticate);

const createClientSchema = z.object({
  type: z.enum(['individual', 'business', 'trust', 'estate', 'nonprofit']).default('individual'),
  name: z.string().min(1),
  displayName: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  website: z.string().url().optional(),
  address: z
    .object({
      street1: z.string(),
      street2: z.string().optional(),
      city: z.string(),
      state: z.string(),
      postalCode: z.string(),
      country: z.string().default('US'),
    })
    .optional(),
  taxId: z.string().optional(),
  assignedUserId: z.string().optional(),
  tags: z.array(z.string()).default([]),
  customFields: z.record(z.unknown()).default({}),
  notes: z.string().optional(),
});

const updateClientSchema = createClientSchema.partial().extend({
  status: z.enum(['prospect', 'active', 'inactive', 'archived']).optional(),
  portalEnabled: z.boolean().optional(),
});

const listClientsSchema = z.object({
  page: z.coerce.number().optional(),
  pageSize: z.coerce.number().optional(),
  search: z.string().optional(),
  type: z.string().optional(),
  status: z.string().optional(),
  assignedUserId: z.string().optional(),
  tags: z.string().optional(),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt', 'status']).default('name'),
  sortDirection: z.enum(['asc', 'desc']).default('asc'),
});

clientsRouter.get(
  '/',
  requirePermission('clients:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const params = listClientsSchema.parse(req.query);
    const pagination = normalizePaginationParams(params);

    const where: Record<string, unknown> = { firmId };

    if (params.search) {
      where.OR = [
        { name: { contains: params.search, mode: 'insensitive' } },
        { email: { contains: params.search, mode: 'insensitive' } },
        { displayName: { contains: params.search, mode: 'insensitive' } },
      ];
    }

    if (params.type) {
      where.type = { in: params.type.split(',') };
    }

    if (params.status) {
      where.status = { in: params.status.split(',') };
    } else {
      where.status = { not: 'archived' };
    }

    if (params.assignedUserId) {
      where.assignedUserId = params.assignedUserId;
    }

    if (params.tags) {
      where.tags = { hasSome: params.tags.split(',') };
    }

    const [clients, total] = await Promise.all([
      prisma.client.findMany({
        where,
        orderBy: { [params.sortBy]: params.sortDirection },
        skip: (pagination.page - 1) * pagination.pageSize,
        take: pagination.pageSize,
        include: {
          assignedUser: {
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  avatarUrl: true,
                },
              },
            },
          },
          _count: {
            select: {
              tasks: { where: { status: { not: 'completed' } } },
              documents: true,
              invoices: { where: { status: { in: ['sent', 'viewed', 'partial', 'overdue'] } } },
            },
          },
        },
      }),
      prisma.client.count({ where }),
    ]);

    res.json(createPaginatedResult(clients, total, pagination));
  })
);

clientsRouter.get(
  '/:id',
  requirePermission('clients:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const client = await prisma.client.findFirst({
      where: { id: req.params.id, firmId },
      include: {
        contacts: true,
        assignedUser: {
          include: {
            user: {
              select: {
                firstName: true,
                lastName: true,
                avatarUrl: true,
                email: true,
              },
            },
          },
        },
        _count: {
          select: {
            tasks: true,
            documents: true,
            invoices: true,
            timeEntries: true,
            projects: true,
            engagements: true,
          },
        },
      },
    });

    if (!client) {
      throw new NotFoundError('Client', req.params.id);
    }

    res.json(client);
  })
);

clientsRouter.post(
  '/',
  requirePermission('clients:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);
    const data = createClientSchema.parse(req.body);

    const client = await prisma.client.create({
      data: {
        firmId,
        createdById: userId,
        type: data.type,
        name: data.name,
        displayName: data.displayName,
        email: data.email,
        phone: data.phone,
        website: data.website,
        addressStreet1: data.address?.street1,
        addressStreet2: data.address?.street2,
        addressCity: data.address?.city,
        addressState: data.address?.state,
        addressPostalCode: data.address?.postalCode,
        addressCountry: data.address?.country,
        taxId: data.taxId,
        assignedUserId: data.assignedUserId,
        tags: data.tags,
        customFields: data.customFields,
        notes: data.notes,
      },
      include: {
        assignedUser: {
          include: {
            user: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });

    res.status(201).json(client);
  })
);

clientsRouter.patch(
  '/:id',
  requirePermission('clients:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const data = updateClientSchema.parse(req.body);

    const existing = await prisma.client.findFirst({
      where: { id: req.params.id, firmId },
    });

    if (!existing) {
      throw new NotFoundError('Client', req.params.id);
    }

    const client = await prisma.client.update({
      where: { id: req.params.id },
      data: {
        type: data.type,
        status: data.status,
        name: data.name,
        displayName: data.displayName,
        email: data.email,
        phone: data.phone,
        website: data.website,
        addressStreet1: data.address?.street1,
        addressStreet2: data.address?.street2,
        addressCity: data.address?.city,
        addressState: data.address?.state,
        addressPostalCode: data.address?.postalCode,
        addressCountry: data.address?.country,
        taxId: data.taxId,
        assignedUserId: data.assignedUserId,
        tags: data.tags,
        customFields: data.customFields,
        notes: data.notes,
        portalEnabled: data.portalEnabled,
        archivedAt: data.status === 'archived' ? new Date() : null,
      },
      include: {
        assignedUser: {
          include: {
            user: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    });

    res.json(client);
  })
);

clientsRouter.delete(
  '/:id',
  requirePermission('clients:delete'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const existing = await prisma.client.findFirst({
      where: { id: req.params.id, firmId },
    });

    if (!existing) {
      throw new NotFoundError('Client', req.params.id);
    }

    await prisma.client.update({
      where: { id: req.params.id },
      data: {
        status: 'archived',
        archivedAt: new Date(),
      },
    });

    res.status(204).send();
  })
);

clientsRouter.get(
  '/:id/summary',
  requirePermission('clients:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const client = await prisma.client.findFirst({
      where: { id: req.params.id, firmId },
    });

    if (!client) {
      throw new NotFoundError('Client', req.params.id);
    }

    const [taskStats, timeStats, billingStats] = await Promise.all([
      prisma.task.groupBy({
        by: ['status'],
        where: { clientId: client.id, firmId },
        _count: true,
      }),
      prisma.timeEntry.aggregate({
        where: { clientId: client.id, firmId, deletedAt: null },
        _sum: { durationMinutes: true, amount: true },
      }),
      prisma.invoice.aggregate({
        where: { clientId: client.id, firmId, deletedAt: null },
        _sum: { total: true, amountPaid: true, amountDue: true },
        _count: true,
      }),
    ]);

    res.json({
      tasks: taskStats.reduce(
        (acc, s) => ({ ...acc, [s.status]: s._count }),
        {}
      ),
      time: {
        totalMinutes: timeStats._sum.durationMinutes || 0,
        totalAmount: Number(timeStats._sum.amount) || 0,
      },
      billing: {
        totalInvoiced: Number(billingStats._sum.total) || 0,
        totalPaid: Number(billingStats._sum.amountPaid) || 0,
        totalOutstanding: Number(billingStats._sum.amountDue) || 0,
        invoiceCount: billingStats._count || 0,
      },
    });
  })
);
