import { Router } from 'express';
import { z } from 'zod';
import { NotFoundError } from '@canopy/utils';
import { asyncHandler } from '../../middleware/error.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { getFirmId, getUserId } from '../../middleware/tenant.js';
import { prisma } from '../../lib/prisma.js';
import { normalizePaginationParams, createPaginatedResult } from '@canopy/utils';

export const tasksRouter: Router = Router();

tasksRouter.use(authenticate);

const createTaskSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  status: z.enum(['not_started', 'in_progress', 'waiting', 'in_review', 'completed', 'cancelled']).default('not_started'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  clientId: z.string().optional(),
  projectId: z.string().optional(),
  parentTaskId: z.string().optional(),
  assigneeId: z.string().optional(),
  dueDate: z.string().datetime().optional(),
  startDate: z.string().datetime().optional(),
  estimatedMinutes: z.number().optional(),
  tags: z.array(z.string()).default([]),
  customFields: z.record(z.unknown()).default({}),
  checklistItems: z.array(z.object({
    title: z.string(),
    sortOrder: z.number(),
  })).default([]),
});

const updateTaskSchema = createTaskSchema.partial().extend({
  completedAt: z.string().datetime().optional(),
  actualMinutes: z.number().optional(),
});

const listTasksSchema = z.object({
  page: z.coerce.number().optional(),
  pageSize: z.coerce.number().optional(),
  search: z.string().optional(),
  status: z.string().optional(),
  priority: z.string().optional(),
  clientId: z.string().optional(),
  projectId: z.string().optional(),
  assigneeId: z.string().optional(),
  dueDateStart: z.string().optional(),
  dueDateEnd: z.string().optional(),
  includeCompleted: z.coerce.boolean().default(false),
  sortBy: z.enum(['title', 'dueDate', 'priority', 'status', 'createdAt', 'updatedAt']).default('dueDate'),
  sortDirection: z.enum(['asc', 'desc']).default('asc'),
});

tasksRouter.get(
  '/',
  requirePermission('tasks:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const params = listTasksSchema.parse(req.query);
    const pagination = normalizePaginationParams(params);

    const where: Record<string, unknown> = {
      firmId,
      deletedAt: null,
    };

    if (params.search) {
      where.OR = [
        { title: { contains: params.search, mode: 'insensitive' } },
        { description: { contains: params.search, mode: 'insensitive' } },
      ];
    }

    if (params.status) {
      where.status = { in: params.status.split(',') };
    } else if (!params.includeCompleted) {
      where.status = { notIn: ['completed', 'cancelled'] };
    }

    if (params.priority) {
      where.priority = { in: params.priority.split(',') };
    }

    if (params.clientId) {
      where.clientId = params.clientId;
    }

    if (params.projectId) {
      where.projectId = params.projectId;
    }

    if (params.assigneeId) {
      where.assigneeId = params.assigneeId;
    }

    if (params.dueDateStart || params.dueDateEnd) {
      where.dueDate = {};
      if (params.dueDateStart) {
        (where.dueDate as Record<string, unknown>).gte = new Date(params.dueDateStart);
      }
      if (params.dueDateEnd) {
        (where.dueDate as Record<string, unknown>).lte = new Date(params.dueDateEnd);
      }
    }

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        orderBy: params.sortBy === 'dueDate'
          ? [{ dueDate: { sort: params.sortDirection, nulls: 'last' } }]
          : { [params.sortBy]: params.sortDirection },
        skip: (pagination.page - 1) * pagination.pageSize,
        take: pagination.pageSize,
        include: {
          client: {
            select: { id: true, name: true },
          },
          project: {
            select: { id: true, name: true },
          },
          assignee: {
            include: {
              user: {
                select: { firstName: true, lastName: true, avatarUrl: true },
              },
            },
          },
          _count: {
            select: {
              subtasks: true,
              documents: { where: { deletedAt: null } },
              timeEntries: { where: { deletedAt: null } },
            },
          },
        },
      }),
      prisma.task.count({ where }),
    ]);

    res.json(createPaginatedResult(tasks, total, pagination));
  })
);

tasksRouter.get(
  '/:id',
  requirePermission('tasks:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const task = await prisma.task.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
      include: {
        client: {
          select: { id: true, name: true },
        },
        project: {
          select: { id: true, name: true },
        },
        parentTask: {
          select: { id: true, title: true },
        },
        subtasks: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'asc' },
        },
        assignee: {
          include: {
            user: {
              select: { firstName: true, lastName: true, avatarUrl: true, email: true },
            },
          },
        },
        createdBy: {
          include: {
            user: {
              select: { firstName: true, lastName: true },
            },
          },
        },
        documents: {
          where: { deletedAt: null },
          select: { id: true, name: true, mimeType: true, size: true },
        },
        timeEntries: {
          where: { deletedAt: null },
          select: { id: true, durationMinutes: true, description: true, date: true },
          orderBy: { date: 'desc' },
          take: 10,
        },
      },
    });

    if (!task) {
      throw new NotFoundError('Task', req.params.id);
    }

    res.json(task);
  })
);

