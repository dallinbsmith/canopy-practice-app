import { PrismaClient } from '@prisma/client';
import { generatePrefixedId } from '@canopy/utils';

const prisma = new PrismaClient();

type NotificationType = 'task' | 'document' | 'invoice' | 'payment' | 'mention' | 'system' | 'reminder';
type NotificationChannel = 'email' | 'push' | 'in_app';

export interface CreateNotificationInput {
  firmId: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  channel?: NotificationChannel;
  scheduledFor?: Date;
}

export interface NotificationPreferences {
  email: boolean;
  push: boolean;
  inApp: boolean;
  types: Record<string, { email: boolean; push: boolean; inApp: boolean }>;
}

export const notificationService = {
  create: async (input: CreateNotificationInput) => {
    const notification = await prisma.notification.create({
      data: {
        id: generatePrefixedId('ntf'),
        firmId: input.firmId,
        userId: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        data: input.data || {},
        channel: input.channel || 'in_app',
        status: input.scheduledFor ? 'pending' : 'sent',
        scheduledFor: input.scheduledFor,
        sentAt: input.scheduledFor ? null : new Date(),
      },
    });

    if (!input.scheduledFor) {
      await notificationService.deliver(notification.id);
    }

    return notification;
  },

  createBulk: async (inputs: CreateNotificationInput[]) => {
    const notifications = await prisma.notification.createMany({
      data: inputs.map((input) => ({
        id: generatePrefixedId('ntf'),
        firmId: input.firmId,
        userId: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        data: input.data || {},
        channel: input.channel || 'in_app',
        status: input.scheduledFor ? 'pending' : 'sent',
        scheduledFor: input.scheduledFor,
        sentAt: input.scheduledFor ? null : new Date(),
      })),
    });

    return notifications;
  },

  deliver: async (notificationId: string): Promise<void> => {
    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
      include: {
        user: {
          include: {
            user: true,
          },
        },
      },
    });

    if (!notification) return;

    const prefs = await notificationService.getPreferences(notification.userId);

    if (prefs.inApp) {
      // In-app is always created, nothing extra to do
    }

    if (prefs.email && notification.user?.user?.email) {
      await notificationService.sendEmail(
        notification.user.user.email,
        notification.title,
        notification.message
      );
    }

    if (prefs.push) {
      await notificationService.sendPush(notification.userId, notification.title, notification.message);
    }

    await prisma.notification.update({
      where: { id: notificationId },
      data: { status: 'sent', sentAt: new Date() },
    });
  },

  sendEmail: async (to: string, subject: string, body: string): Promise<void> => {
    // In production, integrate with email service (SendGrid, SES, etc.)
    console.log(`[EMAIL] To: ${to}, Subject: ${subject}`);
  },

  sendPush: async (userId: string, title: string, body: string): Promise<void> => {
    // In production, integrate with push service (Firebase, OneSignal, etc.)
    console.log(`[PUSH] User: ${userId}, Title: ${title}`);
  },

  getPreferences: async (userId: string): Promise<NotificationPreferences> => {
    const user = await prisma.firmUser.findUnique({
      where: { id: userId },
      select: { notificationPreferences: true },
    });

    const defaults: NotificationPreferences = {
      email: true,
      push: true,
      inApp: true,
      types: {
        task: { email: true, push: true, inApp: true },
        document: { email: false, push: false, inApp: true },
        invoice: { email: true, push: true, inApp: true },
        payment: { email: true, push: true, inApp: true },
        client: { email: false, push: false, inApp: true },
        system: { email: true, push: false, inApp: true },
        reminder: { email: true, push: true, inApp: true },
        mention: { email: true, push: true, inApp: true },
      },
    };

    return { ...defaults, ...(user?.notificationPreferences as any) };
  },

  updatePreferences: async (userId: string, preferences: Partial<NotificationPreferences>) => {
    return prisma.firmUser.update({
      where: { id: userId },
      data: { notificationPreferences: preferences as any },
    });
  },

  markAsRead: async (notificationId: string, userId: string): Promise<void> => {
    await prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { readAt: new Date() },
    });
  },

  markAllAsRead: async (userId: string): Promise<void> => {
    await prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
  },

  list: async (
    userId: string,
    options: {
      unreadOnly?: boolean;
      type?: NotificationType;
      page?: number;
      limit?: number;
    }
  ) => {
    const { unreadOnly, type, page = 1, limit = 50 } = options;

    const where: any = { userId, status: 'sent' };
    if (unreadOnly) where.readAt = null;
    if (type) where.type = type;

    const [data, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId, readAt: null, status: 'sent' } }),
    ]);

    return {
      data,
      unreadCount,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  },

  delete: async (notificationId: string, userId: string): Promise<void> => {
    await prisma.notification.deleteMany({
      where: { id: notificationId, userId },
    });
  },

  processScheduled: async (): Promise<number> => {
    const scheduled = await prisma.notification.findMany({
      where: {
        status: 'pending',
        scheduledFor: { lte: new Date() },
      },
    });

    for (const notification of scheduled) {
      await notificationService.deliver(notification.id);
    }

    return scheduled.length;
  },

  notifyTaskAssignment: async (task: any, assigneeId: string): Promise<void> => {
    await notificationService.create({
      firmId: task.firmId,
      userId: assigneeId,
      type: 'task',
      title: 'New Task Assigned',
      message: `You have been assigned to: ${task.title}`,
      data: { taskId: task.id },
    });
  },

  notifyTaskDueSoon: async (task: any): Promise<void> => {
    if (!task.assigneeId) return;

    await notificationService.create({
      firmId: task.firmId,
      userId: task.assigneeId,
      type: 'reminder',
      title: 'Task Due Soon',
      message: `Task "${task.title}" is due ${task.dueDate}`,
      data: { taskId: task.id },
    });
  },

  notifyInvoicePaid: async (invoice: any): Promise<void> => {
    const firmUsers = await prisma.firmUser.findMany({
      where: {
        firmId: invoice.firmId,
        role: { in: ['owner', 'admin', 'partner'] },
      },
    });

    await notificationService.createBulk(
      firmUsers.map((user) => ({
        firmId: invoice.firmId,
        userId: user.id,
        type: 'payment' as NotificationType,
        title: 'Invoice Paid',
        message: `Invoice ${invoice.invoiceNumber} has been paid`,
        data: { invoiceId: invoice.id },
      }))
    );
  },

  notifyDocumentUploaded: async (document: any, uploaderName: string): Promise<void> => {
    if (!document.clientId) return;

    const clientOwners = await prisma.task.findMany({
      where: {
        firmId: document.firmId,
        clientId: document.clientId,
        assigneeId: { not: null },
      },
      select: { assigneeId: true },
      distinct: ['assigneeId'],
    });

    for (const owner of clientOwners) {
      if (owner.assigneeId) {
        await notificationService.create({
          firmId: document.firmId,
          userId: owner.assigneeId,
          type: 'document',
          title: 'New Document Uploaded',
          message: `${uploaderName} uploaded "${document.name}"`,
          data: { documentId: document.id },
        });
      }
    }
  },
};
