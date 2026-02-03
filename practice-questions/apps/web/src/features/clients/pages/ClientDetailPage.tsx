import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Card,
  CardHeader,
  CardContent,
  Badge,
  Avatar,
  Tabs,
  TabPanel,
  Skeleton,
  Button,
} from '@canopy/ui';
import { formatCurrency, formatDuration, formatDate } from '@canopy/utils';
import { api } from '@/infrastructure/api/client';
import { useState } from 'react';

export const ClientDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState('overview');

  const { data: client, isLoading } = useQuery({
    queryKey: ['clients', id],
    queryFn: async () => {
      const { data } = await api.get(`/api/clients/${id}`);
      return data;
    },
  });

  const { data: summary } = useQuery({
    queryKey: ['clients', id, 'summary'],
    queryFn: async () => {
      const { data } = await api.get(`/api/clients/${id}/summary`);
      return data;
    },
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton height={200} />
        <Skeleton height={400} />
      </div>
    );
  }

  if (!client) {
    return <div>Client not found</div>;
  }

  const statusColors: Record<string, 'success' | 'warning' | 'default' | 'danger'> = {
    active: 'success',
    prospect: 'warning',
    inactive: 'default',
    archived: 'danger',
  };

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'documents', label: 'Documents', badge: client._count?.documents },
    { id: 'tasks', label: 'Tasks', badge: client._count?.tasks },
    { id: 'time', label: 'Time', badge: client._count?.timeEntries },
    { id: 'billing', label: 'Billing', badge: client._count?.invoices },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Avatar name={client.name} size="xl" />
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">{client.name}</h1>
              <Badge variant={statusColors[client.status]} size="sm">
                {client.status}
              </Badge>
            </div>
            <p className="text-sm text-gray-500 capitalize">{client.type}</p>
            {client.email && (
              <p className="text-sm text-gray-500">{client.email}</p>
            )}
          </div>
        </div>
        <Button variant="secondary">Edit Client</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card padding="md">
          <div className="text-sm font-medium text-gray-500">Open Tasks</div>
          <div className="mt-1 text-2xl font-semibold">
            {summary?.tasks?.not_started + summary?.tasks?.in_progress || 0}
          </div>
        </Card>
        <Card padding="md">
          <div className="text-sm font-medium text-gray-500">Total Time</div>
          <div className="mt-1 text-2xl font-semibold">
            {formatDuration(summary?.time?.totalMinutes || 0)}
          </div>
        </Card>
        <Card padding="md">
          <div className="text-sm font-medium text-gray-500">Total Invoiced</div>
          <div className="mt-1 text-2xl font-semibold">
            {formatCurrency(summary?.billing?.totalInvoiced || 0)}
          </div>
        </Card>
        <Card padding="md">
          <div className="text-sm font-medium text-gray-500">Outstanding</div>
          <div className="mt-1 text-2xl font-semibold text-orange-600">
            {formatCurrency(summary?.billing?.totalOutstanding || 0)}
          </div>
        </Card>
      </div>

      <Card>
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        <TabPanel id="overview" activeTab={activeTab}>
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-3">Contact Information</h3>
              <dl className="space-y-2">
                {client.email && (
                  <div className="flex">
                    <dt className="w-24 text-sm text-gray-500">Email</dt>
                    <dd className="text-sm text-gray-900">{client.email}</dd>
                  </div>
                )}
                {client.phone && (
                  <div className="flex">
                    <dt className="w-24 text-sm text-gray-500">Phone</dt>
                    <dd className="text-sm text-gray-900">{client.phone}</dd>
                  </div>
                )}
                {client.website && (
                  <div className="flex">
                    <dt className="w-24 text-sm text-gray-500">Website</dt>
                    <dd className="text-sm text-gray-900">
                      <a href={client.website} target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline">
                        {client.website}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-3">Address</h3>
              {client.addressStreet1 ? (
                <address className="text-sm text-gray-900 not-italic">
                  {client.addressStreet1}<br />
                  {client.addressStreet2 && <>{client.addressStreet2}<br /></>}
                  {client.addressCity}, {client.addressState} {client.addressPostalCode}<br />
                  {client.addressCountry}
                </address>
              ) : (
                <p className="text-sm text-gray-500">No address on file</p>
              )}
            </div>

            {client.notes && (
              <div className="md:col-span-2">
                <h3 className="text-sm font-medium text-gray-500 mb-3">Notes</h3>
                <p className="text-sm text-gray-900 whitespace-pre-wrap">{client.notes}</p>
              </div>
            )}
          </div>
        </TabPanel>

        <TabPanel id="documents" activeTab={activeTab}>
          <div className="p-6">
            <p className="text-gray-500">Documents for this client will appear here.</p>
          </div>
        </TabPanel>

        <TabPanel id="tasks" activeTab={activeTab}>
          <div className="p-6">
            <p className="text-gray-500">Tasks for this client will appear here.</p>
          </div>
        </TabPanel>

        <TabPanel id="time" activeTab={activeTab}>
          <div className="p-6">
            <p className="text-gray-500">Time entries for this client will appear here.</p>
          </div>
        </TabPanel>

        <TabPanel id="billing" activeTab={activeTab}>
          <div className="p-6">
            <p className="text-gray-500">Invoices for this client will appear here.</p>
          </div>
        </TabPanel>
      </Card>
    </div>
  );
};
