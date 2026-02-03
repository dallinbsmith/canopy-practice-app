import { PrismaClient } from '@prisma/client';
import { config } from '../../config';

const prisma = new PrismaClient();

interface NLQueryResult {
  answer: string;
  data?: any;
  sql?: string;
  confidence: number;
}

interface EntityMapping {
  entity: string;
  table: string;
  columns: string[];
  relationships: Record<string, string>;
}

const ENTITY_MAPPINGS: EntityMapping[] = [
  {
    entity: 'client',
    table: 'Client',
    columns: ['id', 'name', 'email', 'phone', 'status', 'type'],
    relationships: { invoices: 'Invoice', tasks: 'Task', documents: 'Document' },
  },
  {
    entity: 'invoice',
    table: 'Invoice',
    columns: ['id', 'invoiceNumber', 'total', 'amountDue', 'status', 'dueDate'],
    relationships: { client: 'Client', payments: 'Payment' },
  },
  {
    entity: 'task',
    table: 'Task',
    columns: ['id', 'title', 'status', 'priority', 'dueDate'],
    relationships: { client: 'Client', assignee: 'FirmUser' },
  },
  {
    entity: 'time entry',
    table: 'TimeEntry',
    columns: ['id', 'description', 'durationMinutes', 'amount', 'billable', 'billed'],
    relationships: { client: 'Client', task: 'Task' },
  },
  {
    entity: 'document',
    table: 'Document',
    columns: ['id', 'name', 'category', 'status', 'createdAt'],
    relationships: { client: 'Client', folder: 'Folder' },
  },
];

const QUERY_PATTERNS = [
  { pattern: /total.*invoice.*outstanding|outstanding.*invoice/i, type: 'outstanding_invoices' },
  { pattern: /overdue.*invoice|invoice.*overdue/i, type: 'overdue_invoices' },
  { pattern: /unbilled.*time|time.*unbilled/i, type: 'unbilled_time' },
  { pattern: /task.*due.*today|today.*task/i, type: 'tasks_due_today' },
  { pattern: /client.*most.*invoice|top.*client/i, type: 'top_clients_by_invoices' },
  { pattern: /recent.*document|document.*recent/i, type: 'recent_documents' },
  { pattern: /how many.*client|client.*count/i, type: 'client_count' },
  { pattern: /revenue.*this month|month.*revenue/i, type: 'monthly_revenue' },
];

