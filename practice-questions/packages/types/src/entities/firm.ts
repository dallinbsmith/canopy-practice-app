export interface Firm {
  id: string;
  name: string;
  slug: string;
  email: string;
  phone?: string;
  address?: Address;
  settings: FirmSettings;
  subscription: SubscriptionTier;
  stripeConnectAccountId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Address {
  street1: string;
  street2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface FirmSettings {
  timezone: string;
  dateFormat: string;
  currency: string;
  fiscalYearStart: number;
  defaultHourlyRate: number;
  invoicePrefix: string;
  invoiceNextNumber: number;
  brandingColor?: string;
  logoUrl?: string;
  documentRetentionDays: number;
  autoReminders: boolean;
  reminderDaysBefore: number[];
}

export type SubscriptionTier = 'starter' | 'professional' | 'enterprise';

export interface CreateFirmInput {
  name: string;
  email: string;
  phone?: string;
  address?: Address;
  timezone?: string;
}

export interface UpdateFirmInput {
  name?: string;
  email?: string;
  phone?: string;
  address?: Address;
  settings?: Partial<FirmSettings>;
}
