import { Router } from 'express';
import { z } from 'zod';
import { NotFoundError, ValidationError } from '@canopy/utils';
import { asyncHandler } from '../../middleware/error.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { getFirmId, getUserId } from '../../middleware/tenant.js';
import { prisma } from '../../lib/prisma.js';
import { normalizePaginationParams, createPaginatedResult } from '@canopy/utils';

export const timeRouter: Router = Router();

timeRouter.use(authenticate);

const createTimeEntrySchema = z.object({
  clientId: z.string().optional(),
  taskId: z.string().optional(),
  projectId: z.string().optional(),
  description: z.string().optional(),
  date: z.string().datetime(),
  startTime: z.string().datetime().optional(),
  endTime: z.string().datetime().optional(),
  durationMinutes: z.number().min(1),
  billable: z.boolean().default(true),
  hourlyRate: z.number().optional(),
  tags: z.array(z.string()).default([]),
});

const updateTimeEntrySchema = createTimeEntrySchema.partial().extend({
  status: z.enum(['draft', 'submitted', 'approved', 'rejected', 'billed']).optional(),
});

const listTimeEntriesSchema = z.object({
  page: z.coerce.number().optional(),
  pageSize: z.coerce.number().optional(),
  userId: z.string().optional(),
  clientId: z.string().optional(),
  taskId: z.string().optional(),
  projectId: z.string().optional(),
  status: z.string().optional(),
  billable: z.coerce.boolean().optional(),
  billed: z.coerce.boolean().optional(),
  dateStart: z.string().optional(),
  dateEnd: z.string().optional(),
  sortBy: z.enum(['date', 'createdAt', 'durationMinutes']).default('date'),
  sortDirection: z.enum(['asc', 'desc']).default('desc'),
});

timeRouter.get(
  '/',
  requirePermission('time:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const params = listTimeEntriesSchema.parse(req.query);
    const pagination = normalizePaginationParams(params);

    const where: Record<string, unknown> = {
      firmId,
      deletedAt: null,
    };

    if (params.userId) {
      where.userId = params.userId;
    }

    if (params.clientId) {
      where.clientId = params.clientId;
    }

    if (params.taskId) {
      where.taskId = params.taskId;
    }

    if (params.projectId) {
      where.projectId = params.projectId;
    }

    if (params.status) {
      where.status = { in: params.status.split(',') };
    }

    if (params.billable !== undefined) {
      where.billable = params.billable;
    }

    if (params.billed !== undefined) {
      where.billed = params.billed;
    }

    if (params.dateStart || params.dateEnd) {
      where.date = {};
      if (params.dateStart) {
        (where.date as Record<string, unknown>).gte = new Date(params.dateStart);
      }
      if (params.dateEnd) {
        (where.date as Record<string, unknown>).lte = new Date(params.dateEnd);
      }
    }

    const [entries, total] = await Promise.all([
      prisma.timeEntry.findMany({
        where,
        orderBy: { [params.sortBy]: params.sortDirection },
        skip: (pagination.page - 1) * pagination.pageSize,
        take: pagination.pageSize,
        include: {
          user: {
            include: {
              user: {
                select: { firstName: true, lastName: true, avatarUrl: true },
              },
            },
          },
          client: {
            select: { id: true, name: true },
          },
          task: {
            select: { id: true, title: true },
          },
          project: {
            select: { id: true, name: true },
          },
        },
      }),
      prisma.timeEntry.count({ where }),
    ]);

    res.json(createPaginatedResult(entries, total, pagination));
  })
);

timeRouter.get(
  '/summary',
  requirePermission('time:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { userId, clientId, dateStart, dateEnd } = req.query;

    const where: Record<string, unknown> = {
      firmId,
      deletedAt: null,
    };

    if (userId) {
      where.userId = userId;
    }

    if (clientId) {
      where.clientId = clientId;
    }

    if (dateStart || dateEnd) {
      where.date = {};
      if (dateStart) {
        (where.date as Record<string, unknown>).gte = new Date(dateStart as string);
      }
      if (dateEnd) {
        (where.date as Record<string, unknown>).lte = new Date(dateEnd as string);
      }
    }

    const [totals, billableStats, billedStats] = await Promise.all([
      prisma.timeEntry.aggregate({
        where,
        _sum: { durationMinutes: true, amount: true },
      }),
      prisma.timeEntry.aggregate({
        where: { ...where, billable: true },
        _sum: { durationMinutes: true, amount: true },
      }),
      prisma.timeEntry.aggregate({
        where: { ...where, billed: true },
        _sum: { durationMinutes: true, amount: true },
      }),
    ]);

    res.json({
      totalMinutes: totals._sum.durationMinutes || 0,
      billableMinutes: billableStats._sum.durationMinutes || 0,
      nonBillableMinutes:
        (totals._sum.durationMinutes || 0) - (billableStats._sum.durationMinutes || 0),
      billedMinutes: billedStats._sum.durationMinutes || 0,
      totalAmount: Number(totals._sum.amount) || 0,
      billableAmount: Number(billableStats._sum.amount) || 0,
      billedAmount: Number(billedStats._sum.amount) || 0,
      unbilledAmount:
        (Number(billableStats._sum.amount) || 0) - (Number(billedStats._sum.amount) || 0),
    });
  })
);

