export interface UploadOptions {
  contentType: string;
  metadata?: Record<string, string>;
  acl?: 'private' | 'public-read';
}

export interface PresignedUrlOptions {
  expiresIn?: number;
  contentType?: string;
}

export interface UploadPartOptions {
  uploadId: string;
  partNumber: number;
  body: Buffer;
}

export interface CompleteMultipartOptions {
  uploadId: string;
  parts: Array<{ partNumber: number; etag: string }>;
}

export interface StorageObject {
  key: string;
  size: number;
  lastModified: Date;
  contentType?: string;
  etag?: string;
}

export interface ListObjectsOptions {
  prefix?: string;
  maxKeys?: number;
  continuationToken?: string;
}

export interface ListObjectsResult {
  objects: StorageObject[];
  isTruncated: boolean;
  nextContinuationToken?: string;
}

export interface IStorageService {
  upload(key: string, body: Buffer | ReadableStream, options: UploadOptions): Promise<string>;

  download(key: string): Promise<Buffer>;

  delete(key: string): Promise<void>;

  deleteMany(keys: string[]): Promise<void>;

  exists(key: string): Promise<boolean>;

  getMetadata(key: string): Promise<StorageObject | null>;

  listObjects(options: ListObjectsOptions): Promise<ListObjectsResult>;

  getPresignedUploadUrl(key: string, options?: PresignedUrlOptions): Promise<string>;

  getPresignedDownloadUrl(key: string, options?: PresignedUrlOptions): Promise<string>;

  initiateMultipartUpload(key: string, contentType: string): Promise<string>;

  getPresignedPartUrl(key: string, uploadId: string, partNumber: number, expiresIn?: number): Promise<string>;

  completeMultipartUpload(key: string, options: CompleteMultipartOptions): Promise<string>;

  abortMultipartUpload(key: string, uploadId: string): Promise<void>;

  copy(sourceKey: string, destinationKey: string): Promise<string>;
}
