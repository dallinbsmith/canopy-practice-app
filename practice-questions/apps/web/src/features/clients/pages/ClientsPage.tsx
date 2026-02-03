import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Button,
  Input,
  Card,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeader,
  TableCell,
  Badge,
  Avatar,
  EmptyState,
  SkeletonTable,
} from '@canopy/ui';
import { api } from '@/infrastructure/api/client';
import { useDebounce } from '@canopy/ui';
import { CreateClientModal } from '../components/CreateClientModal';

export const ClientsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [showCreateModal, setShowCreateModal] = useState(searchParams.get('new') === 'true');

  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['clients', { search: debouncedSearch }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      const { data } = await api.get(`/api/clients?${params}`);
      return data;
    },
  });

  const statusColors: Record<string, 'success' | 'warning' | 'default' | 'danger'> = {
    active: 'success',
    prospect: 'warning',
    inactive: 'default',
    archived: 'danger',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Clients</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage your clients and their information
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>Add Client</Button>
      </div>

      <Card padding="none">
        <div className="p-4 border-b border-gray-200">
          <Input
            placeholder="Search clients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-md"
          />
        </div>

        {isLoading ? (
          <SkeletonTable rows={5} columns={5} />
        ) : data?.data?.length === 0 ? (
          <EmptyState
            title="No clients found"
            description={search ? 'Try adjusting your search' : 'Get started by adding your first client'}
            action={
              !search
                ? { label: 'Add Client', onClick: () => setShowCreateModal(true) }
                : undefined
            }
          />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>Client</TableHeader>
                <TableHeader>Type</TableHeader>
                <TableHeader>Status</TableHeader>
                <TableHeader>Assigned To</TableHeader>
                <TableHeader>Open Tasks</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.data?.map((client: any) => (
                <TableRow key={client.id} isClickable>
                  <TableCell>
                    <Link
                      to={`/clients/${client.id}`}
                      className="flex items-center gap-3"
                    >
                      <Avatar name={client.name} size="sm" />
                      <div>
                        <div className="font-medium text-gray-900">{client.name}</div>
                        {client.email && (
                          <div className="text-sm text-gray-500">{client.email}</div>
                        )}
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell className="capitalize">{client.type}</TableCell>
                  <TableCell>
                    <Badge variant={statusColors[client.status]} size="sm">
                      {client.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {client.assignedUser ? (
                      <div className="flex items-center gap-2">
                        <Avatar
                          name={`${client.assignedUser.user.firstName} ${client.assignedUser.user.lastName}`}
                          src={client.assignedUser.user.avatarUrl}
                          size="xs"
                        />
                        <span className="text-sm">
                          {client.assignedUser.user.firstName} {client.assignedUser.user.lastName}
                        </span>
                      </div>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {client._count?.tasks > 0 ? (
                      <Badge variant="warning" size="sm">
                        {client._count.tasks}
                      </Badge>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {showCreateModal && (
        <CreateClientModal
          onClose={() => {
            setShowCreateModal(false);
            searchParams.delete('new');
            setSearchParams(searchParams);
          }}
          onSuccess={() => {
            refetch();
            setShowCreateModal(false);
          }}
        />
      )}
    </div>
  );
};
