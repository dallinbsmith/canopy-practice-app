import { Router } from 'express';
import { z } from 'zod';
import { NotFoundError } from '@canopy/utils';
import { asyncHandler } from '../../middleware/error.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { getFirmId, getUserId } from '../../middleware/tenant.js';
import { prisma } from '../../lib/prisma.js';
import { normalizePaginationParams, createPaginatedResult } from '@canopy/utils';

export const workflowRouter: Router = Router();

workflowRouter.use(authenticate);

const createTemplateSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  category: z.string().optional(),
  steps: z.array(z.object({
    id: z.string(),
    type: z.string(),
    name: z.string(),
    description: z.string().optional(),
    config: z.record(z.unknown()),
    conditions: z.array(z.object({
      field: z.string(),
      operator: z.string(),
      value: z.unknown(),
    })).default([]),
    onSuccess: z.string().optional(),
    onFailure: z.string().optional(),
    sortOrder: z.number(),
  })).default([]),
  variables: z.array(z.object({
    name: z.string(),
    type: z.enum(['string', 'number', 'boolean', 'date', 'user', 'client']),
    required: z.boolean(),
    defaultValue: z.string().optional(),
    description: z.string().optional(),
  })).default([]),
  triggers: z.array(z.object({
    id: z.string(),
    event: z.string(),
    conditions: z.array(z.object({
      field: z.string(),
      operator: z.string(),
      value: z.unknown(),
    })).default([]),
    enabled: z.boolean().default(true),
  })).default([]),
});

const createAutomationRuleSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  triggerEvent: z.string(),
  triggerConditions: z.array(z.object({
    field: z.string(),
    operator: z.string(),
    value: z.unknown(),
  })).default([]),
  actions: z.array(z.object({
    id: z.string(),
    type: z.string(),
    config: z.record(z.unknown()),
    sortOrder: z.number(),
  })),
});

workflowRouter.get(
  '/templates',
  requirePermission('tasks:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { category, active } = req.query;

    const where: Record<string, unknown> = { firmId };

    if (category) {
      where.category = category;
    }

    if (active !== undefined) {
      where.isActive = active === 'true';
    }

    const templates = await prisma.workflowTemplate.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { instances: true },
        },
      },
    });

    res.json(templates);
  })
);

workflowRouter.get(
  '/templates/:id',
  requirePermission('tasks:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const template = await prisma.workflowTemplate.findFirst({
      where: { id: req.params.id, firmId },
      include: {
        instances: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            status: true,
            triggerEvent: true,
            startedAt: true,
            completedAt: true,
          },
        },
      },
    });

    if (!template) {
      throw new NotFoundError('Workflow template', req.params.id);
    }

    res.json(template);
  })
);

workflowRouter.post(
  '/templates',
  requirePermission('tasks:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);
    const data = createTemplateSchema.parse(req.body);

    const template = await prisma.workflowTemplate.create({
      data: {
        firmId,
        name: data.name,
        description: data.description,
        category: data.category,
        steps: data.steps,
        variables: data.variables,
        triggers: data.triggers,
        createdById: userId,
      },
    });

    res.status(201).json(template);
  })
);

workflowRouter.patch(
  '/templates/:id',
  requirePermission('tasks:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const data = createTemplateSchema.partial().parse(req.body);

    const existing = await prisma.workflowTemplate.findFirst({
      where: { id: req.params.id, firmId },
    });

    if (!existing) {
      throw new NotFoundError('Workflow template', req.params.id);
    }

    const template = await prisma.workflowTemplate.update({
      where: { id: req.params.id },
      data: {
        name: data.name,
        description: data.description,
        category: data.category,
        steps: data.steps,
        variables: data.variables,
        triggers: data.triggers,
      },
    });

    res.json(template);
  })
);

workflowRouter.post(
  '/templates/:id/trigger',
  requirePermission('tasks:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { variables, triggerData } = req.body;

    const template = await prisma.workflowTemplate.findFirst({
      where: { id: req.params.id, firmId, isActive: true },
    });

    if (!template) {
      throw new NotFoundError('Workflow template', req.params.id);
    }

    const instance = await prisma.workflowInstance.create({
      data: {
        workflowTemplateId: template.id,
        firmId,
        triggerEvent: 'manual',
        triggerData: triggerData || {},
        variables: variables || {},
        status: 'pending',
      },
    });

    res.status(201).json(instance);
  })
);

