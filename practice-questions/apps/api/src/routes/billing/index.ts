import { Router } from 'express';
import { z } from 'zod';
import { NotFoundError, ValidationError } from '@canopy/utils';
import { asyncHandler } from '../../middleware/error.js';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { getFirmId, getUserId } from '../../middleware/tenant.js';
import { prisma } from '../../lib/prisma.js';
import { normalizePaginationParams, createPaginatedResult } from '@canopy/utils';

export const billingRouter: Router = Router();

billingRouter.use(authenticate);

const createInvoiceSchema = z.object({
  clientId: z.string(),
  issueDate: z.string().datetime().optional(),
  dueDate: z.string().datetime().optional(),
  lineItems: z.array(z.object({
    type: z.enum(['time', 'expense', 'fixed', 'discount']),
    description: z.string(),
    quantity: z.number(),
    unitPrice: z.number(),
    taxable: z.boolean().default(true),
    timeEntryIds: z.array(z.string()).optional(),
    serviceDate: z.string().datetime().optional(),
  })),
  taxRate: z.number().optional(),
  discountType: z.enum(['percentage', 'fixed']).optional(),
  discountValue: z.number().optional(),
  notes: z.string().optional(),
  terms: z.string().optional(),
  paymentInstructions: z.string().optional(),
});

const listInvoicesSchema = z.object({
  page: z.coerce.number().optional(),
  pageSize: z.coerce.number().optional(),
  clientId: z.string().optional(),
  status: z.string().optional(),
  dateStart: z.string().optional(),
  dateEnd: z.string().optional(),
  sortBy: z.enum(['invoiceNumber', 'issueDate', 'dueDate', 'total', 'status']).default('issueDate'),
  sortDirection: z.enum(['asc', 'desc']).default('desc'),
});

billingRouter.get(
  '/invoices',
  requirePermission('billing:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const params = listInvoicesSchema.parse(req.query);
    const pagination = normalizePaginationParams(params);

    const where: Record<string, unknown> = {
      firmId,
      deletedAt: null,
    };

    if (params.clientId) {
      where.clientId = params.clientId;
    }

    if (params.status) {
      where.status = { in: params.status.split(',') };
    }

    if (params.dateStart || params.dateEnd) {
      where.issueDate = {};
      if (params.dateStart) {
        (where.issueDate as Record<string, unknown>).gte = new Date(params.dateStart);
      }
      if (params.dateEnd) {
        (where.issueDate as Record<string, unknown>).lte = new Date(params.dateEnd);
      }
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        orderBy: { [params.sortBy]: params.sortDirection },
        skip: (pagination.page - 1) * pagination.pageSize,
        take: pagination.pageSize,
        include: {
          client: {
            select: { id: true, name: true, email: true },
          },
          _count: {
            select: { payments: true },
          },
        },
      }),
      prisma.invoice.count({ where }),
    ]);

    res.json(createPaginatedResult(invoices, total, pagination));
  })
);

billingRouter.get(
  '/invoices/:id',
  requirePermission('billing:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const invoice = await prisma.invoice.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
      include: {
        client: {
          select: { id: true, name: true, email: true, phone: true },
        },
        createdBy: {
          include: {
            user: {
              select: { firstName: true, lastName: true },
            },
          },
        },
        payments: {
          orderBy: { paidAt: 'desc' },
        },
        timeEntries: {
          select: {
            id: true,
            description: true,
            durationMinutes: true,
            date: true,
            amount: true,
          },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundError('Invoice', req.params.id);
    }

    res.json(invoice);
  })
);

billingRouter.post(
  '/invoices',
  requirePermission('billing:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const userId = getUserId(req);
    const data = createInvoiceSchema.parse(req.body);

    const firm = await prisma.firm.findUnique({
      where: { id: firmId },
    });

    if (!firm) {
      throw new NotFoundError('Firm', firmId);
    }

    const invoiceNumber = `${firm.invoicePrefix}${firm.invoiceNextNumber}`;

    const lineItems = data.lineItems.map((item, index) => ({
      id: `li_${Date.now()}_${index}`,
      type: item.type,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      amount: item.quantity * item.unitPrice,
      taxable: item.taxable,
      timeEntryIds: item.timeEntryIds,
      serviceDate: item.serviceDate,
      sortOrder: index,
    }));

    const subtotal = lineItems.reduce((sum, item) => sum + item.amount, 0);

    let discountAmount = 0;
    if (data.discountType && data.discountValue) {
      discountAmount = data.discountType === 'percentage'
        ? subtotal * (data.discountValue / 100)
        : Math.min(data.discountValue, subtotal);
    }

    const taxableAmount = lineItems
      .filter((item) => item.taxable)
      .reduce((sum, item) => sum + item.amount, 0) - discountAmount;

    const taxAmount = data.taxRate ? taxableAmount * data.taxRate : 0;

    const total = subtotal - discountAmount + taxAmount;

    const issueDate = data.issueDate ? new Date(data.issueDate) : new Date();
    const dueDate = data.dueDate
      ? new Date(data.dueDate)
      : new Date(issueDate.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [invoice] = await prisma.$transaction([
      prisma.invoice.create({
        data: {
          firmId,
          clientId: data.clientId,
          invoiceNumber,
          issueDate,
          dueDate,
          lineItems,
          subtotal,
          taxRate: data.taxRate,
          taxAmount,
          discountType: data.discountType,
          discountValue: data.discountValue,
          discountAmount,
          total,
          amountDue: total,
          notes: data.notes,
          terms: data.terms,
          paymentInstructions: data.paymentInstructions,
          createdById: userId,
        },
        include: {
          client: {
            select: { id: true, name: true },
          },
        },
      }),
      prisma.firm.update({
        where: { id: firmId },
        data: { invoiceNextNumber: { increment: 1 } },
      }),
    ]);

    const timeEntryIds = data.lineItems
      .flatMap((item) => item.timeEntryIds || [])
      .filter(Boolean);

    if (timeEntryIds.length > 0) {
      await prisma.timeEntry.updateMany({
        where: { id: { in: timeEntryIds }, firmId },
        data: { invoiceId: invoice.id, billed: true },
      });
    }

    res.status(201).json(invoice);
  })
);

