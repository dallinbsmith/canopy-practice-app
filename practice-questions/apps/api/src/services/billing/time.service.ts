import { PrismaClient } from '@prisma/client';
import { generatePrefixedId, ID_PREFIXES } from '@canopy/utils';

const prisma = new PrismaClient();
type TimeEntry = any;

export interface CreateTimeEntryInput {
  firmId: string;
  userId: string;
  clientId?: string;
  taskId?: string;
  description?: string;
  date: Date;
  durationMinutes: number;
  billable?: boolean;
  hourlyRate?: number;
}

export interface TimerInput {
  firmId: string;
  userId: string;
  description?: string;
  clientId?: string;
  taskId?: string;
}

export const timeService = {
  createEntry: async (input: CreateTimeEntryInput): Promise<TimeEntry> => {
    let rate = input.hourlyRate;

    if (!rate && input.clientId) {
      const client = await prisma.client.findUnique({
        where: { id: input.clientId },
      });
      rate = client?.hourlyRate ? Number(client.hourlyRate) : undefined;
    }

    if (!rate) {
      const firmSettings = await prisma.firm.findUnique({
        where: { id: input.firmId },
        select: { settings: true },
      });
      rate = (firmSettings?.settings as any)?.defaultHourlyRate;
    }

    const amount = rate && input.billable !== false
      ? (input.durationMinutes / 60) * rate
      : 0;

    return prisma.timeEntry.create({
      data: {
        id: generatePrefixedId(ID_PREFIXES.timeEntry),
        firmId: input.firmId,
        userId: input.userId,
        clientId: input.clientId,
        taskId: input.taskId,
        description: input.description,
        date: input.date,
        durationMinutes: input.durationMinutes,
        billable: input.billable ?? true,
        hourlyRate: rate,
        amount,
        billed: false,
      },
    });
  },

  startTimer: async (input: TimerInput): Promise<any> => {
    const existingTimer = await prisma.activeTimer.findFirst({
      where: { firmId: input.firmId, userId: input.userId },
    });

    if (existingTimer) {
      throw new Error('Timer already running');
    }

    return prisma.activeTimer.create({
      data: {
        id: generatePrefixedId('tmr'),
        firmId: input.firmId,
        userId: input.userId,
        description: input.description,
        clientId: input.clientId,
        taskId: input.taskId,
        startedAt: new Date(),
        status: 'running',
        accumulatedSeconds: 0,
      },
    });
  },

  pauseTimer: async (firmId: string, userId: string): Promise<any> => {
    const timer = await prisma.activeTimer.findFirst({
      where: { firmId, userId, status: 'running' },
    });

    if (!timer) {
      throw new Error('No running timer found');
    }

    const elapsedSeconds = Math.floor(
      (Date.now() - new Date(timer.startedAt).getTime()) / 1000
    );

    return prisma.activeTimer.update({
      where: { id: timer.id },
      data: {
        status: 'paused',
        accumulatedSeconds: timer.accumulatedSeconds + elapsedSeconds,
        pausedAt: new Date(),
      },
    });
  },

  resumeTimer: async (firmId: string, userId: string): Promise<any> => {
    const timer = await prisma.activeTimer.findFirst({
      where: { firmId, userId, status: 'paused' },
    });

    if (!timer) {
      throw new Error('No paused timer found');
    }

    return prisma.activeTimer.update({
      where: { id: timer.id },
      data: {
        status: 'running',
        startedAt: new Date(),
        pausedAt: null,
      },
    });
  },

  stopTimer: async (firmId: string, userId: string): Promise<TimeEntry> => {
    const timer = await prisma.activeTimer.findFirst({
      where: { firmId, userId },
    });

    if (!timer) {
      throw new Error('No active timer found');
    }

    let totalSeconds = timer.accumulatedSeconds;

    if (timer.status === 'running') {
      totalSeconds += Math.floor(
        (Date.now() - new Date(timer.startedAt).getTime()) / 1000
      );
    }

    const durationMinutes = Math.ceil(totalSeconds / 60);

    const entry = await timeService.createEntry({
      firmId,
      userId,
      clientId: timer.clientId || undefined,
      taskId: timer.taskId || undefined,
      description: timer.description || undefined,
      date: new Date(),
      durationMinutes,
    });

    await prisma.activeTimer.delete({ where: { id: timer.id } });

    return entry;
  },

  getTimer: async (firmId: string, userId: string) => {
    return prisma.activeTimer.findFirst({
      where: { firmId, userId },
      include: {
        client: { select: { id: true, name: true } },
        task: { select: { id: true, title: true } },
      },
    });
  },

  updateEntry: async (
    id: string,
    firmId: string,
    updates: Partial<CreateTimeEntryInput>
  ): Promise<TimeEntry> => {
    const entry = await prisma.timeEntry.findFirst({
      where: { id, firmId, billed: false },
    });

    if (!entry) {
      throw new Error('Time entry not found or already billed');
    }

    const rate = updates.hourlyRate ?? entry.hourlyRate;
    const duration = updates.durationMinutes ?? entry.durationMinutes;
    const billable = updates.billable ?? entry.billable;
    const amount = rate && billable ? (duration / 60) * Number(rate) : 0;

    return prisma.timeEntry.update({
      where: { id },
      data: {
        ...updates,
        amount,
      },
    });
  },

  deleteEntry: async (id: string, firmId: string): Promise<void> => {
    const entry = await prisma.timeEntry.findFirst({
      where: { id, firmId, billed: false },
    });

    if (!entry) {
      throw new Error('Time entry not found or already billed');
    }

    await prisma.timeEntry.delete({ where: { id } });
  },

  list: async (
    firmId: string,
    options: {
      userId?: string;
      clientId?: string;
      taskId?: string;
      dateFrom?: Date;
      dateTo?: Date;
      billable?: boolean;
      billed?: boolean;
      page?: number;
      limit?: number;
    }
  ) => {
    const { userId, clientId, taskId, dateFrom, dateTo, billable, billed, page = 1, limit = 50 } = options;

    const where: any = { firmId };

    if (userId) where.userId = userId;
    if (clientId) where.clientId = clientId;
    if (taskId) where.taskId = taskId;
    if (billable !== undefined) where.billable = billable;
    if (billed !== undefined) where.billed = billed;
    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = dateFrom;
      if (dateTo) where.date.lte = dateTo;
    }

    const [data, total] = await Promise.all([
      prisma.timeEntry.findMany({
        where,
        include: {
          client: { select: { id: true, name: true } },
          task: { select: { id: true, title: true } },
          user: {
            include: {
              user: { select: { firstName: true, lastName: true } },
            },
          },
        },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.timeEntry.count({ where }),
    ]);

    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  },

  getSummary: async (
    firmId: string,
    options: { userId?: string; dateFrom?: Date; dateTo?: Date }
  ) => {
    const { userId, dateFrom, dateTo } = options;

    const where: any = { firmId };
    if (userId) where.userId = userId;
    if (dateFrom || dateTo) {
      where.date = {};
      if (dateFrom) where.date.gte = dateFrom;
      if (dateTo) where.date.lte = dateTo;
    }

    const [totals, billableStatus] = await Promise.all([
      prisma.timeEntry.aggregate({
        where,
        _sum: {
          durationMinutes: true,
          amount: true,
        },
      }),
      prisma.timeEntry.groupBy({
        by: ['billable', 'billed'],
        where,
        _sum: {
          durationMinutes: true,
          amount: true,
        },
      }),
    ]);

    const billableMinutes = billableStatus
      .filter((s) => s.billable)
      .reduce((acc, s) => acc + (s._sum.durationMinutes || 0), 0);

    const billedAmount = billableStatus
      .filter((s) => s.billed)
      .reduce((acc, s) => acc + Number(s._sum.amount || 0), 0);

    const unbilledAmount = billableStatus
      .filter((s) => s.billable && !s.billed)
      .reduce((acc, s) => acc + Number(s._sum.amount || 0), 0);

    return {
      totalMinutes: totals._sum.durationMinutes || 0,
      billableMinutes,
      totalAmount: Number(totals._sum.amount || 0),
      billedAmount,
      unbilledAmount,
    };
  },

  getUnbilledByClient: async (firmId: string, clientId: string) => {
    const entries = await prisma.timeEntry.findMany({
      where: {
        firmId,
        clientId,
        billable: true,
        billed: false,
      },
      include: {
        task: { select: { id: true, title: true } },
        user: {
          include: {
            user: { select: { firstName: true, lastName: true } },
          },
        },
      },
      orderBy: { date: 'asc' },
    });

    const totalMinutes = entries.reduce((sum, e) => sum + e.durationMinutes, 0);
    const totalAmount = entries.reduce((sum, e) => sum + Number(e.amount || 0), 0);

    return {
      entries,
      totalMinutes,
      totalAmount,
    };
  },
};