export const nlqService = {
  processQuery: async (firmId: string, query: string): Promise<NLQueryResult> => {
    const queryLower = query.toLowerCase();

    for (const { pattern, type } of QUERY_PATTERNS) {
      if (pattern.test(queryLower)) {
        return nlqService.executeQueryType(firmId, type);
      }
    }

    if (config.openaiApiKey || config.anthropicApiKey) {
      return nlqService.processWithLLM(firmId, query);
    }

    return {
      answer: "I couldn't understand that query. Try asking about invoices, tasks, clients, or time entries.",
      confidence: 0,
    };
  },

  executeQueryType: async (firmId: string, type: string): Promise<NLQueryResult> => {
    switch (type) {
      case 'outstanding_invoices': {
        const total = await prisma.invoice.aggregate({
          where: {
            firmId,
            status: { in: ['sent', 'viewed', 'partial', 'overdue'] },
          },
          _sum: { amountDue: true },
          _count: true,
        });

        return {
          answer: `You have ${total._count} outstanding invoices totaling $${Number(total._sum.amountDue || 0).toLocaleString()}.`,
          data: { count: total._count, total: Number(total._sum.amountDue || 0) },
          confidence: 0.95,
        };
      }

      case 'overdue_invoices': {
        const overdue = await prisma.invoice.findMany({
          where: {
            firmId,
            status: 'overdue',
          },
          include: {
            client: { select: { name: true } },
          },
          orderBy: { dueDate: 'asc' },
          take: 10,
        });

        const total = overdue.reduce((sum, inv) => sum + Number(inv.amountDue), 0);

        return {
          answer: `You have ${overdue.length} overdue invoices totaling $${total.toLocaleString()}.`,
          data: overdue.map(inv => ({
            invoiceNumber: inv.invoiceNumber,
            client: inv.client.name,
            amount: Number(inv.amountDue),
            dueDate: inv.dueDate,
          })),
          confidence: 0.95,
        };
      }

      case 'unbilled_time': {
        const unbilled = await prisma.timeEntry.aggregate({
          where: {
            firmId,
            billable: true,
            billed: false,
          },
          _sum: { durationMinutes: true, amount: true },
          _count: true,
        });

        const hours = Math.round((unbilled._sum.durationMinutes || 0) / 60 * 10) / 10;
        const amount = Number(unbilled._sum.amount || 0);

        return {
          answer: `You have ${hours} hours of unbilled time worth $${amount.toLocaleString()}.`,
          data: { entries: unbilled._count, hours, amount },
          confidence: 0.95,
        };
      }

      case 'tasks_due_today': {
        const today = new Date();
        const startOfDay = new Date(today.setHours(0, 0, 0, 0));
        const endOfDay = new Date(today.setHours(23, 59, 59, 999));

        const tasks = await prisma.task.findMany({
          where: {
            firmId,
            dueDate: { gte: startOfDay, lte: endOfDay },
            status: { notIn: ['completed', 'cancelled'] },
          },
          include: {
            client: { select: { name: true } },
            assignee: { include: { user: { select: { firstName: true, lastName: true } } } },
          },
        });

        return {
          answer: `You have ${tasks.length} tasks due today.`,
          data: tasks.map(t => ({
            title: t.title,
            client: t.client?.name,
            assignee: t.assignee ? `${t.assignee.user.firstName} ${t.assignee.user.lastName}` : null,
            priority: t.priority,
          })),
          confidence: 0.95,
        };
      }

      case 'top_clients_by_invoices': {
        const topClients = await prisma.invoice.groupBy({
          by: ['clientId'],
          where: { firmId },
          _sum: { total: true },
          _count: true,
          orderBy: { _sum: { total: 'desc' } },
          take: 5,
        });

        const clientDetails = await prisma.client.findMany({
          where: { id: { in: topClients.map(c => c.clientId) } },
        });

        const data = topClients.map(tc => {
          const client = clientDetails.find(c => c.id === tc.clientId);
          return {
            name: client?.name || 'Unknown',
            invoiceCount: tc._count,
            totalBilled: Number(tc._sum.total || 0),
          };
        });

        return {
          answer: `Your top 5 clients by invoice total are: ${data.map(d => d.name).join(', ')}.`,
          data,
          confidence: 0.9,
        };
      }

      case 'recent_documents': {
        const documents = await prisma.document.findMany({
          where: { firmId, status: 'active' },
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            client: { select: { name: true } },
            uploadedBy: { include: { user: { select: { firstName: true, lastName: true } } } },
          },
        });

        return {
          answer: `Here are your 10 most recent documents.`,
          data: documents.map(d => ({
            name: d.name,
            client: d.client?.name,
            uploadedBy: d.uploadedBy ? `${d.uploadedBy.user.firstName} ${d.uploadedBy.user.lastName}` : null,
            date: d.createdAt,
          })),
          confidence: 0.9,
        };
      }

      case 'client_count': {
        const count = await prisma.client.count({
          where: { firmId, status: 'active' },
        });

        return {
          answer: `You have ${count} active clients.`,
          data: { count },
          confidence: 0.95,
        };
      }

      case 'monthly_revenue': {
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);

        const payments = await prisma.payment.aggregate({
          where: {
            firmId,
            paidAt: { gte: startOfMonth },
            status: 'completed',
          },
          _sum: { amount: true },
        });

        return {
          answer: `You've collected $${Number(payments._sum.amount || 0).toLocaleString()} this month.`,
          data: { amount: Number(payments._sum.amount || 0) },
          confidence: 0.95,
        };
      }

      default:
        return {
          answer: "I couldn't process that query.",
          confidence: 0,
        };
    }
  },

  processWithLLM: async (firmId: string, query: string): Promise<NLQueryResult> => {
    const systemPrompt = `You are a helpful assistant for an accounting practice management system.
    You help users query their data about clients, invoices, tasks, time entries, and documents.
    Available entities: ${ENTITY_MAPPINGS.map(e => e.entity).join(', ')}.
    Respond with structured data when possible.`;

    try {
      if (config.anthropicApiKey) {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': config.anthropicApiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: 'claude-3-haiku-20240307',
            max_tokens: 1024,
            system: systemPrompt,
            messages: [{ role: 'user', content: query }],
          }),
        });

        const data = await response.json();
        return {
          answer: data.content[0].text,
          confidence: 0.7,
        };
      }

      return {
        answer: "LLM processing not configured.",
        confidence: 0,
      };
    } catch (error) {
      console.error('LLM query failed:', error);
      return {
        answer: "I encountered an error processing your query.",
        confidence: 0,
      };
    }
  },
};
