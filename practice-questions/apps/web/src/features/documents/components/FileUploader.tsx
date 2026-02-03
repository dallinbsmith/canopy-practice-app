import { useState, useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, Progress } from '@canopy/ui';
import { formatFileSize } from '@canopy/utils';
import { api } from '@/infrastructure/api/client';

interface FileUploaderProps {
  folderId?: string;
  clientId?: string;
  onUploadComplete?: (document: any) => void;
  onCancel?: () => void;
  maxFileSize?: number;
  acceptedTypes?: string[];
}

interface UploadingFile {
  file: File;
  uploadId?: string;
  progress: number;
  status: 'pending' | 'uploading' | 'processing' | 'complete' | 'error';
  error?: string;
}

const CHUNK_SIZE = 5 * 1024 * 1024;

export const FileUploader = ({
  folderId,
  clientId,
  onUploadComplete,
  onCancel,
  maxFileSize = 100 * 1024 * 1024,
  acceptedTypes,
}: FileUploaderProps) => {
  const queryClient = useQueryClient();
  const [files, setFiles] = useState<UploadingFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const initiateUpload = useMutation({
    mutationFn: async (file: File) => {
      const { data } = await api.post('/api/documents/upload/initiate', {
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type || 'application/octet-stream',
        folderId,
        clientId,
      });
      return data;
    },
  });

  const completeUpload = useMutation({
    mutationFn: async ({ uploadId, parts }: { uploadId: string; parts?: Array<{ partNumber: number; etag: string }> }) => {
      const { data } = await api.post(`/api/documents/upload/${uploadId}/complete`, { parts });
      return data;
    },
    onSuccess: (document) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      onUploadComplete?.(document);
    },
  });

  const uploadChunk = async (
    url: string,
    chunk: Blob,
    partNumber: number
  ): Promise<{ partNumber: number; etag: string }> => {
    const response = await fetch(url, {
      method: 'PUT',
      body: chunk,
    });

    const etag = response.headers.get('ETag') || `"part-${partNumber}"`;
    return { partNumber, etag: etag.replace(/"/g, '') };
  };

  const uploadFile = async (uploadingFile: UploadingFile, index: number) => {
    const { file } = uploadingFile;

    try {
      setFiles((prev) =>
        prev.map((f, i) => (i === index ? { ...f, status: 'uploading' as const } : f))
      );

      const { uploadId, storageKey, chunkSize, totalChunks } = await initiateUpload.mutateAsync(file);

      setFiles((prev) =>
        prev.map((f, i) => (i === index ? { ...f, uploadId } : f))
      );

      const parts: Array<{ partNumber: number; etag: string }> = [];

      if (totalChunks === 1) {
        const { data: { uploadUrl } } = await api.get(`/api/documents/upload/${uploadId}/url/1`);

        await fetch(uploadUrl, {
          method: 'PUT',
          body: file,
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
        });

        setFiles((prev) =>
          prev.map((f, i) => (i === index ? { ...f, progress: 100 } : f))
        );
      } else {
        for (let partNumber = 1; partNumber <= totalChunks; partNumber++) {
          const start = (partNumber - 1) * chunkSize;
          const end = Math.min(start + chunkSize, file.size);
          const chunk = file.slice(start, end);

          const { data: { uploadUrl } } = await api.get(`/api/documents/upload/${uploadId}/url/${partNumber}`);

          const part = await uploadChunk(uploadUrl, chunk, partNumber);
          parts.push(part);

          const progress = Math.round((partNumber / totalChunks) * 100);
          setFiles((prev) =>
            prev.map((f, i) => (i === index ? { ...f, progress } : f))
          );
        }
      }

      setFiles((prev) =>
        prev.map((f, i) => (i === index ? { ...f, status: 'processing' as const } : f))
      );

      const document = await completeUpload.mutateAsync({ uploadId, parts: parts.length > 0 ? parts : undefined });

      setFiles((prev) =>
        prev.map((f, i) => (i === index ? { ...f, status: 'complete' as const } : f))
      );

      return document;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Upload failed';
      setFiles((prev) =>
        prev.map((f, i) => (i === index ? { ...f, status: 'error' as const, error: message } : f))
      );
      throw error;
    }
  };

  const handleFiles = useCallback(
    (fileList: FileList | File[]) => {
      const newFiles: UploadingFile[] = Array.from(fileList)
        .filter((file) => {
          if (file.size > maxFileSize) {
            console.warn(`File ${file.name} exceeds maximum size`);
            return false;
          }
          if (acceptedTypes && !acceptedTypes.some((type) => file.type.match(type))) {
            console.warn(`File ${file.name} has unsupported type`);
            return false;
          }
          return true;
        })
        .map((file) => ({
          file,
          progress: 0,
          status: 'pending' as const,
        }));

      setFiles((prev) => [...prev, ...newFiles]);

      newFiles.forEach((uploadingFile, offset) => {
        const index = files.length + offset;
        uploadFile(uploadingFile, index);
      });
    },
    [files.length, maxFileSize, acceptedTypes]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const allComplete = files.length > 0 && files.every((f) => f.status === 'complete');

  return (
    <div className="space-y-4">
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`
          border-2 border-dashed rounded-lg p-8 text-center transition-colors
          ${isDragging ? 'border-primary-500 bg-primary-50' : 'border-gray-300 hover:border-gray-400'}
        `}
      >
        <input
          type="file"
          id="file-upload"
          className="hidden"
          multiple
          accept={acceptedTypes?.join(',')}
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
        />
        <label htmlFor="file-upload" className="cursor-pointer">
          <div className="space-y-2">
            <svg
              className="mx-auto h-12 w-12 text-gray-400"
              stroke="currentColor"
              fill="none"
              viewBox="0 0 48 48"
            >
              <path
                d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <p className="text-sm text-gray-600">
              <span className="font-medium text-primary-600 hover:text-primary-500">
                Click to upload
              </span>{' '}
              or drag and drop
            </p>
            <p className="text-xs text-gray-500">
              Max file size: {formatFileSize(maxFileSize)}
            </p>
          </div>
        </label>
      </div>

      {files.length > 0 && (
        <div className="space-y-3">
          {files.map((uploadingFile, index) => (
            <div
              key={`${uploadingFile.file.name}-${index}`}
              className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {uploadingFile.file.name}
                </p>
                <p className="text-xs text-gray-500">
                  {formatFileSize(uploadingFile.file.size)}
                </p>
                {uploadingFile.status === 'uploading' && (
                  <Progress value={uploadingFile.progress} className="mt-2" />
                )}
                {uploadingFile.status === 'processing' && (
                  <p className="text-xs text-blue-600 mt-1">Processing...</p>
                )}
                {uploadingFile.status === 'complete' && (
                  <p className="text-xs text-green-600 mt-1">Complete</p>
                )}
                {uploadingFile.status === 'error' && (
                  <p className="text-xs text-red-600 mt-1">{uploadingFile.error}</p>
                )}
              </div>
              {(uploadingFile.status === 'complete' || uploadingFile.status === 'error') && (
                <button
                  onClick={() => removeFile(index)}
                  className="p-1 text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
        {allComplete && (
          <Button onClick={() => setFiles([])}>Done</Button>
        )}
      </div>
    </div>
  );
};