workflowRouter.get(
  '/instances',
  requirePermission('tasks:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const params = z.object({
      page: z.coerce.number().optional(),
      pageSize: z.coerce.number().optional(),
      templateId: z.string().optional(),
      status: z.string().optional(),
    }).parse(req.query);

    const pagination = normalizePaginationParams(params);

    const where: Record<string, unknown> = { firmId };

    if (params.templateId) {
      where.workflowTemplateId = params.templateId;
    }

    if (params.status) {
      where.status = { in: params.status.split(',') };
    }

    const [instances, total] = await Promise.all([
      prisma.workflowInstance.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (pagination.page - 1) * pagination.pageSize,
        take: pagination.pageSize,
        include: {
          workflowTemplate: {
            select: { id: true, name: true },
          },
          _count: {
            select: { stepExecutions: true },
          },
        },
      }),
      prisma.workflowInstance.count({ where }),
    ]);

    res.json(createPaginatedResult(instances, total, pagination));
  })
);

workflowRouter.get(
  '/automation-rules',
  requirePermission('tasks:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { triggerEvent, active } = req.query;

    const where: Record<string, unknown> = { firmId };

    if (triggerEvent) {
      where.triggerEvent = triggerEvent;
    }

    if (active !== undefined) {
      where.isActive = active === 'true';
    }

    const rules = await prisma.automationRule.findMany({
      where,
      orderBy: { name: 'asc' },
    });

    res.json(rules);
  })
);

workflowRouter.post(
  '/automation-rules',
  requirePermission('tasks:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);
    const data = createAutomationRuleSchema.parse(req.body);

    const rule = await prisma.automationRule.create({
      data: {
        firmId,
        name: data.name,
        description: data.description,
        triggerEvent: data.triggerEvent,
        triggerConditions: data.triggerConditions,
        actions: data.actions,
        createdById: userId,
      },
    });

    res.status(201).json(rule);
  })
);

workflowRouter.patch(
  '/automation-rules/:id',
  requirePermission('tasks:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const data = createAutomationRuleSchema.partial().extend({
      isActive: z.boolean().optional(),
    }).parse(req.body);

    const existing = await prisma.automationRule.findFirst({
      where: { id: req.params.id, firmId },
    });

    if (!existing) {
      throw new NotFoundError('Automation rule', req.params.id);
    }

    const rule = await prisma.automationRule.update({
      where: { id: req.params.id },
      data: {
        name: data.name,
        description: data.description,
        triggerEvent: data.triggerEvent,
        triggerConditions: data.triggerConditions,
        actions: data.actions,
        isActive: data.isActive,
      },
    });

    res.json(rule);
  })
);

workflowRouter.delete(
  '/automation-rules/:id',
  requirePermission('tasks:delete'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const existing = await prisma.automationRule.findFirst({
      where: { id: req.params.id, firmId },
    });

    if (!existing) {
      throw new NotFoundError('Automation rule', req.params.id);
    }

    await prisma.automationRule.delete({
      where: { id: req.params.id },
    });

    res.status(204).send();
  })
);

workflowRouter.get(
  '/task-templates',
  requirePermission('tasks:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { category, active } = req.query;

    const where: Record<string, unknown> = { firmId };

    if (category) {
      where.category = category;
    }

    if (active !== undefined) {
      where.isActive = active === 'true';
    }

    const templates = await prisma.taskTemplate.findMany({
      where,
      orderBy: { name: 'asc' },
    });

    res.json(templates);
  })
);

workflowRouter.post(
  '/task-templates',
  requirePermission('tasks:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);
    const { name, description, category, tasks, estimatedMinutes, triggers } = req.body;

    const template = await prisma.taskTemplate.create({
      data: {
        firmId,
        name,
        description,
        category,
        tasks: tasks || [],
        estimatedMinutes,
        triggers: triggers || [],
        createdById: userId,
      },
    });

    res.status(201).json(template);
  })
);
