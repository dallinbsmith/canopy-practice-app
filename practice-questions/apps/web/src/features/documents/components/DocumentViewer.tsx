import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, Badge, Button, Skeleton } from '@canopy/ui';
import { formatFileSize, formatDate } from '@canopy/utils';
import { api } from '@/infrastructure/api/client';

interface DocumentViewerProps {
  documentId: string;
  onClose?: () => void;
}

export const DocumentViewer = ({ documentId, onClose }: DocumentViewerProps) => {
  const [activeTab, setActiveTab] = useState<'preview' | 'details' | 'versions'>('preview');

  const { data: document, isLoading } = useQuery({
    queryKey: ['documents', documentId],
    queryFn: async () => {
      const { data } = await api.get(`/api/documents/${documentId}`);
      return data;
    },
  });

  const { data: downloadData } = useQuery({
    queryKey: ['documents', documentId, 'download'],
    queryFn: async () => {
      const { data } = await api.get(`/api/documents/${documentId}/download`);
      return data;
    },
    enabled: activeTab === 'preview',
  });

  const { data: versions } = useQuery({
    queryKey: ['documents', documentId, 'versions'],
    queryFn: async () => {
      const { data } = await api.get(`/api/documents/${documentId}/versions`);
      return data;
    },
    enabled: activeTab === 'versions',
  });

  if (isLoading) {
    return (
      <Card>
        <Skeleton height={400} />
      </Card>
    );
  }

  if (!document) {
    return (
      <Card padding="lg">
        <p className="text-center text-gray-500">Document not found</p>
      </Card>
    );
  }

  const isImage = document.mimeType?.startsWith('image/');
  const isPdf = document.mimeType === 'application/pdf';

  const statusColors: Record<string, 'default' | 'warning' | 'success' | 'info' | 'danger'> = {
    active: 'success',
    processing: 'warning',
    archived: 'default',
    deleted: 'danger',
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between p-4 border-b border-gray-200">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-medium text-gray-900 truncate max-w-md">
            {document.name}
          </h2>
          <Badge variant={statusColors[document.status] || 'default'} size="sm">
            {document.status}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => downloadData?.downloadUrl && window.open(downloadData.downloadUrl)}
          >
            Download
          </Button>
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="flex border-b border-gray-200">
        {(['preview', 'details', 'versions'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`
              px-4 py-2 text-sm font-medium capitalize
              ${activeTab === tab
                ? 'text-primary-600 border-b-2 border-primary-600'
                : 'text-gray-500 hover:text-gray-700'}
            `}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-auto p-4">
        {activeTab === 'preview' && (
          <div className="flex items-center justify-center h-full min-h-[400px]">
            {isImage && downloadData?.downloadUrl ? (
              <img
                src={downloadData.downloadUrl}
                alt={document.name}
                className="max-w-full max-h-full object-contain"
              />
            ) : isPdf && downloadData?.downloadUrl ? (
              <iframe
                src={downloadData.downloadUrl}
                className="w-full h-full min-h-[600px]"
                title={document.name}
              />
            ) : (
              <div className="text-center">
                <svg
                  className="mx-auto h-16 w-16 text-gray-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <p className="mt-2 text-sm text-gray-500">
                  Preview not available for this file type
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-4"
                  onClick={() => downloadData?.downloadUrl && window.open(downloadData.downloadUrl)}
                >
                  Download to view
                </Button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'details' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-3">File Information</h3>
              <dl className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs text-gray-500">File Size</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {formatFileSize(Number(document.size))}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">Type</dt>
                  <dd className="mt-1 text-sm text-gray-900">{document.mimeType}</dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">Uploaded</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {formatDate(document.createdAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">Modified</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {formatDate(document.updatedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-gray-500">Version</dt>
                  <dd className="mt-1 text-sm text-gray-900">{document.version}</dd>
                </div>
                {document.category && (
                  <div>
                    <dt className="text-xs text-gray-500">Category</dt>
                    <dd className="mt-1 text-sm text-gray-900 capitalize">
                      {document.category.replace(/_/g, ' ')}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {document.client && (
              <div>
                <h3 className="text-sm font-medium text-gray-900 mb-3">Client</h3>
                <p className="text-sm text-gray-900">{document.client.name}</p>
              </div>
            )}

            {document.folder && (
              <div>
                <h3 className="text-sm font-medium text-gray-900 mb-3">Location</h3>
                <p className="text-sm text-gray-900">{document.folder.path}</p>
              </div>
            )}

            {document.extractedFields && Object.keys(document.extractedFields).length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-gray-900 mb-3">Extracted Data</h3>
                <dl className="space-y-2">
                  {Object.entries(document.extractedFields).map(([key, value]) => (
                    <div key={key} className="flex justify-between">
                      <dt className="text-xs text-gray-500 capitalize">
                        {key.replace(/([A-Z])/g, ' $1').trim()}
                      </dt>
                      <dd className="text-sm text-gray-900">{String(value)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {document.tags && document.tags.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-gray-900 mb-3">Tags</h3>
                <div className="flex flex-wrap gap-2">
                  {document.tags.map((tag: string) => (
                    <Badge key={tag} variant="default" size="sm">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'versions' && (
          <div className="space-y-3">
            {versions?.map((version: any) => (
              <div
                key={version.id}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    Version {version.version}
                  </p>
                  <p className="text-xs text-gray-500">
                    {formatDate(version.createdAt)} by{' '}
                    {version.uploadedBy?.user?.firstName} {version.uploadedBy?.user?.lastName}
                  </p>
                </div>
                <div className="text-sm text-gray-500">
                  {formatFileSize(Number(version.size))}
                </div>
              </div>
            ))}
            {(!versions || versions.length === 0) && (
              <p className="text-sm text-gray-500 text-center py-4">
                No version history available
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
