export interface Task {
  id: string;
  firmId: string;

  title: string;
  description?: string;

  status: TaskStatus;
  priority: TaskPriority;

  clientId?: string;
  projectId?: string;
  parentTaskId?: string;

  assigneeId?: string;
  assigneeIds: string[];
  createdById: string;

  dueDate?: Date;
  startDate?: Date;
  completedAt?: Date;

  estimatedMinutes?: number;
  actualMinutes?: number;

  tags: string[];
  customFields: Record<string, unknown>;

  checklistItems: ChecklistItem[];

  templateId?: string;
  templateInstanceId?: string;

  recurrence?: TaskRecurrence;

  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export type TaskStatus =
  | 'not_started'
  | 'in_progress'
  | 'waiting'
  | 'in_review'
  | 'completed'
  | 'cancelled';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface ChecklistItem {
  id: string;
  title: string;
  isCompleted: boolean;
  completedAt?: Date;
  completedById?: string;
  documentId?: string;
  sortOrder: number;
}

export interface TaskRecurrence {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval: number;
  daysOfWeek?: number[];
  dayOfMonth?: number;
  monthOfYear?: number;
  endDate?: Date;
  endAfterOccurrences?: number;
}

export interface TaskTemplate {
  id: string;
  firmId: string;

  name: string;
  description?: string;

  category?: string;

  tasks: TaskTemplateItem[];

  estimatedMinutes?: number;

  triggers: TemplateTrigger[];

  isActive: boolean;

  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaskTemplateItem {
  id: string;
  title: string;
  description?: string;

  assigneeRole?: string;
  assigneeId?: string;

  dueDaysOffset?: number;
  dueFromField?: 'start' | 'previous_task' | 'engagement_date';

  priority: TaskPriority;

  estimatedMinutes?: number;

  checklistItems: Omit<ChecklistItem, 'id' | 'isCompleted' | 'completedAt' | 'completedById' | 'documentId'>[];

  dependsOnTaskIds: string[];

  sortOrder: number;
}

export interface TemplateTrigger {
  id: string;
  event: TriggerEvent;
  conditions: TriggerCondition[];
}

export type TriggerEvent =
  | 'engagement_signed'
  | 'client_created'
  | 'document_uploaded'
  | 'task_completed'
  | 'payment_received'
  | 'manual';

export interface TriggerCondition {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'greater_than' | 'less_than';
  value: string | number | boolean;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  clientId?: string;
  projectId?: string;
  parentTaskId?: string;
  assigneeId?: string;
  assigneeIds?: string[];
  dueDate?: Date;
  startDate?: Date;
  estimatedMinutes?: number;
  tags?: string[];
  customFields?: Record<string, unknown>;
  checklistItems?: Omit<ChecklistItem, 'id' | 'isCompleted' | 'completedAt' | 'completedById'>[];
  recurrence?: TaskRecurrence;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  clientId?: string;
  projectId?: string;
  parentTaskId?: string;
  assigneeId?: string;
  assigneeIds?: string[];
  dueDate?: Date;
  startDate?: Date;
  completedAt?: Date;
  estimatedMinutes?: number;
  actualMinutes?: number;
  tags?: string[];
  customFields?: Record<string, unknown>;
}

export interface TaskListFilters {
  search?: string;
  status?: TaskStatus[];
  priority?: TaskPriority[];
  clientId?: string;
  projectId?: string;
  assigneeId?: string;
  createdById?: string;
  tags?: string[];
  dueDateRange?: {
    start?: Date;
    end?: Date;
  };
  includeCompleted?: boolean;
}

export interface TaskListSort {
  field: 'title' | 'dueDate' | 'priority' | 'status' | 'createdAt' | 'updatedAt';
  direction: 'asc' | 'desc';
}
