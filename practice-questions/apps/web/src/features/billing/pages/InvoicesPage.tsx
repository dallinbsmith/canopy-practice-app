import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeader,
  TableCell,
  Badge,
  EmptyState,
  SkeletonTable,
} from '@canopy/ui';
import { formatCurrency, formatDate, isOverdue } from '@canopy/utils';
import { api } from '@/infrastructure/api/client';

export const InvoicesPage = () => {
  const { data: invoices, isLoading } = useQuery({
    queryKey: ['invoices'],
    queryFn: async () => {
      const { data } = await api.get('/api/billing/invoices');
      return data;
    },
  });

  const { data: arSummary } = useQuery({
    queryKey: ['ar-summary'],
    queryFn: async () => {
      const { data } = await api.get('/api/billing/ar-summary');
      return data;
    },
  });

  const statusColors: Record<string, 'default' | 'warning' | 'success' | 'danger' | 'info'> = {
    draft: 'default',
    sent: 'info',
    viewed: 'info',
    partial: 'warning',
    paid: 'success',
    overdue: 'danger',
    void: 'default',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Invoices</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage invoices and payments
          </p>
        </div>
        <Button>Create Invoice</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card padding="md">
          <div className="text-sm font-medium text-gray-500">Current</div>
          <div className="mt-1 text-xl font-semibold">
            {formatCurrency(arSummary?.current?.amount || 0)}
          </div>
          <div className="text-xs text-gray-400">{arSummary?.current?.count || 0} invoices</div>
        </Card>
        <Card padding="md">
          <div className="text-sm font-medium text-gray-500">1-30 Days</div>
          <div className="mt-1 text-xl font-semibold text-yellow-600">
            {formatCurrency(arSummary?.days1to30?.amount || 0)}
          </div>
          <div className="text-xs text-gray-400">{arSummary?.days1to30?.count || 0} invoices</div>
        </Card>
        <Card padding="md">
          <div className="text-sm font-medium text-gray-500">31-60 Days</div>
          <div className="mt-1 text-xl font-semibold text-orange-600">
            {formatCurrency(arSummary?.days31to60?.amount || 0)}
          </div>
          <div className="text-xs text-gray-400">{arSummary?.days31to60?.count || 0} invoices</div>
        </Card>
        <Card padding="md">
          <div className="text-sm font-medium text-gray-500">61-90 Days</div>
          <div className="mt-1 text-xl font-semibold text-red-500">
            {formatCurrency(arSummary?.days61to90?.amount || 0)}
          </div>
          <div className="text-xs text-gray-400">{arSummary?.days61to90?.count || 0} invoices</div>
        </Card>
        <Card padding="md">
          <div className="text-sm font-medium text-gray-500">90+ Days</div>
          <div className="mt-1 text-xl font-semibold text-red-700">
            {formatCurrency(arSummary?.over90?.amount || 0)}
          </div>
          <div className="text-xs text-gray-400">{arSummary?.over90?.count || 0} invoices</div>
        </Card>
      </div>

      <Card padding="none">
        {isLoading ? (
          <SkeletonTable rows={5} columns={6} />
        ) : invoices?.data?.length === 0 ? (
          <EmptyState
            title="No invoices yet"
            description="Create your first invoice to get started"
            action={{ label: 'Create Invoice', onClick: () => {} }}
          />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>Invoice #</TableHeader>
                <TableHeader>Client</TableHeader>
                <TableHeader>Issue Date</TableHeader>
                <TableHeader>Due Date</TableHeader>
                <TableHeader>Amount</TableHeader>
                <TableHeader>Status</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {invoices?.data?.map((invoice: any) => (
                <TableRow key={invoice.id} isClickable>
                  <TableCell>
                    <Link
                      to={`/invoices/${invoice.id}`}
                      className="font-medium text-primary-600 hover:text-primary-700"
                    >
                      {invoice.invoiceNumber}
                    </Link>
                  </TableCell>
                  <TableCell>{invoice.client.name}</TableCell>
                  <TableCell>{formatDate(invoice.issueDate, 'short')}</TableCell>
                  <TableCell className={isOverdue(invoice.dueDate) && invoice.status !== 'paid' ? 'text-red-600' : ''}>
                    {formatDate(invoice.dueDate, 'short')}
                  </TableCell>
                  <TableCell>
                    <div>
                      <div className="font-medium">{formatCurrency(Number(invoice.total))}</div>
                      {Number(invoice.amountDue) > 0 && Number(invoice.amountDue) < Number(invoice.total) && (
                        <div className="text-xs text-gray-500">
                          Due: {formatCurrency(Number(invoice.amountDue))}
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusColors[invoice.status]} size="sm">
                      {invoice.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
};