billingRouter.post(
  '/invoices/:id/send',
  requirePermission('billing:write'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const invoice = await prisma.invoice.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
    });

    if (!invoice) {
      throw new NotFoundError('Invoice', req.params.id);
    }

    const updatedInvoice = await prisma.invoice.update({
      where: { id: req.params.id },
      data: {
        status: 'sent',
        sentAt: new Date(),
      },
    });

    res.json(updatedInvoice);
  })
);

billingRouter.post(
  '/invoices/:id/payments',
  requirePermission('payments:process'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { amount, method, transactionId, notes } = req.body;

    const invoice = await prisma.invoice.findFirst({
      where: { id: req.params.id, firmId, deletedAt: null },
    });

    if (!invoice) {
      throw new NotFoundError('Invoice', req.params.id);
    }

    if (amount > Number(invoice.amountDue)) {
      throw new ValidationError('Payment amount exceeds amount due');
    }

    const newAmountPaid = Number(invoice.amountPaid) + amount;
    const newAmountDue = Number(invoice.total) - newAmountPaid;
    const newStatus = newAmountDue <= 0 ? 'paid' : 'partial';

    const [payment] = await prisma.$transaction([
      prisma.payment.create({
        data: {
          firmId,
          invoiceId: invoice.id,
          amount,
          method,
          transactionId,
          notes,
          status: 'succeeded',
          paidAt: new Date(),
        },
      }),
      prisma.invoice.update({
        where: { id: invoice.id },
        data: {
          amountPaid: newAmountPaid,
          amountDue: newAmountDue,
          status: newStatus,
          paidDate: newStatus === 'paid' ? new Date() : null,
        },
      }),
    ]);

    res.status(201).json(payment);
  })
);

billingRouter.get(
  '/ar-summary',
  requirePermission('billing:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);

    const now = new Date();

    const invoices = await prisma.invoice.findMany({
      where: {
        firmId,
        deletedAt: null,
        status: { in: ['sent', 'viewed', 'partial', 'overdue'] },
      },
      select: {
        amountDue: true,
        dueDate: true,
      },
    });

    const buckets = {
      current: { label: 'Current', minDays: -Infinity, maxDays: 0, count: 0, amount: 0 },
      days1to30: { label: '1-30 Days', minDays: 1, maxDays: 30, count: 0, amount: 0 },
      days31to60: { label: '31-60 Days', minDays: 31, maxDays: 60, count: 0, amount: 0 },
      days61to90: { label: '61-90 Days', minDays: 61, maxDays: 90, count: 0, amount: 0 },
      over90: { label: 'Over 90 Days', minDays: 91, maxDays: Infinity, count: 0, amount: 0 },
    };

    for (const invoice of invoices) {
      const daysOverdue = Math.floor(
        (now.getTime() - invoice.dueDate.getTime()) / (1000 * 60 * 60 * 24)
      );
      const amount = Number(invoice.amountDue);

      if (daysOverdue <= 0) {
        buckets.current.count++;
        buckets.current.amount += amount;
      } else if (daysOverdue <= 30) {
        buckets.days1to30.count++;
        buckets.days1to30.amount += amount;
      } else if (daysOverdue <= 60) {
        buckets.days31to60.count++;
        buckets.days31to60.amount += amount;
      } else if (daysOverdue <= 90) {
        buckets.days61to90.count++;
        buckets.days61to90.amount += amount;
      } else {
        buckets.over90.count++;
        buckets.over90.amount += amount;
      }
    }

    const total = Object.values(buckets).reduce((sum, b) => sum + b.amount, 0);

    res.json({ ...buckets, total });
  })
);

billingRouter.get(
  '/unbilled-time',
  requirePermission('billing:read'),
  asyncHandler(async (req, res) => {
    const firmId = getFirmId(req);
    const { clientId } = req.query;

    const where: Record<string, unknown> = {
      firmId,
      deletedAt: null,
      billable: true,
      billed: false,
    };

    if (clientId) {
      where.clientId = clientId;
    }

    const timeEntries = await prisma.timeEntry.findMany({
      where,
      orderBy: { date: 'desc' },
      include: {
        client: {
          select: { id: true, name: true },
        },
        task: {
          select: { id: true, title: true },
        },
        user: {
          include: {
            user: {
              select: { firstName: true, lastName: true },
            },
          },
        },
      },
    });

    const summary = await prisma.timeEntry.aggregate({
      where,
      _sum: { durationMinutes: true, amount: true },
      _count: true,
    });

    res.json({
      entries: timeEntries,
      summary: {
        totalEntries: summary._count,
        totalMinutes: summary._sum.durationMinutes || 0,
        totalAmount: Number(summary._sum.amount) || 0,
      },
    });
  })
);
