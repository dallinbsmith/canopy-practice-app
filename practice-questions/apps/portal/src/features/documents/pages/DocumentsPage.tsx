import { useQuery } from '@tanstack/react-query';
import { Card, Skeleton, Button } from '@canopy/ui';
import { formatFileSize, formatDate } from '@canopy/utils';
import { portalApi } from '@/infrastructure/api/client';

export const DocumentsPage = () => {
  const { data: documents, isLoading } = useQuery({
    queryKey: ['portal-documents'],
    queryFn: async () => {
      const { data } = await portalApi.get('/portal/documents');
      return data;
    },
  });

  const downloadDocument = async (docId: string, fileName: string) => {
    const { data } = await portalApi.get(`/portal/documents/${docId}/download`);
    window.open(data.downloadUrl);
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType?.startsWith('image/')) {
      return 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z';
    }
    if (mimeType === 'application/pdf') {
      return 'M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z';
    }
    return 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Documents</h1>
        <p className="mt-1 text-sm text-gray-500">
          Files shared with you by your accountant
        </p>
      </div>

      <Card>
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} height={64} />
            ))}
          </div>
        ) : documents?.length === 0 ? (
          <div className="text-center py-12">
            <svg
              className="mx-auto h-12 w-12 text-gray-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1}
                d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
              />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No documents</h3>
            <p className="mt-1 text-sm text-gray-500">
              No documents have been shared with you yet.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {documents?.map((doc: any) => (
              <div
                key={doc.id}
                className="flex items-center justify-between py-4 first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-4">
                  <div className="flex-shrink-0">
                    <svg
                      className="w-10 h-10 text-gray-400"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d={getFileIcon(doc.mimeType)}
                      />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{doc.name}</p>
                    <div className="flex items-center gap-4 mt-1">
                      <span className="text-xs text-gray-500">
                        {formatFileSize(Number(doc.size))}
                      </span>
                      <span className="text-xs text-gray-500">
                        Uploaded {formatDate(doc.createdAt, 'short')}
                      </span>
                      {doc.category && (
                        <span className="text-xs text-gray-500 capitalize">
                          {doc.category.replace(/_/g, ' ')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => downloadDocument(doc.id, doc.name)}
                >
                  Download
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
