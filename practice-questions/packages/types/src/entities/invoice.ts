export interface Invoice {
  id: string;
  firmId: string;
  clientId: string;

  invoiceNumber: string;

  status: InvoiceStatus;

  issueDate: Date;
  dueDate: Date;
  paidDate?: Date;

  lineItems: InvoiceLineItem[];

  subtotal: number;
  taxRate?: number;
  taxAmount: number;
  discountType?: 'percentage' | 'fixed';
  discountValue?: number;
  discountAmount: number;
  total: number;

  amountPaid: number;
  amountDue: number;

  currency: string;

  notes?: string;
  terms?: string;

  paymentInstructions?: string;

  sentAt?: Date;
  viewedAt?: Date;

  reminders: InvoiceReminder[];

  payments: InvoicePayment[];

  createdById: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export type InvoiceStatus =
  | 'draft'
  | 'sent'
  | 'viewed'
  | 'partial'
  | 'paid'
  | 'overdue'
  | 'void'
  | 'written_off';

export interface InvoiceLineItem {
  id: string;

  type: LineItemType;

  description: string;

  quantity: number;
  unitPrice: number;
  amount: number;

  taxable: boolean;

  timeEntryIds?: string[];

  serviceDate?: Date;

  sortOrder: number;
}

export type LineItemType = 'time' | 'expense' | 'fixed' | 'discount';

export interface InvoiceReminder {
  id: string;
  scheduledAt: Date;
  sentAt?: Date;
  type: 'before_due' | 'on_due' | 'after_due';
  dayOffset: number;
}

export interface InvoicePayment {
  id: string;
  invoiceId: string;

  amount: number;

  method: PaymentMethod;

  transactionId?: string;
  stripePaymentIntentId?: string;

  status: PaymentStatus;

  paidAt: Date;

  notes?: string;

  createdAt: Date;
}

export type PaymentMethod =
  | 'credit_card'
  | 'ach'
  | 'check'
  | 'cash'
  | 'wire'
  | 'other';

export type PaymentStatus =
  | 'pending'
  | 'processing'
  | 'succeeded'
  | 'failed'
  | 'refunded'
  | 'partially_refunded';

export interface CreateInvoiceInput {
  clientId: string;
  issueDate?: Date;
  dueDate?: Date;
  lineItems: CreateLineItemInput[];
  taxRate?: number;
  discountType?: 'percentage' | 'fixed';
  discountValue?: number;
  notes?: string;
  terms?: string;
  paymentInstructions?: string;
}

export interface CreateLineItemInput {
  type: LineItemType;
  description: string;
  quantity: number;
  unitPrice: number;
  taxable?: boolean;
  timeEntryIds?: string[];
  serviceDate?: Date;
}

export interface UpdateInvoiceInput {
  issueDate?: Date;
  dueDate?: Date;
  lineItems?: CreateLineItemInput[];
  taxRate?: number;
  discountType?: 'percentage' | 'fixed';
  discountValue?: number;
  notes?: string;
  terms?: string;
  paymentInstructions?: string;
}

export interface InvoiceListFilters {
  clientId?: string;
  status?: InvoiceStatus[];
  dateRange?: {
    start: Date;
    end: Date;
  };
  dueDateRange?: {
    start: Date;
    end: Date;
  };
  amountRange?: {
    min?: number;
    max?: number;
  };
  search?: string;
}

export interface InvoiceSummary {
  totalInvoiced: number;
  totalPaid: number;
  totalOutstanding: number;
  totalOverdue: number;
  invoiceCount: number;
  paidCount: number;
  overdueCount: number;
}

export interface AgingBucket {
  label: string;
  minDays: number;
  maxDays?: number;
  count: number;
  amount: number;
}

export interface ARSummary {
  current: AgingBucket;
  days1to30: AgingBucket;
  days31to60: AgingBucket;
  days61to90: AgingBucket;
  over90: AgingBucket;
  total: number;
}
