import { IStorageService } from './storage.interface';
import { S3StorageAdapter } from './s3.adapter';

export * from './storage.interface';
export * from './s3.adapter';

let storageInstance: IStorageService | null = null;

export const getStorageService = (): IStorageService => {
  if (!storageInstance) {
    storageInstance = new S3StorageAdapter();
  }
  return storageInstance;
};
