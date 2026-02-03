export * from '../entities/timeEntry';
export * from '../entities/invoice';

export interface Project {
  id: string;
  firmId: string;
  clientId: string;

  name: string;
  description?: string;
  code?: string;

  status: ProjectStatus;

  type: ProjectType;

  budgetType?: 'hours' | 'amount' | 'none';
  budgetHours?: number;
  budgetAmount?: number;

  hourlyRate?: number;
  fixedFee?: number;

  startDate?: Date;
  endDate?: Date;

  managerId?: string;
  teamMemberIds: string[];

  billingSchedule?: BillingSchedule;

  tags: string[];

  totalHours: number;
  totalBilled: number;
  totalCollected: number;

  createdAt: Date;
  updatedAt: Date;
  archivedAt?: Date;
}

export type ProjectStatus = 'active' | 'completed' | 'on_hold' | 'archived';

export type ProjectType =
  | 'tax_return'
  | 'bookkeeping'
  | 'payroll'
  | 'advisory'
  | 'audit'
  | 'consulting'
  | 'other';

export interface BillingSchedule {
  frequency: 'once' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'annually' | 'on_completion';
  dayOfWeek?: number;
  dayOfMonth?: number;
  nextBillingDate?: Date;
}

export interface Engagement {
  id: string;
  firmId: string;
  clientId: string;

  name: string;
  description?: string;

  status: EngagementStatus;

  proposalId?: string;

  services: EngagementService[];

  startDate?: Date;
  endDate?: Date;

  totalValue: number;

  signedAt?: Date;
  signedById?: string;

  documentIds: string[];

  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export type EngagementStatus =
  | 'draft'
  | 'sent'
  | 'viewed'
  | 'signed'
  | 'active'
  | 'completed'
  | 'cancelled';

export interface EngagementService {
  id: string;
  name: string;
  description?: string;
  type: 'fixed' | 'hourly' | 'recurring';
  amount: number;
  hourlyRate?: number;
  estimatedHours?: number;
  frequency?: 'once' | 'monthly' | 'quarterly' | 'annually';
}

export interface Proposal {
  id: string;
  firmId: string;
  clientId: string;

  name: string;

  status: ProposalStatus;

  sections: ProposalSection[];

  services: EngagementService[];

  totalValue: number;

  validUntil: Date;

  sentAt?: Date;
  viewedAt?: Date;
  acceptedAt?: Date;
  declinedAt?: Date;

  templateId?: string;

  customFields: Record<string, unknown>;

  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export type ProposalStatus =
  | 'draft'
  | 'sent'
  | 'viewed'
  | 'accepted'
  | 'declined'
  | 'expired';

export interface ProposalSection {
  id: string;
  type: 'text' | 'services' | 'signature' | 'terms';
  title?: string;
  content?: string;
  sortOrder: number;
}

export interface BillingRate {
  id: string;
  firmId: string;

  name: string;

  type: 'user' | 'service' | 'client';

  userId?: string;
  serviceType?: string;
  clientId?: string;

  hourlyRate: number;

  effectiveFrom: Date;
  effectiveTo?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export interface TimeBudget {
  projectId?: string;
  clientId?: string;
  userId?: string;

  budgetMinutes: number;
  usedMinutes: number;
  remainingMinutes: number;

  percentUsed: number;

  period?: {
    start: Date;
    end: Date;
  };
}

export interface BillingInsights {
  realization: {
    rate: number;
    billableHours: number;
    billedHours: number;
  };

  utilization: {
    rate: number;
    totalHours: number;
    billableHours: number;
  };

  collectionRate: {
    rate: number;
    invoiced: number;
    collected: number;
  };

  averageHourlyRate: number;

  revenueByService: Array<{
    service: string;
    revenue: number;
    hours: number;
  }>;

  topClients: Array<{
    clientId: string;
    clientName: string;
    revenue: number;
    hours: number;
  }>;
}

export interface CreateProjectInput {
  clientId: string;
  name: string;
  description?: string;
  code?: string;
  type: ProjectType;
  budgetType?: 'hours' | 'amount' | 'none';
  budgetHours?: number;
  budgetAmount?: number;
  hourlyRate?: number;
  fixedFee?: number;
  startDate?: Date;
  endDate?: Date;
  managerId?: string;
  teamMemberIds?: string[];
  billingSchedule?: BillingSchedule;
  tags?: string[];
}

export interface CreateEngagementInput {
  clientId: string;
  name: string;
  description?: string;
  services: Omit<EngagementService, 'id'>[];
  startDate?: Date;
  endDate?: Date;
}

export interface CreateProposalInput {
  clientId: string;
  name: string;
  templateId?: string;
  sections?: Omit<ProposalSection, 'id'>[];
  services?: Omit<EngagementService, 'id'>[];
  validUntil?: Date;
  customFields?: Record<string, unknown>;
}
