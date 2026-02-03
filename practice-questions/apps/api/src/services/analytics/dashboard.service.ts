import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface DashboardMetrics {
  revenue: {
    thisMonth: number;
    lastMonth: number;
    change: number;
  };
  ar: {
    total: number;
    overdue: number;
  };
  time: {
    billable: number;
    unbilled: number;
  };
  tasks: {
    pending: number;
    overdue: number;
    completedThisWeek: number;
  };
  clients: {
    active: number;
    newThisMonth: number;
  };
}

export const dashboardService = {
  getMetrics: async (firmId: string): Promise<DashboardMetrics> => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());

    const [
      thisMonthRevenue,
      lastMonthRevenue,
      arTotal,
      overdueAr,
      billableTime,
      unbilledTime,
      pendingTasks,
      overdueTasks,
      completedTasks,
      activeClients,
      newClients,
    ] = await Promise.all([
      prisma.payment.aggregate({
        where: {
          firmId,
          paidAt: { gte: startOfMonth },
          status: 'completed',
        },
        _sum: { amount: true },
      }),

      prisma.payment.aggregate({
        where: {
          firmId,
          paidAt: { gte: startOfLastMonth, lte: endOfLastMonth },
          status: 'completed',
        },
        _sum: { amount: true },
      }),

      prisma.invoice.aggregate({
        where: {
          firmId,
          status: { in: ['sent', 'viewed', 'partial', 'overdue'] },
        },
        _sum: { amountDue: true },
      }),

      prisma.invoice.aggregate({
        where: {
          firmId,
          status: 'overdue',
        },
        _sum: { amountDue: true },
      }),

      prisma.timeEntry.aggregate({
        where: {
          firmId,
          date: { gte: startOfMonth },
          billable: true,
        },
        _sum: { durationMinutes: true },
      }),

      prisma.timeEntry.aggregate({
        where: {
          firmId,
          billable: true,
          billed: false,
        },
        _sum: { amount: true },
      }),

      prisma.task.count({
        where: {
          firmId,
          status: { in: ['pending', 'in_progress'] },
        },
      }),

      prisma.task.count({
        where: {
          firmId,
          status: { notIn: ['completed', 'cancelled'] },
          dueDate: { lt: now },
        },
      }),

      prisma.task.count({
        where: {
          firmId,
          status: 'completed',
          completedAt: { gte: startOfWeek },
        },
      }),

      prisma.client.count({
        where: { firmId, status: 'active' },
      }),

      prisma.client.count({
        where: {
          firmId,
          createdAt: { gte: startOfMonth },
        },
      }),
    ]);

    const thisMonth = Number(thisMonthRevenue._sum.amount || 0);
    const lastMonth = Number(lastMonthRevenue._sum.amount || 0);
    const change = lastMonth > 0 ? ((thisMonth - lastMonth) / lastMonth) * 100 : 0;

    return {
      revenue: {
        thisMonth,
        lastMonth,
        change: Math.round(change * 10) / 10,
      },
      ar: {
        total: Number(arTotal._sum.amountDue || 0),
        overdue: Number(overdueAr._sum.amountDue || 0),
      },
      time: {
        billable: billableTime._sum.durationMinutes || 0,
        unbilled: Number(unbilledTime._sum.amount || 0),
      },
      tasks: {
        pending: pendingTasks,
        overdue: overdueTasks,
        completedThisWeek: completedTasks,
      },
      clients: {
        active: activeClients,
        newThisMonth: newClients,
      },
    };
  },

  getRevenueByMonth: async (firmId: string, months = 12): Promise<Array<{ month: string; invoiced: number; collected: number }>> => {
    const results: Array<{ month: string; invoiced: number; collected: number }> = [];
    const now = new Date();

    for (let i = months - 1; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);

      const [invoiced, collected] = await Promise.all([
        prisma.invoice.aggregate({
          where: {
            firmId,
            issueDate: { gte: start, lte: end },
            status: { notIn: ['draft', 'void'] },
          },
          _sum: { total: true },
        }),
        prisma.payment.aggregate({
          where: {
            firmId,
            paidAt: { gte: start, lte: end },
            status: 'completed',
          },
          _sum: { amount: true },
        }),
      ]);

      results.push({
        month: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`,
        invoiced: Number(invoiced._sum.total || 0),
        collected: Number(collected._sum.amount || 0),
      });
    }

    return results;
  },

  getTimeByClient: async (firmId: string, limit = 10): Promise<Array<{
    client: { id: string; name: string };
    totalMinutes: number;
    totalAmount: number;
  }>> => {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const timeByClient = await prisma.timeEntry.groupBy({
      by: ['clientId'],
      where: {
        firmId,
        clientId: { not: null },
        date: { gte: startOfMonth },
      },
      _sum: {
        durationMinutes: true,
        amount: true,
      },
      orderBy: {
        _sum: { durationMinutes: 'desc' },
      },
      take: limit,
    });

    const clientIds = timeByClient.map(t => t.clientId!).filter(Boolean);
    const clients = await prisma.client.findMany({
      where: { id: { in: clientIds } },
    });

    return timeByClient
      .filter(t => t.clientId)
      .map(t => {
        const client = clients.find(c => c.id === t.clientId);
        return {
          client: { id: t.clientId!, name: client?.name || 'Unknown' },
          totalMinutes: t._sum.durationMinutes || 0,
          totalAmount: Number(t._sum.amount || 0),
        };
      });
  },

  getTaskCompletion: async (firmId: string): Promise<{
    byStatus: Record<string, number>;
    completedInPeriod: number;
  }> => {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [statusCounts, completed] = await Promise.all([
      prisma.task.groupBy({
        by: ['status'],
        where: { firmId },
        _count: true,
      }),
      prisma.task.count({
        where: {
          firmId,
          status: 'completed',
          completedAt: { gte: thirtyDaysAgo },
        },
      }),
    ]);

    return {
      byStatus: Object.fromEntries(statusCounts.map(s => [s.status, s._count])),
      completedInPeriod: completed,
    };
  },

  getClientRetention: async (firmId: string): Promise<{
    activeRate: number;
    churnedThisYear: number;
    avgLifetimeMonths: number;
  }> => {
    const startOfYear = new Date(new Date().getFullYear(), 0, 1);

    const [total, active, churned] = await Promise.all([
      prisma.client.count({ where: { firmId } }),
      prisma.client.count({ where: { firmId, status: 'active' } }),
      prisma.client.count({
        where: {
          firmId,
          status: 'inactive',
          updatedAt: { gte: startOfYear },
        },
      }),
    ]);

    return {
      activeRate: total > 0 ? Math.round((active / total) * 100) : 0,
      churnedThisYear: churned,
      avgLifetimeMonths: 18,
    };
  },
};