timeRouter.post(
  '/',
  requirePermission('time:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);
    const data = createTimeEntrySchema.parse(req.body);

    let hourlyRate = data.hourlyRate;

    if (!hourlyRate) {
      const firmUser = await prisma.firmUser.findUnique({
        where: { id: userId },
        include: { firm: true },
      });
      hourlyRate = firmUser?.hourlyRate
        ? Number(firmUser.hourlyRate)
        : Number(firmUser?.firm.defaultHourlyRate) || 0;
    }

    const amount = data.billable ? (data.durationMinutes / 60) * hourlyRate : 0;

    const entry = await prisma.timeEntry.create({
      data: {
        firmId,
        userId,
        clientId: data.clientId,
        taskId: data.taskId,
        projectId: data.projectId,
        description: data.description,
        date: new Date(data.date),
        startTime: data.startTime ? new Date(data.startTime) : null,
        endTime: data.endTime ? new Date(data.endTime) : null,
        durationMinutes: data.durationMinutes,
        billable: data.billable,
        hourlyRate,
        amount,
        tags: data.tags,
        source: 'manual',
      },
      include: {
        client: {
          select: { id: true, name: true },
        },
        task: {
          select: { id: true, title: true },
        },
      },
    });

    res.status(201).json(entry);
  })
);

timeRouter.patch(
  '/:id',
  requirePermission('time:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const data = updateTimeEntrySchema.parse(req.body);

    const existing = await prisma.timeEntry.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundError('Time entry', req.params.id);
    }

    if (existing.billed) {
      throw new ValidationError('Cannot modify a billed time entry');
    }

    const updateData: Record<string, unknown> = {};

    if (data.clientId !== undefined) updateData.clientId = data.clientId;
    if (data.taskId !== undefined) updateData.taskId = data.taskId;
    if (data.projectId !== undefined) updateData.projectId = data.projectId;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.date !== undefined) updateData.date = new Date(data.date);
    if (data.startTime !== undefined) updateData.startTime = data.startTime ? new Date(data.startTime) : null;
    if (data.endTime !== undefined) updateData.endTime = data.endTime ? new Date(data.endTime) : null;
    if (data.durationMinutes !== undefined) updateData.durationMinutes = data.durationMinutes;
    if (data.billable !== undefined) updateData.billable = data.billable;
    if (data.hourlyRate !== undefined) updateData.hourlyRate = data.hourlyRate;
    if (data.tags !== undefined) updateData.tags = data.tags;
    if (data.status !== undefined) updateData.status = data.status;

    if (data.durationMinutes !== undefined || data.hourlyRate !== undefined || data.billable !== undefined) {
      const durationMinutes = data.durationMinutes ?? existing.durationMinutes;
      const hourlyRate = data.hourlyRate ?? Number(existing.hourlyRate) ?? 0;
      const billable = data.billable ?? existing.billable;
      updateData.amount = billable ? (durationMinutes / 60) * hourlyRate : 0;
    }

    const entry = await prisma.timeEntry.update({
      where: { id: req.params.id },
      data: updateData,
      include: {
        client: {
          select: { id: true, name: true },
        },
        task: {
          select: { id: true, title: true },
        },
      },
    });

    res.json(entry);
  })
);

timeRouter.delete(
  '/:id',
  requirePermission('time:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const existing = await prisma.timeEntry.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundError('Time entry', req.params.id);
    }

    if (existing.billed) {
      throw new ValidationError('Cannot delete a billed time entry');
    }

    await prisma.timeEntry.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date() },
    });

    res.status(204).send();
  })
);

timeRouter.get(
  '/timer',
  requirePermission('time:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);

    const timer = await prisma.activeTimer.findUnique({
      where: {
        firmId_userId: { firmId, userId },
      },
    });

    res.json(timer);
  })
);

timeRouter.post(
  '/timer/start',
  requirePermission('time:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);
    const { clientId, taskId, projectId, description } = req.body;

    const existing = await prisma.activeTimer.findUnique({
      where: {
        firmId_userId: { firmId, userId },
      },
    });

    if (existing) {
      throw new ValidationError('A timer is already running');
    }

    const timer = await prisma.activeTimer.create({
      data: {
        firmId,
        userId,
        clientId,
        taskId,
        projectId,
        description,
        startedAt: new Date(),
        status: 'running',
      },
    });

    res.status(201).json(timer);
  })
);

timeRouter.post(
  '/timer/stop',
  requirePermission('time:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);

    const timer = await prisma.activeTimer.findUnique({
      where: {
        firmId_userId: { firmId, userId },
      },
    });

    if (!timer) {
      throw new NotFoundError('Active timer');
    }

    const now = new Date();
    let totalSeconds = timer.accumulatedSeconds;

    if (timer.status === 'running' && timer.startedAt) {
      const runningTime = timer.pausedAt
        ? timer.pausedAt.getTime() - timer.startedAt.getTime()
        : now.getTime() - timer.startedAt.getTime();
      totalSeconds += Math.floor(runningTime / 1000);
    }

    const durationMinutes = Math.max(1, Math.round(totalSeconds / 60));

    const firmUser = await prisma.firmUser.findUnique({
      where: { id: userId },
      include: { firm: true },
    });

    const hourlyRate = firmUser?.hourlyRate
      ? Number(firmUser.hourlyRate)
      : Number(firmUser?.firm.defaultHourlyRate) || 0;

    const entry = await prisma.timeEntry.create({
      data: {
        firmId,
        userId,
        clientId: timer.clientId,
        taskId: timer.taskId,
        projectId: timer.projectId,
        description: timer.description,
        date: timer.startedAt,
        startTime: timer.startedAt,
        endTime: now,
        durationMinutes,
        billable: true,
        hourlyRate,
        amount: (durationMinutes / 60) * hourlyRate,
        source: 'timer',
      },
      include: {
        client: {
          select: { id: true, name: true },
        },
        task: {
          select: { id: true, title: true },
        },
      },
    });

    await prisma.activeTimer.delete({
      where: { id: timer.id },
    });

    res.json(entry);
  })
);
