import { PrismaClient } from '@prisma/client';
import { generatePrefixedId, ID_PREFIXES } from '@canopy/utils';

const prisma = new PrismaClient();

type InvoiceStatus = 'draft' | 'sent' | 'viewed' | 'partial' | 'paid' | 'overdue' | 'void' | 'written_off';
type PaymentMethodType = 'credit_card' | 'ach' | 'check' | 'cash' | 'wire' | 'other';
type Invoice = any;

export interface CreateInvoiceInput {
  firmId: string;
  clientId: string;
  issueDate?: Date;
  dueDate?: Date;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    timeEntryIds?: string[];
  }>;
  notes?: string;
  taxRate?: number;
  discountPercent?: number;
  discountAmount?: number;
}

export interface RecordPaymentInput {
  invoiceId: string;
  amount: number;
  method: PaymentMethodType;
  reference?: string;
  paidAt?: Date;
  notes?: string;
}

export const invoiceService = {
  create: async (input: CreateInvoiceInput): Promise<Invoice> => {
    const firm = await prisma.firm.findUnique({
      where: { id: input.firmId },
      select: { settings: true },
    });

    const prefix = (firm?.settings as any)?.invoicePrefix || 'INV';
    const lastInvoice = await prisma.invoice.findFirst({
      where: { firmId: input.firmId },
      orderBy: { invoiceNumber: 'desc' },
    });

    const nextNumber = lastInvoice
      ? parseInt(lastInvoice.invoiceNumber.replace(/\D/g, ''), 10) + 1
      : 1001;
    const invoiceNumber = `${prefix}-${String(nextNumber).padStart(5, '0')}`;

    const subtotal = input.lineItems.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0
    );

    let discountAmount = input.discountAmount || 0;
    if (input.discountPercent) {
      discountAmount = subtotal * (input.discountPercent / 100);
    }

    const taxableAmount = subtotal - discountAmount;
    const taxAmount = input.taxRate ? taxableAmount * (input.taxRate / 100) : 0;
    const total = taxableAmount + taxAmount;

    const invoice = await prisma.invoice.create({
      data: {
        id: generatePrefixedId(ID_PREFIXES.invoice),
        firmId: input.firmId,
        clientId: input.clientId,
        invoiceNumber,
        status: 'draft',
        issueDate: input.issueDate || new Date(),
        dueDate: input.dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        subtotal,
        taxRate: input.taxRate,
        taxAmount,
        discountPercent: input.discountPercent,
        discountAmount,
        total,
        amountPaid: 0,
        amountDue: total,
        notes: input.notes,
        lineItems: {
          create: input.lineItems.map((item, index) => ({
            id: generatePrefixedId('ili'),
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            amount: item.quantity * item.unitPrice,
            order: index,
          })),
        },
      },
      include: {
        lineItems: true,
        client: true,
      },
    });

    const timeEntryIds = input.lineItems.flatMap((item) => item.timeEntryIds || []);
    if (timeEntryIds.length > 0) {
      await prisma.timeEntry.updateMany({
        where: { id: { in: timeEntryIds } },
        data: { invoiceId: invoice.id, billed: true },
      });
    }

    return invoice;
  },

  createFromTimeEntries: async (
    firmId: string,
    clientId: string,
    options?: { groupBy?: 'task' | 'date' | 'none'; notes?: string; dueDate?: Date }
  ): Promise<Invoice> => {
    const entries = await prisma.timeEntry.findMany({
      where: {
        firmId,
        clientId,
        billable: true,
        billed: false,
      },
      include: {
        task: true,
        user: { include: { user: true } },
      },
      orderBy: { date: 'asc' },
    });

    if (entries.length === 0) {
      throw new Error('No unbilled time entries found');
    }

    let lineItems: CreateInvoiceInput['lineItems'] = [];
    const groupBy = options?.groupBy || 'task';

    if (groupBy === 'task') {
      const grouped = new Map<string, typeof entries>();
      for (const entry of entries) {
        const key = entry.taskId || 'no-task';
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key)!.push(entry);
      }

      for (const [taskId, taskEntries] of grouped) {
        const totalMinutes = taskEntries.reduce((sum, e) => sum + e.durationMinutes, 0);
        const avgRate =
          taskEntries.reduce((sum, e) => sum + Number(e.hourlyRate || 0), 0) / taskEntries.length;
        const taskTitle = taskEntries[0]?.task?.title || 'General Services';

        lineItems.push({
          description: taskTitle,
          quantity: Number((totalMinutes / 60).toFixed(2)),
          unitPrice: avgRate,
          timeEntryIds: taskEntries.map((e) => e.id),
        });
      }
    } else if (groupBy === 'date') {
      const grouped = new Map<string, typeof entries>();
      for (const entry of entries) {
        const key = entry.date.toISOString().split('T')[0];
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key)!.push(entry);
      }

      for (const [date, dateEntries] of grouped) {
        const totalMinutes = dateEntries.reduce((sum, e) => sum + e.durationMinutes, 0);
        const avgRate =
          dateEntries.reduce((sum, e) => sum + Number(e.hourlyRate || 0), 0) / dateEntries.length;

        lineItems.push({
          description: `Services - ${new Date(date).toLocaleDateString()}`,
          quantity: Number((totalMinutes / 60).toFixed(2)),
          unitPrice: avgRate,
          timeEntryIds: dateEntries.map((e) => e.id),
        });
      }
    } else {
      for (const entry of entries) {
        lineItems.push({
          description: entry.description || 'Professional Services',
          quantity: Number((entry.durationMinutes / 60).toFixed(2)),
          unitPrice: Number(entry.hourlyRate || 0),
          timeEntryIds: [entry.id],
        });
      }
    }

    return invoiceService.create({
      firmId,
      clientId,
      lineItems,
      notes: options?.notes,
      dueDate: options?.dueDate,
    });
  },

  send: async (invoiceId: string, firmId: string): Promise<Invoice> => {
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, firmId },
      include: { client: true },
    });

    if (!invoice) {
      throw new Error('Invoice not found');
    }

    if (invoice.status !== 'draft') {
      throw new Error('Only draft invoices can be sent');
    }

    const updated = await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: 'sent',
        sentAt: new Date(),
      },
    });

    // In production, send email to client here
    console.log(`[EMAIL] Send invoice ${invoice.invoiceNumber} to ${invoice.client.email}`);

    return updated;
  },

  recordPayment: async (input: RecordPaymentInput): Promise<Invoice> => {
    const invoice = await prisma.invoice.findUnique({
      where: { id: input.invoiceId },
    });

    if (!invoice) {
      throw new Error('Invoice not found');
    }

    if (['paid', 'void'].includes(invoice.status)) {
      throw new Error('Cannot record payment for this invoice');
    }

    if (input.amount > Number(invoice.amountDue)) {
      throw new Error('Payment amount exceeds amount due');
    }

    await prisma.payment.create({
      data: {
        id: generatePrefixedId(ID_PREFIXES.payment),
        firmId: invoice.firmId,
        invoiceId: invoice.id,
        amount: input.amount,
        method: input.method,
        reference: input.reference,
        paidAt: input.paidAt || new Date(),
        notes: input.notes,
        status: 'completed',
      },
    });

    const newAmountPaid = Number(invoice.amountPaid) + input.amount;
    const newAmountDue = Number(invoice.total) - newAmountPaid;
    let newStatus: InvoiceStatus = invoice.status;

    if (newAmountDue <= 0) {
      newStatus = 'paid';
    } else if (newAmountPaid > 0 && invoice.status !== 'partial') {
      newStatus = 'partial';
    }

    return prisma.invoice.update({
      where: { id: input.invoiceId },
      data: {
        amountPaid: newAmountPaid,
        amountDue: newAmountDue,
        status: newStatus,
        paidDate: newStatus === 'paid' ? new Date() : null,
      },
      include: {
        payments: true,
        client: true,
      },
    });
  },

  void: async (invoiceId: string, firmId: string): Promise<Invoice> => {
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, firmId },
    });

    if (!invoice) {
      throw new Error('Invoice not found');
    }

    if (invoice.status === 'paid') {
      throw new Error('Cannot void a paid invoice');
    }

    await prisma.timeEntry.updateMany({
      where: { invoiceId },
      data: { invoiceId: null, billed: false },
    });

    return prisma.invoice.update({
      where: { id: invoiceId },
      data: { status: 'void' },
    });
  },

  getById: async (id: string, firmId: string) => {
    return prisma.invoice.findFirst({
      where: { id, firmId },
      include: {
        client: true,
        lineItems: { orderBy: { order: 'asc' } },
        payments: { orderBy: { paidAt: 'desc' } },
        timeEntries: {
          include: {
            task: { select: { id: true, title: true } },
          },
        },
      },
    });
  },

  list: async (
    firmId: string,
    options: {
      clientId?: string;
      status?: InvoiceStatus | InvoiceStatus[];
      dueBefore?: Date;
      dueAfter?: Date;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) => {
    const { clientId, status, dueBefore, dueAfter, search, page = 1, limit = 50 } = options;

    const where: any = { firmId };

    if (clientId) where.clientId = clientId;
    if (status) where.status = Array.isArray(status) ? { in: status } : status;
    if (dueBefore || dueAfter) {
      where.dueDate = {};
      if (dueBefore) where.dueDate.lte = dueBefore;
      if (dueAfter) where.dueDate.gte = dueAfter;
    }
    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: 'insensitive' } },
        { client: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [data, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        include: {
          client: { select: { id: true, name: true, email: true } },
        },
        orderBy: [{ issueDate: 'desc' }, { invoiceNumber: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.invoice.count({ where }),
    ]);

    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  },

  getARSummary: async (firmId: string) => {
    const today = new Date();
    const day30 = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    const day60 = new Date(today.getTime() - 60 * 24 * 60 * 60 * 1000);
    const day90 = new Date(today.getTime() - 90 * 24 * 60 * 60 * 1000);

    const outstandingInvoices = await prisma.invoice.findMany({
      where: {
        firmId,
        status: { in: ['sent', 'viewed', 'partial', 'overdue'] },
        amountDue: { gt: 0 },
      },
    });

    const buckets = {
      current: { amount: 0, count: 0 },
      days1to30: { amount: 0, count: 0 },
      days31to60: { amount: 0, count: 0 },
      days61to90: { amount: 0, count: 0 },
      over90: { amount: 0, count: 0 },
    };

    for (const invoice of outstandingInvoices) {
      const dueDate = new Date(invoice.dueDate);
      const amount = Number(invoice.amountDue);

      if (dueDate >= today) {
        buckets.current.amount += amount;
        buckets.current.count++;
      } else if (dueDate >= day30) {
        buckets.days1to30.amount += amount;
        buckets.days1to30.count++;
      } else if (dueDate >= day60) {
        buckets.days31to60.amount += amount;
        buckets.days31to60.count++;
      } else if (dueDate >= day90) {
        buckets.days61to90.amount += amount;
        buckets.days61to90.count++;
      } else {
        buckets.over90.amount += amount;
        buckets.over90.count++;
      }
    }

    const totalOutstanding = Object.values(buckets).reduce((sum, b) => sum + b.amount, 0);

    return {
      ...buckets,
      totalOutstanding,
      invoiceCount: outstandingInvoices.length,
    };
  },

  markOverdue: async (): Promise<number> => {
    const result = await prisma.invoice.updateMany({
      where: {
        status: { in: ['sent', 'viewed', 'partial'] },
        dueDate: { lt: new Date() },
        amountDue: { gt: 0 },
      },
      data: { status: 'overdue' },
    });

    return result.count;
  },
};
