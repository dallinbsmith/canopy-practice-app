export interface PaymentAccount {
  id: string;
  firmId: string;

  provider: PaymentProvider;

  status: PaymentAccountStatus;

  stripeConnectAccountId?: string;

  businessName: string;
  businessType: 'individual' | 'company' | 'non_profit';

  country: string;
  currency: string;

  payoutsEnabled: boolean;
  chargesEnabled: boolean;

  requirements?: {
    currentlyDue: string[];
    eventuallyDue: string[];
    pastDue: string[];
  };

  onboardingUrl?: string;

  createdAt: Date;
  updatedAt: Date;
}

export type PaymentProvider = 'stripe';

export type PaymentAccountStatus =
  | 'pending'
  | 'onboarding'
  | 'active'
  | 'restricted'
  | 'disabled';

export interface SavedPaymentMethod {
  id: string;
  firmId: string;
  clientId: string;

  type: PaymentMethodType;

  stripePaymentMethodId?: string;

  card?: {
    brand: string;
    last4: string;
    expMonth: number;
    expYear: number;
  };

  bankAccount?: {
    bankName: string;
    last4: string;
    routingNumber?: string;
  };

  isDefault: boolean;

  createdAt: Date;
  updatedAt: Date;
}

export type PaymentMethodType = 'card' | 'us_bank_account' | 'ach_debit';

export interface PaymentIntent {
  id: string;
  firmId: string;
  invoiceId: string;
  clientId: string;

  amount: number;
  currency: string;

  status: PaymentIntentStatus;

  stripePaymentIntentId?: string;
  clientSecret?: string;

  paymentMethodId?: string;

  failureCode?: string;
  failureMessage?: string;

  metadata: Record<string, string>;

  createdAt: Date;
  updatedAt: Date;
}

export type PaymentIntentStatus =
  | 'requires_payment_method'
  | 'requires_confirmation'
  | 'requires_action'
  | 'processing'
  | 'requires_capture'
  | 'succeeded'
  | 'canceled'
  | 'failed';

export interface Payout {
  id: string;
  firmId: string;

  amount: number;
  currency: string;

  status: PayoutStatus;

  stripePayoutId?: string;

  arrivalDate: Date;

  method: 'standard' | 'instant';

  statementDescriptor?: string;

  failureCode?: string;
  failureMessage?: string;

  createdAt: Date;
}

export type PayoutStatus =
  | 'pending'
  | 'in_transit'
  | 'paid'
  | 'failed'
  | 'canceled';

export interface CreatePaymentIntentInput {
  invoiceId: string;
  amount?: number;
  paymentMethodId?: string;
  setupFutureUsage?: boolean;
}

export interface ConfirmPaymentInput {
  paymentIntentId: string;
  paymentMethodId: string;
}

export interface RefundInput {
  paymentIntentId: string;
  amount?: number;
  reason?: 'duplicate' | 'fraudulent' | 'requested_by_customer';
}

export interface PaymentOnboardingInput {
  businessName: string;
  businessType: 'individual' | 'company' | 'non_profit';
  country: string;
  email: string;
}

export interface PaymentDashboard {
  balance: {
    available: number;
    pending: number;
    currency: string;
  };

  volume: {
    today: number;
    thisWeek: number;
    thisMonth: number;
  };

  metrics: {
    averagePaymentTime: number;
    successRate: number;
    averagePaymentAmount: number;
  };

  recentPayments: Array<{
    id: string;
    invoiceId: string;
    clientName: string;
    amount: number;
    status: PaymentIntentStatus;
    createdAt: Date;
  }>;

  upcomingPayouts: Payout[];
}

export interface PaymentWebhookEvent {
  id: string;
  type: PaymentWebhookEventType;
  data: Record<string, unknown>;
  createdAt: Date;
  processedAt?: Date;
  error?: string;
}

export type PaymentWebhookEventType =
  | 'payment_intent.succeeded'
  | 'payment_intent.failed'
  | 'payment_method.attached'
  | 'payout.paid'
  | 'payout.failed'
  | 'account.updated';
