import { Router } from 'express';
import { z } from 'zod';
import { NotFoundError } from '@canopy/utils';
import { asyncHandler } from '../../middleware/error.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { getFirmId, getUserId } from '../../middleware/tenant.js';
import { prisma } from '../../lib/prisma.js';

export const analyticsRouter: Router = Router();

analyticsRouter.use(authenticate);

analyticsRouter.get(
  '/overview',
  requirePermission('reports:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    const [
      activeClients,
      thisMonthRevenue,
      lastMonthRevenue,
      thisMonthTime,
      openTasks,
      overdueTasks,
      arBalance,
      overdueInvoices,
    ] = await Promise.all([
      prisma.client.count({
        where: { firmId, status: 'active' },
      }),
      prisma.payment.aggregate({
        where: {
          firmId,
          status: 'succeeded',
          paidAt: { gte: startOfMonth },
        },
        _sum: { amount: true },
      }),
      prisma.payment.aggregate({
        where: {
          firmId,
          status: 'succeeded',
          paidAt: { gte: startOfLastMonth, lte: endOfLastMonth },
        },
        _sum: { amount: true },
      }),
      prisma.timeEntry.aggregate({
        where: {
          firmId,
          deletedAt: null,
          date: { gte: startOfMonth },
        },
        _sum: { durationMinutes: true, amount: true },
      }),
      prisma.task.count({
        where: {
          firmId,
          deletedAt: null,
          status: { notIn: ['completed', 'cancelled'] },
        },
      }),
      prisma.task.count({
        where: {
          firmId,
          deletedAt: null,
          status: { notIn: ['completed', 'cancelled'] },
          dueDate: { lt: now },
        },
      }),
      prisma.invoice.aggregate({
        where: {
          firmId,
          deletedAt: null,
          status: { in: ['sent', 'viewed', 'partial', 'overdue'] },
        },
        _sum: { amountDue: true },
      }),
      prisma.invoice.count({
        where: {
          firmId,
          deletedAt: null,
          status: { in: ['sent', 'viewed', 'partial'] },
          dueDate: { lt: now },
        },
      }),
    ]);

    const currentRevenue = Number(thisMonthRevenue._sum.amount) || 0;
    const previousRevenue = Number(lastMonthRevenue._sum.amount) || 0;
    const revenueChange = previousRevenue > 0
      ? ((currentRevenue - previousRevenue) / previousRevenue) * 100
      : 0;

    res.json({
      clients: {
        active: activeClients,
      },
      revenue: {
        thisMonth: currentRevenue,
        lastMonth: previousRevenue,
        change: revenueChange,
      },
      time: {
        thisMonth: {
          minutes: thisMonthTime._sum.durationMinutes || 0,
          amount: Number(thisMonthTime._sum.amount) || 0,
        },
      },
      tasks: {
        open: openTasks,
        overdue: overdueTasks,
      },
      billing: {
        arBalance: Number(arBalance._sum.amountDue) || 0,
        overdueInvoices,
      },
    });
  })
);

analyticsRouter.get(
  '/time-by-client',
  requirePermission('reports:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { dateStart, dateEnd, limit = '10' } = req.query;

    const where: Record<string, unknown> = {
      firmId,
      deletedAt: null,
      clientId: { not: null },
    };

    if (dateStart || dateEnd) {
      where.date = {};
      if (dateStart) {
        (where.date as Record<string, unknown>).gte = new Date(dateStart as string);
      }
      if (dateEnd) {
        (where.date as Record<string, unknown>).lte = new Date(dateEnd as string);
      }
    }

    const result = await prisma.timeEntry.groupBy({
      by: ['clientId'],
      where,
      _sum: { durationMinutes: true, amount: true },
      orderBy: { _sum: { durationMinutes: 'desc' } },
      take: parseInt(limit as string),
    });

    const clientIds = result.map((r) => r.clientId!);
    const clients = await prisma.client.findMany({
      where: { id: { in: clientIds } },
      select: { id: true, name: true },
    });

    const clientMap = new Map(clients.map((c) => [c.id, c]));

    const data = result.map((r) => ({
      client: clientMap.get(r.clientId!),
      totalMinutes: r._sum.durationMinutes || 0,
      totalAmount: Number(r._sum.amount) || 0,
    }));

    res.json(data);
  })
);

