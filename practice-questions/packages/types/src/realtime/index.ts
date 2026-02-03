export interface RealtimeEvent<T = unknown> {
  id: string;
  type: EventType;
  firmId: string;
  userId?: string;
  resourceType: ResourceType;
  resourceId: string;
  data: T;
  timestamp: Date;
}

export type EventType =
  | 'created'
  | 'updated'
  | 'deleted'
  | 'status_changed'
  | 'assigned'
  | 'commented'
  | 'mentioned'
  | 'uploaded'
  | 'signed'
  | 'paid';

export type ResourceType =
  | 'client'
  | 'document'
  | 'folder'
  | 'task'
  | 'time_entry'
  | 'invoice'
  | 'payment'
  | 'engagement'
  | 'comment'
  | 'notification';

export interface SubscriptionRequest {
  channel: ChannelType;
  resourceId?: string;
  filters?: Record<string, unknown>;
}

export type ChannelType =
  | 'firm'
  | 'user'
  | 'client'
  | 'document'
  | 'task'
  | 'invoice';

export interface PresenceInfo {
  userId: string;
  firmId: string;
  status: 'online' | 'away' | 'busy';
  lastSeenAt: Date;
  currentResource?: {
    type: ResourceType;
    id: string;
  };
}

export interface TypingIndicator {
  userId: string;
  resourceType: ResourceType;
  resourceId: string;
  isTyping: boolean;
}

export interface Notification {
  id: string;
  firmId: string;
  userId: string;

  type: NotificationType;

  title: string;
  message: string;

  resourceType?: ResourceType;
  resourceId?: string;

  actionUrl?: string;

  read: boolean;
  readAt?: Date;

  emailSent: boolean;
  emailSentAt?: Date;

  createdAt: Date;
}

export type NotificationType =
  | 'task_assigned'
  | 'task_due_soon'
  | 'task_overdue'
  | 'task_completed'
  | 'task_commented'
  | 'document_uploaded'
  | 'document_signed'
  | 'document_shared'
  | 'invoice_paid'
  | 'invoice_overdue'
  | 'payment_received'
  | 'payment_failed'
  | 'client_created'
  | 'engagement_signed'
  | 'mention'
  | 'reminder'
  | 'alert';

export interface NotificationPreferences {
  userId: string;
  firmId: string;

  channels: {
    inApp: boolean;
    email: boolean;
    sms: boolean;
  };

  types: Record<NotificationType, {
    enabled: boolean;
    channels: ('inApp' | 'email' | 'sms')[];
  }>;

  quietHours?: {
    enabled: boolean;
    start: string;
    end: string;
    timezone: string;
  };

  digestFrequency: 'realtime' | 'hourly' | 'daily';
}

export interface ActivityFeedItem {
  id: string;
  firmId: string;

  actorId: string;
  actorType: 'user' | 'system' | 'client';

  action: string;

  resourceType: ResourceType;
  resourceId: string;
  resourceName: string;

  targetType?: ResourceType;
  targetId?: string;
  targetName?: string;

  metadata: Record<string, unknown>;

  createdAt: Date;
}

export interface WebSocketMessage<T = unknown> {
  type: 'event' | 'presence' | 'typing' | 'ping' | 'pong' | 'error';
  payload: T;
  timestamp: number;
}

export interface ConnectionState {
  status: 'connecting' | 'connected' | 'disconnected' | 'reconnecting';
  lastConnectedAt?: Date;
  reconnectAttempts: number;
}

export interface RealtimeStats {
  connectedClients: number;
  messagesPerSecond: number;
  activeSubscriptions: number;
  averageLatency: number;
}
