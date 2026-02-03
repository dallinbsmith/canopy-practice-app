export interface Document {
  id: string;
  firmId: string;

  name: string;
  originalName: string;
  mimeType: string;
  size: number;
  extension: string;

  folderId?: string;
  clientId?: string;
  taskId?: string;

  storageKey: string;
  storageProvider: StorageProvider;

  status: DocumentStatus;
  processingStatus: ProcessingStatus;

  version: number;
  parentVersionId?: string;

  category?: DocumentCategory;
  categoryConfidence?: number;

  tags: string[];
  metadata: DocumentMetadata;
  extractedData?: ExtractedDocumentData;

  ocrText?: string;
  ocrCompletedAt?: Date;

  checksum: string;

  uploadedById: string;

  retentionPolicyId?: string;
  retentionExpiresAt?: Date;

  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export type StorageProvider = 's3' | 'gcs' | 'azure' | 'local';

export type DocumentStatus = 'active' | 'archived' | 'pending_deletion' | 'deleted';

export type ProcessingStatus =
  | 'pending'
  | 'uploading'
  | 'processing'
  | 'ocr_processing'
  | 'classifying'
  | 'extracting'
  | 'completed'
  | 'failed';

export type DocumentCategory =
  | 'tax_return'
  | 'w2'
  | '1099'
  | '1040'
  | 'bank_statement'
  | 'invoice'
  | 'receipt'
  | 'contract'
  | 'engagement_letter'
  | 'identity_document'
  | 'financial_statement'
  | 'payroll'
  | 'correspondence'
  | 'other';

export interface DocumentMetadata {
  width?: number;
  height?: number;
  pageCount?: number;
  author?: string;
  title?: string;
  subject?: string;
  keywords?: string[];
  createdDate?: Date;
  modifiedDate?: Date;
  [key: string]: unknown;
}

export interface ExtractedDocumentData {
  taxYear?: number;
  employerName?: string;
  employerEin?: string;
  wages?: number;
  federalWithholding?: number;
  stateWithholding?: number;
  socialSecurityWages?: number;
  medicareWages?: number;
  fields: ExtractedField[];
}

export interface ExtractedField {
  key: string;
  value: string;
  confidence: number;
  boundingBox?: BoundingBox;
}

export interface BoundingBox {
  left: number;
  top: number;
  width: number;
  height: number;
  page?: number;
}

export interface Folder {
  id: string;
  firmId: string;
  clientId?: string;

  name: string;
  parentId?: string;
  path: string;

  color?: string;
  icon?: string;

  retentionPolicyId?: string;

  createdById: string;

  createdAt: Date;
  updatedAt: Date;
}

export interface RetentionPolicy {
  id: string;
  firmId: string;

  name: string;
  description?: string;

  retentionDays: number;
  action: RetentionAction;

  isDefault: boolean;

  createdAt: Date;
  updatedAt: Date;
}

export type RetentionAction = 'archive' | 'delete' | 'notify';

export interface CreateDocumentInput {
  name: string;
  folderId?: string;
  clientId?: string;
  taskId?: string;
  tags?: string[];
}

export interface UpdateDocumentInput {
  name?: string;
  folderId?: string;
  clientId?: string;
  taskId?: string;
  tags?: string[];
  category?: DocumentCategory;
  status?: DocumentStatus;
}

export interface DocumentListFilters {
  search?: string;
  folderId?: string;
  clientId?: string;
  taskId?: string;
  category?: DocumentCategory[];
  status?: DocumentStatus[];
  mimeType?: string[];
  tags?: string[];
  uploadedById?: string;
  dateRange?: {
    start: Date;
    end: Date;
  };
}

export interface UploadSession {
  id: string;
  firmId: string;

  fileName: string;
  fileSize: number;
  mimeType: string;

  chunkSize: number;
  totalChunks: number;
  uploadedChunks: number[];

  storageKey: string;

  status: 'pending' | 'uploading' | 'completing' | 'completed' | 'failed' | 'expired';

  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}
