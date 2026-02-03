import { PrismaClient } from '@prisma/client';
import { generatePrefixedId } from '@canopy/utils';

const prisma = new PrismaClient();

export interface ReportConfig {
  name: string;
  type: 'clients' | 'invoices' | 'time' | 'tasks' | 'revenue' | 'custom';
  filters: Record<string, any>;
  columns: string[];
  groupBy?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ReportResult {
  columns: string[];
  data: Record<string, any>[];
  summary?: Record<string, any>;
  generatedAt: Date;
}

export const reportsService = {
  generateReport: async (firmId: string, config: ReportConfig): Promise<ReportResult> => {
    switch (config.type) {
      case 'clients':
        return reportsService.generateClientReport(firmId, config);
      case 'invoices':
        return reportsService.generateInvoiceReport(firmId, config);
      case 'time':
        return reportsService.generateTimeReport(firmId, config);
      case 'tasks':
        return reportsService.generateTaskReport(firmId, config);
      case 'revenue':
        return reportsService.generateRevenueReport(firmId, config);
      default:
        throw new Error('Unknown report type');
    }
  },

  generateClientReport: async (firmId: string, config: ReportConfig): Promise<ReportResult> => {
    const where: any = { firmId };

    if (config.filters.status) {
      where.status = config.filters.status;
    }
    if (config.filters.type) {
      where.type = config.filters.type;
    }

    const clients = await prisma.client.findMany({
      where,
      include: {
        _count: {
          select: {
            invoices: true,
            tasks: true,
            documents: true,
          },
        },
      },
      orderBy: config.sortBy ? { [config.sortBy]: config.sortOrder || 'asc' } : undefined,
    });

    const totalBilled = await prisma.invoice.groupBy({
      by: ['clientId'],
      where: { firmId, clientId: { in: clients.map(c => c.id) } },
      _sum: { total: true },
    });

    const billedMap = new Map(totalBilled.map(t => [t.clientId, Number(t._sum.total || 0)]));

    const data = clients.map(client => ({
      id: client.id,
      name: client.name,
      email: client.email,
      type: client.type,
      status: client.status,
      invoiceCount: client._count.invoices,
      taskCount: client._count.tasks,
      documentCount: client._count.documents,
      totalBilled: billedMap.get(client.id) || 0,
      createdAt: client.createdAt,
    }));

    return {
      columns: config.columns,
      data,
      summary: {
        totalClients: clients.length,
        totalBilled: (Array.from(billedMap.values()) as number[]).reduce((a, b) => a + b, 0),
      },
      generatedAt: new Date(),
    };
  },

  generateInvoiceReport: async (firmId: string, config: ReportConfig): Promise<ReportResult> => {
    const where: any = { firmId };

    if (config.filters.status) {
      where.status = { in: config.filters.status.split(',') };
    }
    if (config.filters.dateFrom) {
      where.issueDate = { ...where.issueDate, gte: new Date(config.filters.dateFrom) };
    }
    if (config.filters.dateTo) {
      where.issueDate = { ...where.issueDate, lte: new Date(config.filters.dateTo) };
    }
    if (config.filters.clientId) {
      where.clientId = config.filters.clientId;
    }

    const invoices = await prisma.invoice.findMany({
      where,
      include: {
        client: { select: { id: true, name: true } },
      },
      orderBy: config.sortBy ? { [config.sortBy]: config.sortOrder || 'desc' } : { issueDate: 'desc' },
    });

    const data = invoices.map(inv => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      clientName: inv.client.name,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      status: inv.status,
      subtotal: Number(inv.subtotal),
      tax: Number(inv.taxAmount),
      total: Number(inv.total),
      amountPaid: Number(inv.amountPaid),
      amountDue: Number(inv.amountDue),
    }));

