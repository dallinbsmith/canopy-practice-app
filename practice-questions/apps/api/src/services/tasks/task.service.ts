import { PrismaClient } from '@prisma/client';
import { generatePrefixedId, ID_PREFIXES } from '@canopy/utils';

const prisma = new PrismaClient();

type TaskStatus = 'pending' | 'not_started' | 'in_progress' | 'review' | 'blocked' | 'completed' | 'cancelled';
type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
type Task = any;

export interface CreateTaskInput {
  firmId: string;
  title: string;
  description?: string;
  clientId?: string;
  assigneeId?: string;
  dueDate?: Date;
  priority?: TaskPriority;
  parentId?: string;
  templateId?: string;
  estimatedMinutes?: number;
  checklist?: Array<{ title: string; required: boolean }>;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  clientId?: string | null;
  assigneeId?: string | null;
  dueDate?: Date | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  estimatedMinutes?: number;
}

const VALID_TRANSITIONS: Record<string, string[]> = {
  not_started: ['in_progress', 'blocked', 'cancelled'],
  in_progress: ['review', 'blocked', 'completed', 'cancelled'],
  review: ['in_progress', 'completed', 'cancelled'],
  blocked: ['not_started', 'in_progress', 'cancelled'],
  completed: ['in_progress'],
  cancelled: ['not_started'],
};

