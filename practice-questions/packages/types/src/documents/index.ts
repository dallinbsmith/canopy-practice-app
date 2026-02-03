export * from '../entities/document';

export interface DocumentUploadRequest {
  fileName: string;
  fileSize: number;
  mimeType: string;
  folderId?: string;
  clientId?: string;
  taskId?: string;
  checklistItemId?: string;
}

export interface DocumentUploadResponse {
  uploadId: string;
  uploadUrl: string;
  uploadMethod: 'presigned' | 'chunked';
  chunkSize?: number;
  totalChunks?: number;
  expiresAt: Date;
}

export interface ChunkUploadRequest {
  uploadId: string;
  chunkIndex: number;
  checksum: string;
}

export interface ChunkUploadResponse {
  uploadUrl: string;
  expiresAt: Date;
}

export interface CompleteUploadRequest {
  uploadId: string;
  checksums: string[];
}

export interface DocumentDownloadResponse {
  downloadUrl: string;
  expiresAt: Date;
}

export interface DocumentPreviewResponse {
  previewUrl: string;
  previewType: 'pdf' | 'image' | 'html';
  pageCount?: number;
  expiresAt: Date;
}

export interface DocumentSearchRequest {
  query: string;
  filters?: {
    folderId?: string;
    clientId?: string;
    category?: string[];
    dateRange?: {
      start: Date;
      end: Date;
    };
  };
  page?: number;
  pageSize?: number;
}

export interface DocumentSearchResult {
  document: {
    id: string;
    name: string;
    category?: string;
    clientId?: string;
    folderId?: string;
    createdAt: Date;
  };
  highlights: SearchHighlight[];
  score: number;
}

export interface SearchHighlight {
  field: string;
  snippet: string;
  positions: Array<{ start: number; end: number }>;
}

export interface FolderTreeNode {
  id: string;
  name: string;
  path: string;
  parentId?: string;
  children: FolderTreeNode[];
  documentCount: number;
  hasRetentionPolicy: boolean;
}

export interface DocumentClassificationResult {
  category: string;
  confidence: number;
  alternativeCategories: Array<{
    category: string;
    confidence: number;
  }>;
  suggestedName?: string;
  extractedFields?: Record<string, {
    value: string;
    confidence: number;
  }>;
}

export interface DocumentMatchSuggestion {
  checklistItemId: string;
  checklistItemTitle: string;
  taskId: string;
  taskTitle: string;
  confidence: number;
  matchReason: string;
}

export interface BulkDocumentAction {
  action: 'move' | 'copy' | 'delete' | 'archive' | 'tag' | 'assign_client';
  documentIds: string[];
  targetFolderId?: string;
  targetClientId?: string;
  tags?: string[];
}

export interface DocumentVersion {
  id: string;
  documentId: string;
  version: number;
  size: number;
  checksum: string;
  createdById: string;
  createdAt: Date;
  comment?: string;
}

export interface DocumentComment {
  id: string;
  documentId: string;
  userId: string;
  content: string;
  pageNumber?: number;
  position?: {
    x: number;
    y: number;
  };
  parentCommentId?: string;
  resolvedAt?: Date;
  resolvedById?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DocumentAnnotation {
  id: string;
  documentId: string;
  userId: string;
  type: 'highlight' | 'underline' | 'strikethrough' | 'rectangle' | 'freehand' | 'text';
  pageNumber: number;
  color: string;
  data: {
    boundingBox?: { x: number; y: number; width: number; height: number };
    points?: Array<{ x: number; y: number }>;
    text?: string;
    fontSize?: number;
  };
  createdAt: Date;
  updatedAt: Date;
}
