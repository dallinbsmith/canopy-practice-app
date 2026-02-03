import type { Address } from './firm';

export interface Client {
  id: string;
  firmId: string;
  type: ClientType;
  status: ClientStatus;

  name: string;
  displayName?: string;
  email?: string;
  phone?: string;
  website?: string;
  address?: Address;

  taxId?: string;
  ein?: string;
  ssn?: string;

  primaryContactId?: string;
  assignedUserId?: string;

  tags: string[];
  customFields: Record<string, unknown>;

  portalEnabled: boolean;
  portalUserId?: string;

  notes?: string;

  createdAt: Date;
  updatedAt: Date;
  archivedAt?: Date;
}

export type ClientType = 'individual' | 'business' | 'trust' | 'estate' | 'nonprofit';

export type ClientStatus = 'prospect' | 'active' | 'inactive' | 'archived';

export interface ClientContact {
  id: string;
  clientId: string;
  firmId: string;

  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  title?: string;

  isPrimary: boolean;
  receivesCommunications: boolean;

  portalAccess: boolean;
  portalUserId?: string;

  createdAt: Date;
  updatedAt: Date;
}

export interface CreateClientInput {
  type: ClientType;
  name: string;
  displayName?: string;
  email?: string;
  phone?: string;
  website?: string;
  address?: Address;
  taxId?: string;
  assignedUserId?: string;
  tags?: string[];
  customFields?: Record<string, unknown>;
  notes?: string;
}

export interface UpdateClientInput {
  type?: ClientType;
  status?: ClientStatus;
  name?: string;
  displayName?: string;
  email?: string;
  phone?: string;
  website?: string;
  address?: Address;
  taxId?: string;
  ein?: string;
  ssn?: string;
  primaryContactId?: string;
  assignedUserId?: string;
  tags?: string[];
  customFields?: Record<string, unknown>;
  portalEnabled?: boolean;
  notes?: string;
}

export interface ClientListFilters {
  search?: string;
  type?: ClientType[];
  status?: ClientStatus[];
  assignedUserId?: string;
  tags?: string[];
  hasPortalAccess?: boolean;
}

export interface ClientListSort {
  field: 'name' | 'createdAt' | 'updatedAt' | 'status';
  direction: 'asc' | 'desc';
}