export const taskService = {
  create: async (input: CreateTaskInput): Promise<Task> => {
    const { checklist, ...taskData } = input;

    const task = await prisma.task.create({
      data: {
        id: generatePrefixedId(ID_PREFIXES.task),
        ...taskData,
        status: 'pending',
        priority: taskData.priority || 'medium',
      },
    });

    if (checklist && checklist.length > 0) {
      await prisma.checklistItem.createMany({
        data: checklist.map((item, index) => ({
          id: generatePrefixedId('chk'),
          taskId: task.id,
          title: item.title,
          required: item.required,
          order: index,
          completed: false,
        })),
      });
    }

    return task;
  },

  update: async (id: string, firmId: string, input: UpdateTaskInput): Promise<Task> => {
    const task = await prisma.task.findFirst({
      where: { id, firmId },
    });

    if (!task) {
      throw new Error('Task not found');
    }

    if (input.status && input.status !== task.status) {
      taskService.validateTransition(task.status as TaskStatus, input.status);
    }

    const updatedTask = await prisma.task.update({
      where: { id },
      data: {
        ...input,
        completedAt: input.status === 'completed' ? new Date() : task.completedAt,
      },
    });

    if (input.status) {
      await taskService.handleStatusChange(updatedTask, task.status as TaskStatus);
    }

    return updatedTask;
  },

  validateTransition: (from: TaskStatus, to: TaskStatus): void => {
    const validNextStates = VALID_TRANSITIONS[from];
    if (!validNextStates?.includes(to)) {
      throw new Error(`Invalid status transition from ${from} to ${to}`);
    }
  },

  handleStatusChange: async (task: Task, previousStatus: TaskStatus): Promise<void> => {
    await prisma.taskStatusHistory.create({
      data: {
        id: generatePrefixedId('tsh'),
        taskId: task.id,
        fromStatus: previousStatus,
        toStatus: task.status as TaskStatus,
        changedAt: new Date(),
      },
    });

    if (task.status === 'completed') {
      const incompleteRequired = await prisma.checklistItem.findFirst({
        where: {
          taskId: task.id,
          required: true,
          completed: false,
        },
      });

      if (incompleteRequired) {
        throw new Error('Cannot complete task with incomplete required checklist items');
      }

      await taskService.triggerAutomations(task, 'task_completed');
    }

    if (task.status === 'in_progress' && previousStatus === 'pending') {
      await taskService.triggerAutomations(task, 'task_started');
    }
  },

  triggerAutomations: async (task: Task, event: string): Promise<void> => {
    const rules = await prisma.automationRule.findMany({
      where: {
        firmId: task.firmId,
        isActive: true,
        trigger: event,
      },
    });

    for (const rule of rules) {
      try {
        await taskService.executeAutomationRule(rule, task);
      } catch (error) {
        console.error(`Failed to execute automation rule ${rule.id}:`, error);
      }
    }
  },

  executeAutomationRule: async (rule: any, task: Task): Promise<void> => {
    const actions = rule.actions as Array<{ type: string; config: Record<string, any> }>;

    for (const action of actions) {
      switch (action.type) {
        case 'create_task':
          await taskService.create({
            firmId: task.firmId,
            title: action.config.title,
            description: action.config.description,
            clientId: task.clientId || undefined,
            assigneeId: action.config.assigneeId,
            dueDate: action.config.dueDaysAfter
              ? new Date(Date.now() + action.config.dueDaysAfter * 24 * 60 * 60 * 1000)
              : undefined,
            priority: action.config.priority,
          });
          break;

        case 'assign_task':
          if (action.config.assigneeId) {
            await prisma.task.update({
              where: { id: task.id },
              data: { assigneeId: action.config.assigneeId },
            });
          }
          break;

        case 'send_notification':
          await prisma.notification.create({
            data: {
              id: generatePrefixedId('ntf'),
              firmId: task.firmId,
              userId: action.config.recipientId || task.assigneeId,
              type: 'task',
              title: action.config.title || `Task Update: ${task.title}`,
              message: action.config.message || `Task "${task.title}" status changed to ${task.status}`,
              data: { taskId: task.id },
            },
          });
          break;

        case 'update_client':
          if (task.clientId && action.config.status) {
            await prisma.client.update({
              where: { id: task.clientId },
              data: { status: action.config.status },
            });
          }
          break;
      }
    }
  },

  updateChecklist: async (
    taskId: string,
    itemId: string,
    completed: boolean
  ): Promise<void> => {
    await prisma.checklistItem.update({
      where: { id: itemId, taskId },
      data: {
        completed,
        completedAt: completed ? new Date() : null,
      },
    });
  },

  getById: async (id: string, firmId: string) => {
    return prisma.task.findFirst({
      where: { id, firmId },
      include: {
        client: { select: { id: true, name: true } },
        assignee: {
          include: {
            user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
          },
        },
        checklist: { orderBy: { order: 'asc' } },
        comments: { orderBy: { createdAt: 'asc' } },
        timeEntries: true,
        subtasks: true,
        statusHistory: { orderBy: { changedAt: 'desc' }, take: 10 },
      },
    });
  },

  list: async (
    firmId: string,
    options: {
      status?: TaskStatus | TaskStatus[];
      assigneeId?: string;
      clientId?: string;
      dueAfter?: Date;
      dueBefore?: Date;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) => {
    const { status, assigneeId, clientId, dueAfter, dueBefore, search, page = 1, limit = 50 } = options;

    const where: any = { firmId, parentId: null };

    if (status) {
      where.status = Array.isArray(status) ? { in: status } : status;
    }
    if (assigneeId) where.assigneeId = assigneeId;
    if (clientId) where.clientId = clientId;
    if (dueAfter || dueBefore) {
      where.dueDate = {};
      if (dueAfter) where.dueDate.gte = dueAfter;
      if (dueBefore) where.dueDate.lte = dueBefore;
    }
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      prisma.task.findMany({
        where,
        include: {
          client: { select: { id: true, name: true } },
          assignee: {
            include: {
              user: { select: { firstName: true, lastName: true, avatarUrl: true } },
            },
          },
          _count: { select: { checklist: true, subtasks: true, comments: true } },
        },
        orderBy: [{ priority: 'desc' }, { dueDate: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.task.count({ where }),
    ]);

    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  },

  delete: async (id: string, firmId: string): Promise<void> => {
    const task = await prisma.task.findFirst({
      where: { id, firmId },
    });

    if (!task) {
      throw new Error('Task not found');
    }

    await prisma.task.delete({ where: { id } });
  },

  getSummary: async (firmId: string, userId?: string) => {
    const where: any = { firmId };
    if (userId) where.assigneeId = userId;

    const [statusCounts, overdue, dueToday, dueThisWeek] = await Promise.all([
      prisma.task.groupBy({
        by: ['status'],
        where,
        _count: true,
      }),
      prisma.task.count({
        where: {
          ...where,
          dueDate: { lt: new Date() },
          status: { notIn: ['completed', 'cancelled'] },
        },
      }),
      prisma.task.count({
        where: {
          ...where,
          dueDate: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)),
            lt: new Date(new Date().setHours(23, 59, 59, 999)),
          },
          status: { notIn: ['completed', 'cancelled'] },
        },
      }),
      prisma.task.count({
        where: {
          ...where,
          dueDate: {
            gte: new Date(),
            lt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          },
          status: { notIn: ['completed', 'cancelled'] },
        },
      }),
    ]);

    return {
      byStatus: Object.fromEntries(statusCounts.map((s) => [s.status, s._count])),
      overdue,
      dueToday,
      dueThisWeek,
    };
  },
};
