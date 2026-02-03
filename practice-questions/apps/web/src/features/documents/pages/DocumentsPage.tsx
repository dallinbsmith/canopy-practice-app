import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  Input,
  Card,
  Badge,
  EmptyState,
  Skeleton,
  FileUpload,
} from '@canopy/ui';
import { formatFileSize, formatRelativeTime } from '@canopy/utils';
import { api } from '@/infrastructure/api/client';

export const DocumentsPage = () => {
  const [search, setSearch] = useState('');
  const [currentFolder, setCurrentFolder] = useState<string | null>(null);

  const { data: folders, isLoading: foldersLoading } = useQuery({
    queryKey: ['folders', currentFolder],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('parentId', currentFolder || 'root');
      const { data } = await api.get(`/api/documents/folders?${params}`);
      return data;
    },
  });

  const { data: documents, isLoading: docsLoading } = useQuery({
    queryKey: ['documents', { search, folderId: currentFolder }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (currentFolder) params.set('folderId', currentFolder);
      else params.set('folderId', 'root');
      const { data } = await api.get(`/api/documents?${params}`);
      return data;
    },
  });

  const handleFilesSelected = async (files: File[]) => {
    console.log('Files selected:', files);
  };

  const isLoading = foldersLoading || docsLoading;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Documents</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage and organize your files
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary">New Folder</Button>
          <Button>Upload Files</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1">
          <Card padding="none">
            <div className="p-3 border-b border-gray-200">
              <h3 className="text-sm font-medium text-gray-900">Folders</h3>
            </div>
            <nav className="p-2">
              <button
                onClick={() => setCurrentFolder(null)}
                className={`w-full text-left px-3 py-2 text-sm rounded-lg ${
                  !currentFolder ? 'bg-primary-50 text-primary-700' : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                All Documents
              </button>
              {folders?.map((folder: any) => (
                <button
                  key={folder.id}
                  onClick={() => setCurrentFolder(folder.id)}
                  className={`w-full text-left px-3 py-2 text-sm rounded-lg flex items-center justify-between ${
                    currentFolder === folder.id
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <span>{folder.name}</span>
                  {folder._count?.documents > 0 && (
                    <Badge size="sm" variant="default">
                      {folder._count.documents}
                    </Badge>
                  )}
                </button>
              ))}
            </nav>
          </Card>
        </div>

        <div className="lg:col-span-3">
          <Card padding="none">
            <div className="p-4 border-b border-gray-200">
              <Input
                placeholder="Search documents..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {isLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} height={60} />
                ))}
              </div>
            ) : documents?.data?.length === 0 ? (
              <div className="p-8">
                <FileUpload
                  onFilesSelected={handleFilesSelected}
                  multiple
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                />
              </div>
            ) : (
              <div className="divide-y divide-gray-200">
                {documents?.data?.map((doc: any) => (
                  <div
                    key={doc.id}
                    className="p-4 flex items-center gap-4 hover:bg-gray-50 cursor-pointer"
                  >
                    <DocumentIcon mimeType={doc.mimeType} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {doc.name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatFileSize(Number(doc.size))} • {formatRelativeTime(doc.createdAt)}
                      </p>
                    </div>
                    {doc.category && (
                      <Badge size="sm" variant="info">
                        {doc.category.replace('_', ' ')}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

const DocumentIcon = ({ mimeType }: { mimeType: string }) => {
  const getColor = () => {
    if (mimeType.includes('pdf')) return 'text-red-500';
    if (mimeType.includes('word') || mimeType.includes('document')) return 'text-blue-500';
    if (mimeType.includes('sheet') || mimeType.includes('excel')) return 'text-green-500';
    if (mimeType.includes('image')) return 'text-purple-500';
    return 'text-gray-400';
  };

  return (
    <div className={`w-10 h-10 flex items-center justify-center rounded-lg bg-gray-100 ${getColor()}`}>
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
        />
      </svg>
    </div>
  );
};
