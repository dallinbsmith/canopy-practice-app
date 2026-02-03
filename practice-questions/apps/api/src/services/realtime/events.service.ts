import { PrismaClient } from '@prisma/client';
import { generatePrefixedId } from '@canopy/utils';
import { websocketService } from './websocket.service';

const prisma = new PrismaClient();

export type EventType =
  | 'task.created'
  | 'task.updated'
  | 'task.completed'
  | 'task.assigned'
  | 'document.uploaded'
  | 'document.processed'
  | 'document.shared'
  | 'invoice.created'
  | 'invoice.sent'
  | 'invoice.paid'
  | 'invoice.overdue'
  | 'payment.received'
  | 'client.created'
  | 'client.updated'
  | 'comment.added'
  | 'mention';

interface EventPayload {
  firmId: string;
  type: EventType;
  resourceType: string;
  resourceId: string;
  actorId?: string;
  data: Record<string, any>;
  targetUserIds?: string[];
}

export const eventsService = {
  emit: async (payload: EventPayload): Promise<void> => {
    const event = await prisma.activityEvent.create({
      data: {
        id: generatePrefixedId('evt'),
        firmId: payload.firmId,
        type: payload.type,
        resourceType: payload.resourceType,
        resourceId: payload.resourceId,
        actorId: payload.actorId,
        data: payload.data,
        createdAt: new Date(),
      },
    });

    if (payload.targetUserIds && payload.targetUserIds.length > 0) {
      for (const userId of payload.targetUserIds) {
        websocketService.broadcastToUser(userId, {
          type: 'event',
          payload: {
            eventType: payload.type,
            ...payload.data,
          },
        });
      }
    } else {
      websocketService.broadcastToFirm(payload.firmId, {
        type: 'event',
        payload: {
          eventType: payload.type,
          ...payload.data,
        },
      });
    }

    await eventsService.processEventHandlers(payload);
  },

  processEventHandlers: async (payload: EventPayload): Promise<void> => {
    switch (payload.type) {
      case 'task.assigned':
        if (payload.data.assigneeId) {
          await eventsService.createNotification({
            firmId: payload.firmId,
            userId: payload.data.assigneeId,
            type: 'task',
            title: 'New Task Assigned',
            message: `You have been assigned to: ${payload.data.taskTitle}`,
            data: { taskId: payload.resourceId },
          });
        }
        break;

      case 'invoice.paid':
        const firmAdmins = await prisma.firmUser.findMany({
          where: {
            firmId: payload.firmId,
            role: { in: ['owner', 'admin', 'partner'] },
          },
        });

        for (const admin of firmAdmins) {
          await eventsService.createNotification({
            firmId: payload.firmId,
            userId: admin.id,
            type: 'payment',
            title: 'Invoice Paid',
            message: `Invoice ${payload.data.invoiceNumber} has been paid`,
            data: { invoiceId: payload.resourceId },
          });
        }
        break;

      case 'document.uploaded':
        if (payload.data.clientId) {
          const clientTasks = await prisma.task.findMany({
            where: {
              firmId: payload.firmId,
              clientId: payload.data.clientId,
              status: { notIn: ['completed', 'cancelled'] },
              assigneeId: { not: null },
            },
            select: { assigneeId: true },
            distinct: ['assigneeId'],
          });

          for (const task of clientTasks) {
            if (task.assigneeId && task.assigneeId !== payload.actorId) {
              await eventsService.createNotification({
                firmId: payload.firmId,
                userId: task.assigneeId,
                type: 'document',
                title: 'New Document Uploaded',
                message: `${payload.data.uploaderName} uploaded "${payload.data.documentName}"`,
                data: { documentId: payload.resourceId },
              });
            }
          }
        }
        break;

      case 'mention':
        if (payload.data.mentionedUserId) {
          await eventsService.createNotification({
            firmId: payload.firmId,
            userId: payload.data.mentionedUserId,
            type: 'mention',
            title: 'You were mentioned',
            message: payload.data.message,
            data: {
              resourceType: payload.resourceType,
              resourceId: payload.resourceId,
            },
          });
        }
        break;
    }
  },

  createNotification: async (notification: {
    firmId: string;
    userId: string;
    type: string;
    title: string;
    message: string;
    data: Record<string, any>;
  }): Promise<void> => {
    const created = await prisma.notification.create({
      data: {
        id: generatePrefixedId('ntf'),
        firmId: notification.firmId,
        userId: notification.userId,
        type: notification.type as any,
        title: notification.title,
        message: notification.message,
        data: notification.data,
        channel: 'in_app',
        status: 'sent',
        sentAt: new Date(),
      },
    });

    websocketService.notifyNotification(notification.userId, created);
  },

  getActivityFeed: async (
    firmId: string,
    options: {
      resourceType?: string;
      resourceId?: string;
      actorId?: string;
      limit?: number;
      cursor?: string;
    }
  ): Promise<any[]> => {
    const { resourceType, resourceId, actorId, limit = 50, cursor } = options;

    const where: any = { firmId };
    if (resourceType) where.resourceType = resourceType;
    if (resourceId) where.resourceId = resourceId;
    if (actorId) where.actorId = actorId;
    if (cursor) where.id = { lt: cursor };

    return prisma.activityEvent.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        actor: {
          include: {
            user: { select: { firstName: true, lastName: true, avatarUrl: true } },
          },
        },
      },
    });
  },
};
