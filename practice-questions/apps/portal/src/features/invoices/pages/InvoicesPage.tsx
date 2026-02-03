import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Card, Badge, Skeleton } from '@canopy/ui';
import { formatCurrency, formatDate } from '@canopy/utils';
import { portalApi } from '@/infrastructure/api/client';

export const InvoicesPage = () => {
  const { data: invoices, isLoading } = useQuery({
    queryKey: ['portal-invoices'],
    queryFn: async () => {
      const { data } = await portalApi.get('/portal/invoices');
      return data;
    },
  });

  const statusColors: Record<string, 'default' | 'warning' | 'success' | 'danger' | 'info'> = {
    sent: 'info',
    viewed: 'info',
    partial: 'warning',
    paid: 'success',
    overdue: 'danger',
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Invoices</h1>
        <p className="mt-1 text-sm text-gray-500">
          View and pay your invoices
        </p>
      </div>

      <Card>
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} height={72} />
            ))}
          </div>
        ) : invoices?.length === 0 ? (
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
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No invoices</h3>
            <p className="mt-1 text-sm text-gray-500">
              You don't have any invoices yet.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {invoices?.map((invoice: any) => (
              <Link
                key={invoice.id}
                to={`/invoices/${invoice.id}`}
                className="block py-4 first:pt-0 last:pb-0 hover:bg-gray-50 -mx-6 px-6 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {invoice.invoiceNumber}
                    </p>
                    <div className="flex items-center gap-4 mt-1">
                      <span className="text-xs text-gray-500">
                        Issued {formatDate(invoice.issueDate, 'short')}
                      </span>
                      <span
                        className={`text-xs ${
                          invoice.status === 'overdue' ? 'text-red-600' : 'text-gray-500'
                        }`}
                      >
                        Due {formatDate(invoice.dueDate, 'short')}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">
                      {formatCurrency(Number(invoice.total))}
                    </p>
                    {Number(invoice.amountDue) > 0 && Number(invoice.amountDue) < Number(invoice.total) && (
                      <p className="text-xs text-orange-600">
                        {formatCurrency(Number(invoice.amountDue))} due
                      </p>
                    )}
                    <Badge
                      variant={statusColors[invoice.status] || 'default'}
                      size="sm"
                      className="mt-1"
                    >
                      {invoice.status}
                    </Badge>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
