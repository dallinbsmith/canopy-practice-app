import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  CopyObjectCommand,
  CreateMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  UploadPartCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  IStorageService,
  UploadOptions,
  PresignedUrlOptions,
  StorageObject,
  ListObjectsOptions,
  ListObjectsResult,
  CompleteMultipartOptions,
} from './storage.interface';
import { config } from '../../config';

export class S3StorageAdapter implements IStorageService {
  private client: S3Client;
  private bucket: string;

  constructor() {
    this.client = new S3Client({
      region: config.aws.region,
      credentials: config.aws.accessKeyId
        ? {
            accessKeyId: config.aws.accessKeyId,
            secretAccessKey: config.aws.secretAccessKey!,
          }
        : undefined,
    });
    this.bucket = config.aws.s3Bucket;
  }

  upload = async (key: string, body: Buffer | ReadableStream, options: UploadOptions): Promise<string> => {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: body as Buffer,
      ContentType: options.contentType,
      Metadata: options.metadata,
      ACL: options.acl,
    });

    await this.client.send(command);
    return key;
  };

  download = async (key: string): Promise<Buffer> => {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    const response = await this.client.send(command);
    const stream = response.Body as NodeJS.ReadableStream;
    const chunks: Buffer[] = [];

    for await (const chunk of stream) {
      chunks.push(Buffer.from(chunk));
    }

    return Buffer.concat(chunks);
  };

  delete = async (key: string): Promise<void> => {
    const command = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    await this.client.send(command);
  };

  deleteMany = async (keys: string[]): Promise<void> => {
    if (keys.length === 0) return;

    const command = new DeleteObjectsCommand({
      Bucket: this.bucket,
      Delete: {
        Objects: keys.map((key) => ({ Key: key })),
      },
    });

    await this.client.send(command);
  };

  exists = async (key: string): Promise<boolean> => {
    try {
      await this.getMetadata(key);
      return true;
    } catch {
      return false;
    }
  };

  getMetadata = async (key: string): Promise<StorageObject | null> => {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      const response = await this.client.send(command);

      return {
        key,
        size: response.ContentLength || 0,
        lastModified: response.LastModified || new Date(),
        contentType: response.ContentType,
        etag: response.ETag,
      };
    } catch {
      return null;
    }
  };

  listObjects = async (options: ListObjectsOptions): Promise<ListObjectsResult> => {
    const command = new ListObjectsV2Command({
      Bucket: this.bucket,
      Prefix: options.prefix,
      MaxKeys: options.maxKeys,
      ContinuationToken: options.continuationToken,
    });

    const response = await this.client.send(command);

    return {
      objects: (response.Contents || []).map((obj) => ({
        key: obj.Key!,
        size: obj.Size || 0,
        lastModified: obj.LastModified || new Date(),
        etag: obj.ETag,
      })),
      isTruncated: response.IsTruncated || false,
      nextContinuationToken: response.NextContinuationToken,
    };
  };

  getPresignedUploadUrl = async (key: string, options?: PresignedUrlOptions): Promise<string> => {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: options?.contentType,
    });

    return getSignedUrl(this.client, command, {
      expiresIn: options?.expiresIn || 3600,
    });
  };

  getPresignedDownloadUrl = async (key: string, options?: PresignedUrlOptions): Promise<string> => {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    return getSignedUrl(this.client, command, {
      expiresIn: options?.expiresIn || 3600,
    });
  };

  initiateMultipartUpload = async (key: string, contentType: string): Promise<string> => {
    const command = new CreateMultipartUploadCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
    });

    const response = await this.client.send(command);
    return response.UploadId!;
  };

  getPresignedPartUrl = async (
    key: string,
    uploadId: string,
    partNumber: number,
    expiresIn = 3600
  ): Promise<string> => {
    const command = new UploadPartCommand({
      Bucket: this.bucket,
      Key: key,
      UploadId: uploadId,
      PartNumber: partNumber,
    });

    return getSignedUrl(this.client, command, { expiresIn });
  };

  completeMultipartUpload = async (key: string, options: CompleteMultipartOptions): Promise<string> => {
    const command = new CompleteMultipartUploadCommand({
      Bucket: this.bucket,
      Key: key,
      UploadId: options.uploadId,
      MultipartUpload: {
        Parts: options.parts.map((part) => ({
          PartNumber: part.partNumber,
          ETag: part.etag,
        })),
      },
    });

    await this.client.send(command);
    return key;
  };

  abortMultipartUpload = async (key: string, uploadId: string): Promise<void> => {
    const command = new AbortMultipartUploadCommand({
      Bucket: this.bucket,
      Key: key,
      UploadId: uploadId,
    });

    await this.client.send(command);
  };

  copy = async (sourceKey: string, destinationKey: string): Promise<string> => {
    const command = new CopyObjectCommand({
      Bucket: this.bucket,
      CopySource: `${this.bucket}/${sourceKey}`,
      Key: destinationKey,
    });

    await this.client.send(command);
    return destinationKey;
  };
}
