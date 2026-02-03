import { PrismaClient } from '@prisma/client';
import { generatePrefixedId } from '@canopy/utils';
import { taskService } from './task.service';

const prisma = new PrismaClient();
type TaskTemplate = any;
type RecurrencePattern = any;

export interface CreateTemplateInput {
  firmId: string;
  name: string;
  description?: string;
  category?: string;
  tasks: Array<{
    title: string;
    description?: string;
    offsetDays: number;
    priority: 'low' | 'medium' | 'high' | 'urgent';
    estimatedMinutes?: number;
    assigneeRole?: string;
    checklist?: Array<{ title: string; required: boolean }>;
    dependsOnIndex?: number;
  }>;
  triggers?: Array<{
    type: string;
    config: Record<string, any>;
  }>;
}

export interface TemplateInstance {
  clientId: string;
  baseDate?: Date;
  assigneeId?: string;
  customData?: Record<string, any>;
}

export const templateService = {
  create: async (input: CreateTemplateInput): Promise<TaskTemplate> => {
    const template = await prisma.taskTemplate.create({
      data: {
        id: generatePrefixedId('tpl'),
        firmId: input.firmId,
        name: input.name,
        description: input.description,
        category: input.category,
        tasks: input.tasks,
        triggers: input.triggers || [],
        isActive: true,
      },
    });

    return template;
  },

  instantiate: async (
    templateId: string,
    firmId: string,
    instance: TemplateInstance
  ): Promise<any[]> => {
    const template = await prisma.taskTemplate.findFirst({
      where: { id: templateId, firmId },
    });

    if (!template) {
      throw new Error('Template not found');
    }

    const tasks = template.tasks as Array<{
      title: string;
      description?: string;
      offsetDays: number;
      priority: 'low' | 'medium' | 'high' | 'urgent';
      estimatedMinutes?: number;
      assigneeRole?: string;
      checklist?: Array<{ title: string; required: boolean }>;
      dependsOnIndex?: number;
    }>;

    const baseDate = instance.baseDate || new Date();
    const createdTasks: any[] = [];

    for (let i = 0; i < tasks.length; i++) {
      const taskDef = tasks[i];

      let assigneeId = instance.assigneeId;
      if (taskDef.assigneeRole && !assigneeId) {
        const firmUser = await prisma.firmUser.findFirst({
          where: {
            firmId,
            role: taskDef.assigneeRole,
            status: 'active',
          },
        });
        if (firmUser) assigneeId = firmUser.id;
      }

      const dueDate = new Date(baseDate);
      dueDate.setDate(dueDate.getDate() + taskDef.offsetDays);

      const title = templateService.interpolate(taskDef.title, instance.customData || {});
      const description = taskDef.description
        ? templateService.interpolate(taskDef.description, instance.customData || {})
        : undefined;

      const task = await taskService.create({
        firmId,
        title,
        description,
        clientId: instance.clientId,
        assigneeId,
        dueDate,
        priority: taskDef.priority,
        templateId,
        estimatedMinutes: taskDef.estimatedMinutes,
        checklist: taskDef.checklist,
      });

      if (taskDef.dependsOnIndex !== undefined && taskDef.dependsOnIndex < createdTasks.length) {
        await prisma.taskDependency.create({
          data: {
            id: generatePrefixedId('dep'),
            dependentTaskId: task.id,
            dependsOnTaskId: createdTasks[taskDef.dependsOnIndex].id,
          },
        });
      }

      createdTasks.push(task);
    }

    await prisma.taskTemplate.update({
      where: { id: templateId },
      data: { lastUsedAt: new Date() },
    });

    return createdTasks;
  },

  interpolate: (text: string, data: Record<string, any>): string => {
    return text.replace(/\{\{(\w+)\}\}/g, (_, key) => data[key] || `{{${key}}}`);
  },

  setupRecurrence: async (
    templateId: string,
    firmId: string,
    clientId: string,
    pattern: RecurrencePattern,
    config: {
      interval?: number;
      dayOfWeek?: number;
      dayOfMonth?: number;
      monthOfYear?: number;
      startDate: Date;
      endDate?: Date;
    }
  ) => {
    const recurrence = await prisma.taskRecurrence.create({
      data: {
        id: generatePrefixedId('rec'),
        firmId,
        templateId,
        clientId,
        pattern,
        interval: config.interval || 1,
        dayOfWeek: config.dayOfWeek,
        dayOfMonth: config.dayOfMonth,
        monthOfYear: config.monthOfYear,
        startDate: config.startDate,
        endDate: config.endDate,
        nextRunDate: templateService.calculateNextRun(config.startDate, pattern, config),
        isActive: true,
      },
    });

    return recurrence;
  },

  calculateNextRun: (
    fromDate: Date,
    pattern: RecurrencePattern,
    config: { interval?: number; dayOfWeek?: number; dayOfMonth?: number; monthOfYear?: number }
  ): Date => {
    const next = new Date(fromDate);
    const interval = config.interval || 1;

    switch (pattern) {
      case 'daily':
        next.setDate(next.getDate() + interval);
        break;

      case 'weekly':
        next.setDate(next.getDate() + 7 * interval);
        if (config.dayOfWeek !== undefined) {
          while (next.getDay() !== config.dayOfWeek) {
            next.setDate(next.getDate() + 1);
          }
        }
        break;

      case 'monthly':
        next.setMonth(next.getMonth() + interval);
        if (config.dayOfMonth) {
          next.setDate(Math.min(config.dayOfMonth, templateService.getDaysInMonth(next)));
        }
        break;

      case 'quarterly':
        next.setMonth(next.getMonth() + 3 * interval);
        if (config.dayOfMonth) {
          next.setDate(Math.min(config.dayOfMonth, templateService.getDaysInMonth(next)));
        }
        break;

      case 'annually':
        next.setFullYear(next.getFullYear() + interval);
        if (config.monthOfYear !== undefined) {
          next.setMonth(config.monthOfYear);
        }
        if (config.dayOfMonth) {
          next.setDate(Math.min(config.dayOfMonth, templateService.getDaysInMonth(next)));
        }
        break;
    }

    return next;
  },

  getDaysInMonth: (date: Date): number => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  },

  processRecurrences: async (): Promise<number> => {
    const dueRecurrences = await prisma.taskRecurrence.findMany({
      where: {
        isActive: true,
        nextRunDate: { lte: new Date() },
        OR: [{ endDate: null }, { endDate: { gt: new Date() } }],
      },
      include: {
        template: true,
      },
    });

    let processed = 0;

    for (const recurrence of dueRecurrences) {
      try {
        await templateService.instantiate(recurrence.templateId, recurrence.firmId, {
          clientId: recurrence.clientId,
          baseDate: recurrence.nextRunDate,
        });

        const nextRun = templateService.calculateNextRun(
          recurrence.nextRunDate,
          recurrence.pattern as RecurrencePattern,
          {
            interval: recurrence.interval,
            dayOfWeek: recurrence.dayOfWeek || undefined,
            dayOfMonth: recurrence.dayOfMonth || undefined,
            monthOfYear: recurrence.monthOfYear || undefined,
          }
        );

        await prisma.taskRecurrence.update({
          where: { id: recurrence.id },
          data: {
            lastRunDate: recurrence.nextRunDate,
            nextRunDate: nextRun,
          },
        });

        processed++;
      } catch (error) {
        console.error(`Failed to process recurrence ${recurrence.id}:`, error);
      }
    }

    return processed;
  },

  getById: async (id: string, firmId: string) => {
    return prisma.taskTemplate.findFirst({
      where: { id, firmId },
      include: {
        _count: {
          select: { tasks: true, recurrences: true },
        },
      },
    });
  },

  list: async (
    firmId: string,
    options: { category?: string; search?: string; page?: number; limit?: number }
  ) => {
    const { category, search, page = 1, limit = 50 } = options;

    const where: any = { firmId };
    if (category) where.category = category;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      prisma.taskTemplate.findMany({
        where,
        orderBy: [{ lastUsedAt: 'desc' }, { name: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          _count: {
            select: { tasks: true, recurrences: true },
          },
        },
      }),
      prisma.taskTemplate.count({ where }),
    ]);

    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  },
};