tasksRouter.post(
  '/',
  requirePermission('tasks:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);
    const data = createTaskSchema.parse(req.body);

    const checklistItems = data.checklistItems.map((item, index) => ({
      id: `cli_${Date.now()}_${index}`,
      title: item.title,
      isCompleted: false,
      sortOrder: item.sortOrder,
    }));

    const task = await prisma.task.create({
      data: {
        firmId,
        createdById: userId,
        title: data.title,
        description: data.description,
        status: data.status,
        priority: data.priority,
        clientId: data.clientId,
        projectId: data.projectId,
        parentTaskId: data.parentTaskId,
        assigneeId: data.assigneeId,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        startDate: data.startDate ? new Date(data.startDate) : null,
        estimatedMinutes: data.estimatedMinutes,
        tags: data.tags,
        customFields: data.customFields,
        checklistItems,
      },
      include: {
        client: {
          select: { id: true, name: true },
        },
        assignee: {
          include: {
            user: {
              select: { firstName: true, lastName: true, avatarUrl: true },
            },
          },
        },
      },
    });

    res.status(201).json(task);
  })
);

tasksRouter.patch(
  '/:id',
  requirePermission('tasks:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const data = updateTaskSchema.parse(req.body);

    const existing = await prisma.task.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundError('Task', req.params.id);
    }

    const updateData: Record<string, unknown> = {};

    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.status !== undefined) {
      updateData.status = data.status;
      if (data.status === 'completed' && !existing.completedAt) {
        updateData.completedAt = new Date();
      }
    }
    if (data.priority !== undefined) updateData.priority = data.priority;
    if (data.clientId !== undefined) updateData.clientId = data.clientId;
    if (data.projectId !== undefined) updateData.projectId = data.projectId;
    if (data.assigneeId !== undefined) updateData.assigneeId = data.assigneeId;
    if (data.dueDate !== undefined) updateData.dueDate = data.dueDate ? new Date(data.dueDate) : null;
    if (data.startDate !== undefined) updateData.startDate = data.startDate ? new Date(data.startDate) : null;
    if (data.estimatedMinutes !== undefined) updateData.estimatedMinutes = data.estimatedMinutes;
    if (data.actualMinutes !== undefined) updateData.actualMinutes = data.actualMinutes;
    if (data.tags !== undefined) updateData.tags = data.tags;
    if (data.customFields !== undefined) updateData.customFields = data.customFields;

    const task = await prisma.task.update({
      where: { id: req.params.id },
      data: updateData,
      include: {
        client: {
          select: { id: true, name: true },
        },
        assignee: {
          include: {
            user: {
              select: { firstName: true, lastName: true, avatarUrl: true },
            },
          },
        },
      },
    });

    res.json(task);
  })
);

tasksRouter.delete(
  '/:id',
  requirePermission('tasks:delete'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const existing = await prisma.task.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
    });

    if (!existing) {
      throw new NotFoundError('Task', req.params.id);
    }

    await prisma.task.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date() },
    });

    res.status(204).send();
  })
);

tasksRouter.patch(
  '/:id/checklist/:itemId',
  requirePermission('tasks:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);
    const { isCompleted } = req.body;

    const task = await prisma.task.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
    });

    if (!task) {
      throw new NotFoundError('Task', req.params.id);
    }

    const checklistItems = task.checklistItems as Array<{
      id: string;
      title: string;
      isCompleted: boolean;
      completedAt?: string;
      completedById?: string;
      sortOrder: number;
    }>;

    const itemIndex = checklistItems.findIndex((item) => item.id === req.params.itemId);

    if (itemIndex === -1) {
      throw new NotFoundError('Checklist item', req.params.itemId);
    }

    checklistItems[itemIndex].isCompleted = isCompleted;
    if (isCompleted) {
      checklistItems[itemIndex].completedAt = new Date().toISOString();
      checklistItems[itemIndex].completedById = userId;
    } else {
      delete checklistItems[itemIndex].completedAt;
      delete checklistItems[itemIndex].completedById;
    }

    const updatedTask = await prisma.task.update({
      where: { id: req.params.id },
      data: { checklistItems },
    });

    res.json(updatedTask);
  })
);
