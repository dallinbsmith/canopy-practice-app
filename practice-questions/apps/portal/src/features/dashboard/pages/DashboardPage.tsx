import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Card, Badge, Skeleton } from '@canopy/ui';
import { formatCurrency, formatDate } from '@canopy/utils';
import { usePortalAuth } from '@/app/providers/PortalAuthProvider';
import { portalApi } from '@/infrastructure/api/client';

export const DashboardPage = () => {
  const { user } = usePortalAuth();

  const { data: invoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ['portal-invoices'],
    queryFn: async () => {
      const { data } = await portalApi.get('/portal/invoices');
      return data;
    },
  });

  const { data: documents, isLoading: documentsLoading } = useQuery({
    queryKey: ['portal-documents'],
    queryFn: async () => {
      const { data } = await portalApi.get('/portal/documents');
      return data;
    },
  });

  const { data: tasks, isLoading: tasksLoading } = useQuery({
    queryKey: ['portal-tasks'],
    queryFn: async () => {
      const { data } = await portalApi.get('/portal/tasks');
      return data;
    },
  });

  const outstandingInvoices = invoices?.filter(
    (inv: any) => ['sent', 'viewed', 'partial', 'overdue'].includes(inv.status)
  ) || [];

  const totalDue = outstandingInvoices.reduce(
    (sum: number, inv: any) => sum + Number(inv.amountDue),
    0
  );

  const activeTasks = tasks?.filter(
    (t: any) => !['completed', 'cancelled'].includes(t.status)
  ) || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome, {user?.firstName}
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Here's an overview of your account with {user?.firm.name}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card padding="lg">
          <div className="text-sm font-medium text-gray-500">Outstanding Balance</div>
          <div className="mt-2 text-3xl font-bold text-gray-900">
            {formatCurrency(totalDue)}
          </div>
          <div className="mt-1 text-sm text-gray-500">
            {outstandingInvoices.length} invoice{outstandingInvoices.length !== 1 ? 's' : ''}
          </div>
        </Card>

        <Card padding="lg">
          <div className="text-sm font-medium text-gray-500">Documents</div>
          <div className="mt-2 text-3xl font-bold text-gray-900">
            {documents?.length || 0}
          </div>
          <div className="mt-1 text-sm text-gray-500">
            Files shared with you
          </div>
        </Card>

        <Card padding="lg">
          <div className="text-sm font-medium text-gray-500">Active Tasks</div>
          <div className="mt-2 text-3xl font-bold text-gray-900">
            {activeTasks.length}
          </div>
          <div className="mt-1 text-sm text-gray-500">
            Items in progress
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-gray-900">Recent Invoices</h2>
            <Link
              to="/invoices"
              className="text-sm text-primary-600 hover:text-primary-700"
            >
              View all
            </Link>
          </div>

          {invoicesLoading ? (
            <div className="space-y-3">
              <Skeleton height={48} />
              <Skeleton height={48} />
              <Skeleton height={48} />
            </div>
          ) : invoices?.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">
              No invoices yet
            </p>
          ) : (
            <div className="space-y-3">
              {invoices?.slice(0, 5).map((invoice: any) => (
                <Link
                  key={invoice.id}
                  to={`/invoices/${invoice.id}`}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {invoice.invoiceNumber}
                    </p>
                    <p className="text-xs text-gray-500">
                      Due {formatDate(invoice.dueDate, 'short')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">
                      {formatCurrency(Number(invoice.total))}
                    </p>
                    <Badge
                      size="sm"
                      variant={
                        invoice.status === 'paid'
                          ? 'success'
                          : invoice.status === 'overdue'
                          ? 'danger'
                          : 'default'
                      }
                    >
                      {invoice.status}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-gray-900">Recent Documents</h2>
            <Link
              to="/documents"
              className="text-sm text-primary-600 hover:text-primary-700"
            >
              View all
            </Link>
          </div>

          {documentsLoading ? (
            <div className="space-y-3">
              <Skeleton height={48} />
              <Skeleton height={48} />
              <Skeleton height={48} />
            </div>
          ) : documents?.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">
              No documents shared yet
            </p>
          ) : (
            <div className="space-y-3">
              {documents?.slice(0, 5).map((doc: any) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <svg
                      className="w-8 h-8 text-gray-400"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                      />
                    </svg>
                    <div>
                      <p className="text-sm font-medium text-gray-900 truncate max-w-[200px]">
                        {doc.name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatDate(doc.createdAt, 'short')}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
