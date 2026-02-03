export interface TimeEntry {
  id: string;
  firmId: string;

  userId: string;
  clientId?: string;
  taskId?: string;
  projectId?: string;

  description?: string;

  date: Date;
  startTime?: Date;
  endTime?: Date;
  durationMinutes: number;

  billable: boolean;
  billed: boolean;
  invoiceId?: string;
  invoiceLineItemId?: string;

  hourlyRate?: number;
  amount?: number;

  status: TimeEntryStatus;
  approvedById?: string;
  approvedAt?: Date;

  source: TimeEntrySource;

  tags: string[];

  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export type TimeEntryStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'billed';

export type TimeEntrySource = 'manual' | 'timer' | 'calendar' | 'import';

export interface ActiveTimer {
  id: string;
  firmId: string;
  userId: string;

  clientId?: string;
  taskId?: string;
  projectId?: string;

  description?: string;

  startedAt: Date;
  pausedAt?: Date;
  accumulatedSeconds: number;

  status: 'running' | 'paused';

  createdAt: Date;
  updatedAt: Date;
}

export interface CreateTimeEntryInput {
  clientId?: string;
  taskId?: string;
  projectId?: string;
  description?: string;
  date: Date;
  startTime?: Date;
  endTime?: Date;
  durationMinutes: number;
  billable?: boolean;
  hourlyRate?: number;
  tags?: string[];
}

export interface UpdateTimeEntryInput {
  clientId?: string;
  taskId?: string;
  projectId?: string;
  description?: string;
  date?: Date;
  startTime?: Date;
  endTime?: Date;
  durationMinutes?: number;
  billable?: boolean;
  hourlyRate?: number;
  status?: TimeEntryStatus;
  tags?: string[];
}

export interface TimeEntryListFilters {
  userId?: string;
  clientId?: string;
  taskId?: string;
  projectId?: string;
  status?: TimeEntryStatus[];
  billable?: boolean;
  billed?: boolean;
  dateRange?: {
    start: Date;
    end: Date;
  };
  search?: string;
}

export interface TimeEntrySummary {
  totalMinutes: number;
  billableMinutes: number;
  nonBillableMinutes: number;
  billedMinutes: number;
  totalAmount: number;
  billedAmount: number;
  unbilledAmount: number;
}

export interface StartTimerInput {
  clientId?: string;
  taskId?: string;
  projectId?: string;
  description?: string;
}

export interface TimerAction {
  action: 'start' | 'pause' | 'resume' | 'stop';
}
