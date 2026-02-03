export * from '../entities/task';

export interface WorkflowTemplate {
  id: string;
  firmId: string;

  name: string;
  description?: string;
  category: string;

  steps: WorkflowStep[];

  variables: WorkflowVariable[];

  triggers: WorkflowTrigger[];

  isActive: boolean;

  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkflowStep {
  id: string;
  type: StepType;
  name: string;
  description?: string;

  config: StepConfig;

  conditions: StepCondition[];

  onSuccess?: string;
  onFailure?: string;

  timeout?: number;
  retries?: number;

  sortOrder: number;
}

export type StepType =
  | 'create_task'
  | 'create_tasks_from_template'
  | 'send_email'
  | 'send_notification'
  | 'create_document_request'
  | 'create_invoice'
  | 'update_client'
  | 'update_task_status'
  | 'wait'
  | 'condition'
  | 'webhook';

export type StepConfig =
  | CreateTaskStepConfig
  | SendEmailStepConfig
  | SendNotificationStepConfig
  | CreateDocumentRequestStepConfig
  | WaitStepConfig
  | ConditionStepConfig
  | WebhookStepConfig;

export interface CreateTaskStepConfig {
  type: 'create_task';
  title: string;
  description?: string;
  assigneeVariable?: string;
  assigneeId?: string;
  assigneeRole?: string;
  dueDaysOffset?: number;
  priority?: string;
  checklistItems?: string[];
}

export interface SendEmailStepConfig {
  type: 'send_email';
  templateId?: string;
  to: string;
  subject: string;
  body: string;
  attachDocumentIds?: string[];
}

export interface SendNotificationStepConfig {
  type: 'send_notification';
  recipientVariable?: string;
  recipientId?: string;
  title: string;
  message: string;
  channels: Array<'in_app' | 'email' | 'sms'>;
}

export interface CreateDocumentRequestStepConfig {
  type: 'create_document_request';
  title: string;
  description?: string;
  items: Array<{
    name: string;
    description?: string;
    required: boolean;
  }>;
  dueDaysOffset?: number;
}

export interface WaitStepConfig {
  type: 'wait';
  duration: number;
  unit: 'minutes' | 'hours' | 'days';
  until?: string;
}

export interface ConditionStepConfig {
  type: 'condition';
  conditions: StepCondition[];
  branches: Array<{
    name: string;
    conditions: StepCondition[];
    nextStepId: string;
  }>;
  defaultNextStepId?: string;
}

export interface WebhookStepConfig {
  type: 'webhook';
  url: string;
  method: 'GET' | 'POST' | 'PUT';
  headers?: Record<string, string>;
  bodyTemplate?: string;
}

export interface StepCondition {
  field: string;
  operator: ConditionOperator;
  value: string | number | boolean | string[];
}

export type ConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'not_contains'
  | 'starts_with'
  | 'ends_with'
  | 'greater_than'
  | 'less_than'
  | 'greater_than_or_equals'
  | 'less_than_or_equals'
  | 'is_empty'
  | 'is_not_empty'
  | 'in'
  | 'not_in';

export interface WorkflowVariable {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'user' | 'client';
  required: boolean;
  defaultValue?: string;
  description?: string;
}

export interface WorkflowTrigger {
  id: string;
  event: TriggerEventType;
  conditions: StepCondition[];
  enabled: boolean;
}

export type TriggerEventType =
  | 'client_created'
  | 'client_updated'
  | 'engagement_signed'
  | 'document_uploaded'
  | 'document_classified'
  | 'task_created'
  | 'task_status_changed'
  | 'task_completed'
  | 'invoice_created'
  | 'invoice_sent'
  | 'payment_received'
  | 'checklist_item_completed'
  | 'scheduled'
  | 'manual';

export interface WorkflowInstance {
  id: string;
  workflowTemplateId: string;
  firmId: string;

  status: WorkflowInstanceStatus;

  triggerEvent: TriggerEventType;
  triggerData: Record<string, unknown>;

  variables: Record<string, unknown>;

  currentStepId?: string;
  completedStepIds: string[];

  startedAt: Date;
  completedAt?: Date;
  failedAt?: Date;

  error?: string;

  createdAt: Date;
  updatedAt: Date;
}

export type WorkflowInstanceStatus =
  | 'pending'
  | 'running'
  | 'waiting'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface WorkflowStepExecution {
  id: string;
  workflowInstanceId: string;
  stepId: string;

  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';

  input: Record<string, unknown>;
  output?: Record<string, unknown>;

  startedAt?: Date;
  completedAt?: Date;

  error?: string;
  retryCount: number;

  createdAt: Date;
}

export interface CreateWorkflowTemplateInput {
  name: string;
  description?: string;
  category: string;
  steps: Omit<WorkflowStep, 'id'>[];
  variables?: WorkflowVariable[];
  triggers?: Omit<WorkflowTrigger, 'id'>[];
}

export interface TriggerWorkflowInput {
  workflowTemplateId: string;
  variables?: Record<string, unknown>;
  triggerData?: Record<string, unknown>;
}

export interface AutomationRule {
  id: string;
  firmId: string;

  name: string;
  description?: string;

  triggerEvent: TriggerEventType;
  triggerConditions: StepCondition[];

  actions: AutomationAction[];

  isActive: boolean;

  runCount: number;
  lastRunAt?: Date;

  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AutomationAction {
  id: string;
  type: AutomationActionType;
  config: Record<string, unknown>;
  sortOrder: number;
}

export type AutomationActionType =
  | 'create_task'
  | 'update_task'
  | 'send_email'
  | 'send_notification'
  | 'add_tag'
  | 'remove_tag'
  | 'assign_user'
  | 'create_document_request'
  | 'trigger_workflow';