    return {
      columns: config.columns,
      data,
      summary: {
        totalInvoices: invoices.length,
        totalAmount: data.reduce((sum, inv) => sum + inv.total, 0),
        totalPaid: data.reduce((sum, inv) => sum + inv.amountPaid, 0),
        totalDue: data.reduce((sum, inv) => sum + inv.amountDue, 0),
      },
      generatedAt: new Date(),
    };
  },

  generateTimeReport: async (firmId: string, config: ReportConfig): Promise<ReportResult> => {
    const where: any = { firmId };

    if (config.filters.dateFrom) {
      where.date = { ...where.date, gte: new Date(config.filters.dateFrom) };
    }
    if (config.filters.dateTo) {
      where.date = { ...where.date, lte: new Date(config.filters.dateTo) };
    }
    if (config.filters.clientId) {
      where.clientId = config.filters.clientId;
    }
    if (config.filters.userId) {
      where.userId = config.filters.userId;
    }
    if (config.filters.billable !== undefined) {
      where.billable = config.filters.billable;
    }

    const entries = await prisma.timeEntry.findMany({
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
      orderBy: { date: 'desc' },
    });

    const data = entries.map(entry => ({
      id: entry.id,
      date: entry.date,
      description: entry.description,
      clientName: entry.client?.name,
      taskTitle: entry.task?.title,
      userName: entry.user ? `${entry.user.user.firstName} ${entry.user.user.lastName}` : null,
      durationMinutes: entry.durationMinutes,
      hourlyRate: Number(entry.hourlyRate),
      amount: Number(entry.amount),
      billable: entry.billable,
      billed: entry.billed,
    }));

    const totalMinutes = data.reduce((sum, e) => sum + e.durationMinutes, 0);
    const billableMinutes = data.filter(e => e.billable).reduce((sum, e) => sum + e.durationMinutes, 0);
    const totalAmount = data.reduce((sum, e) => sum + e.amount, 0);

    return {
      columns: config.columns,
      data,
      summary: {
        totalEntries: entries.length,
        totalHours: Math.round(totalMinutes / 60 * 10) / 10,
        billableHours: Math.round(billableMinutes / 60 * 10) / 10,
        totalAmount,
      },
      generatedAt: new Date(),
    };
  },

  generateTaskReport: async (firmId: string, config: ReportConfig): Promise<ReportResult> => {
    const where: any = { firmId };

    if (config.filters.status) {
      where.status = { in: config.filters.status.split(',') };
    }
    if (config.filters.clientId) {
      where.clientId = config.filters.clientId;
    }
    if (config.filters.assigneeId) {
      where.assigneeId = config.filters.assigneeId;
    }
    if (config.filters.dueDateFrom) {
      where.dueDate = { ...where.dueDate, gte: new Date(config.filters.dueDateFrom) };
    }
    if (config.filters.dueDateTo) {
      where.dueDate = { ...where.dueDate, lte: new Date(config.filters.dueDateTo) };
    }

    const tasks = await prisma.task.findMany({
      where,
      include: {
        client: { select: { id: true, name: true } },
        assignee: {
          include: {
            user: { select: { firstName: true, lastName: true } },
          },
        },
      },
      orderBy: config.sortBy ? { [config.sortBy]: config.sortOrder || 'asc' } : { dueDate: 'asc' },
    });

    const data = tasks.map(task => ({
      id: task.id,
      title: task.title,
      clientName: task.client?.name,
      assigneeName: task.assignee ? `${task.assignee.user.firstName} ${task.assignee.user.lastName}` : null,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate,
      createdAt: task.createdAt,
      completedAt: task.completedAt,
    }));

    const statusCounts = data.reduce((acc: Record<string, number>, task) => {
      acc[task.status] = (acc[task.status] || 0) + 1;
      return acc;
    }, {});

    return {
      columns: config.columns,
      data,
      summary: {
        totalTasks: tasks.length,
        byStatus: statusCounts,
      },
      generatedAt: new Date(),
    };
  },

  generateRevenueReport: async (firmId: string, config: ReportConfig): Promise<ReportResult> => {
    const dateFrom = config.filters.dateFrom ? new Date(config.filters.dateFrom) : new Date(new Date().getFullYear(), 0, 1);
    const dateTo = config.filters.dateTo ? new Date(config.filters.dateTo) : new Date();

    const payments = await prisma.payment.findMany({
      where: {
        firmId,
        paidAt: { gte: dateFrom, lte: dateTo },
        status: 'completed',
      },
      include: {
        invoice: {
          include: {
            client: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { paidAt: 'desc' },
    });

    const data = payments.map(payment => ({
      id: payment.id,
      date: payment.paidAt,
      invoiceNumber: payment.invoice.invoiceNumber,
      clientName: payment.invoice.client.name,
      method: payment.method,
      amount: Number(payment.amount),
    }));

    const byMonth: Record<string, number> = {};
    for (const payment of data) {
      const month = payment.date.toISOString().slice(0, 7);
      byMonth[month] = (byMonth[month] || 0) + payment.amount;
    }

    return {
      columns: config.columns,
      data,
      summary: {
        totalRevenue: data.reduce((sum, p) => sum + p.amount, 0),
        paymentCount: payments.length,
        byMonth,
      },
      generatedAt: new Date(),
    };
  },

  saveReport: async (
    firmId: string,
    userId: string,
    name: string,
    config: ReportConfig
  ): Promise<any> => {
    return prisma.savedReport.create({
      data: {
        id: generatePrefixedId('rpt'),
        firmId,
        createdById: userId,
        name,
        type: config.type,
        config: config as any,
      },
    });
  },

  listSavedReports: async (firmId: string): Promise<any[]> => {
    return prisma.savedReport.findMany({
      where: { firmId },
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: {
          include: {
            user: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });
  },

  scheduleReport: async (
    reportId: string,
    schedule: { frequency: string; recipients: string[]; nextRunAt: Date }
  ): Promise<any> => {
    return prisma.reportSchedule.create({
      data: {
        id: generatePrefixedId('rsc'),
        reportId,
        frequency: schedule.frequency,
        recipients: schedule.recipients,
        nextRunAt: schedule.nextRunAt,
        isActive: true,
      },
    });
  },
};