analyticsRouter.get(
  '/time-by-user',
  requirePermission('reports:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { dateStart, dateEnd } = req.query;

    const where: Record<string, unknown> = {
      firmId,
      deletedAt: null,
    };

    if (dateStart || dateEnd) {
      where.date = {};
      if (dateStart) {
        (where.date as Record<string, unknown>).gte = new Date(dateStart as string);
      }
      if (dateEnd) {
        (where.date as Record<string, unknown>).lte = new Date(dateEnd as string);
      }
    }

    const result = await prisma.timeEntry.groupBy({
      by: ['userId'],
      where,
      _sum: { durationMinutes: true, amount: true },
      orderBy: { _sum: { durationMinutes: 'desc' } },
    });

    const userIds = result.map((r) => r.userId);
    const firmUsers = await prisma.firmUser.findMany({
      where: { id: { in: userIds } },
      include: {
        user: {
          select: { firstName: true, lastName: true, avatarUrl: true },
        },
      },
    });

    const userMap = new Map(firmUsers.map((u: any) => [u.id, u]));

    const data = result.map((r: any) => {
      const firmUser: any = userMap.get(r.userId);
      return {
        user: firmUser
          ? {
              id: firmUser.id,
              firstName: firmUser.user.firstName,
              lastName: firmUser.user.lastName,
              avatarUrl: firmUser.user.avatarUrl,
            }
          : null,
        totalMinutes: r._sum.durationMinutes || 0,
        totalAmount: Number(r._sum.amount) || 0,
      };
    });

    res.json(data);
  })
);

analyticsRouter.get(
  '/revenue-trend',
  requirePermission('reports:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { months = '12' } = req.query;

    const numMonths = parseInt(months as string);
    const results: Array<{ month: string; invoiced: number; collected: number }> = [];

    for (let i = numMonths - 1; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0);

      const [invoiced, collected] = await Promise.all([
        prisma.invoice.aggregate({
          where: {
            firmId,
            deletedAt: null,
            issueDate: { gte: startOfMonth, lte: endOfMonth },
          },
          _sum: { total: true },
        }),
        prisma.payment.aggregate({
          where: {
            firmId,
            status: 'succeeded',
            paidAt: { gte: startOfMonth, lte: endOfMonth },
          },
          _sum: { amount: true },
        }),
      ]);

      results.push({
        month: startOfMonth.toISOString().slice(0, 7),
        invoiced: Number(invoiced._sum.total) || 0,
        collected: Number(collected._sum.amount) || 0,
      });
    }

    res.json(results);
  })
);

analyticsRouter.get(
  '/task-completion',
  requirePermission('reports:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { days = '30' } = req.query;

    const numDays = parseInt(days as string);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - numDays);

    const [byStatus, byPriority, completedOverTime] = await Promise.all([
      prisma.task.groupBy({
        by: ['status'],
        where: {
          firmId,
          deletedAt: null,
          createdAt: { gte: startDate },
        },
        _count: true,
      }),
      prisma.task.groupBy({
        by: ['priority'],
        where: {
          firmId,
          deletedAt: null,
          status: { notIn: ['completed', 'cancelled'] },
        },
        _count: true,
      }),
      prisma.task.count({
        where: {
          firmId,
          deletedAt: null,
          status: 'completed',
          completedAt: { gte: startDate },
        },
      }),
    ]);

    res.json({
      byStatus: byStatus.reduce((acc, s) => ({ ...acc, [s.status]: s._count }), {}),
      byPriority: byPriority.reduce((acc, p) => ({ ...acc, [p.priority]: p._count }), {}),
      completedInPeriod: completedOverTime,
    });
  })
);

analyticsRouter.get(
  '/dashboards',
  requirePermission('reports:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const dashboards = await prisma.dashboard.findMany({
      where: { firmId },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });

    res.json(dashboards);
  })
);

analyticsRouter.post(
  '/dashboards',
  requirePermission('reports:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);
    const { name, description, layout, widgets, filters, isDefault, isShared } = req.body;

    if (isDefault) {
      await prisma.dashboard.updateMany({
        where: { firmId, isDefault: true },
        data: { isDefault: false },
      });
    }

    const dashboard = await prisma.dashboard.create({
      data: {
        firmId,
        name,
        description,
        layout: layout || {},
        widgets: widgets || [],
        filters: filters || [],
        isDefault: isDefault || false,
        isShared: isShared || false,
        createdById: userId,
      },
    });

    res.status(201).json(dashboard);
  })
);

analyticsRouter.get(
  '/alerts',
  requirePermission('reports:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { active } = req.query;

    const where: Record<string, unknown> = { firmId };

    if (active !== undefined) {
      where.isActive = active === 'true';
    }

    const alerts = await prisma.alert.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        events: {
          orderBy: { triggeredAt: 'desc' },
          take: 5,
        },
      },
    });

    res.json(alerts);
  })
);

analyticsRouter.post(
  '/alerts',
  requirePermission('reports:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);
    const { name, description, type, condition, actions } = req.body;

    const alert = await prisma.alert.create({
      data: {
        firmId,
        name,
        description,
        type,
        condition,
        actions: actions || [],
        createdById: userId,
      },
    });

    res.status(201).json(alert);
  })
);
