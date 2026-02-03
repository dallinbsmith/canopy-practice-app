import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card, Badge, Skeleton, Button } from '@canopy/ui';
import { formatCurrency, formatDate } from '@canopy/utils';
import { portalApi } from '@/infrastructure/api/client';

export const InvoiceDetailPage = () => {
  const { id } = useParams<{ id: string }>();

  const { data: invoice, isLoading } = useQuery({
    queryKey: ['portal-invoice', id],
    queryFn: async () => {
      const { data } = await portalApi.get(`/portal/invoices/${id}`);
      return data;
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton height={60} />
        <Skeleton height={400} />
      </div>
    );
  }

  if (!invoice) {
    return (
      <Card padding="lg">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900">Invoice not found</h2>
          <Link to="/invoices" className="text-primary-600 hover:text-primary-700 mt-2 inline-block">
            Back to invoices
          </Link>
        </div>
      </Card>
    );
  }

  const statusColors: Record<string, 'default' | 'warning' | 'success' | 'danger' | 'info'> = {
    sent: 'info',
    viewed: 'info',
    partial: 'warning',
    paid: 'success',
    overdue: 'danger',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link
            to="/invoices"
            className="text-sm text-gray-500 hover:text-gray-700 mb-2 inline-block"
          >
            ← Back to invoices
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900">{invoice.invoiceNumber}</h1>
            <Badge variant={statusColors[invoice.status] || 'default'}>
              {invoice.status}
            </Badge>
          </div>
        </div>
        {['sent', 'viewed', 'partial', 'overdue'].includes(invoice.status) && (
          <Button>Pay Now</Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <div className="mb-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                {invoice.firm?.name}
              </h3>
              {invoice.firm?.address && (
                <p className="text-sm text-gray-500">{invoice.firm.address}</p>
              )}
              {invoice.firm?.email && (
                <p className="text-sm text-gray-500">{invoice.firm.email}</p>
              )}
            </div>

            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 text-sm font-medium text-gray-500">Description</th>
                  <th className="text-right py-3 text-sm font-medium text-gray-500">Qty</th>
                  <th className="text-right py-3 text-sm font-medium text-gray-500">Rate</th>
                  <th className="text-right py-3 text-sm font-medium text-gray-500">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {invoice.lineItems?.map((item: any) => (
                  <tr key={item.id}>
                    <td className="py-3 text-sm text-gray-900">{item.description}</td>
                    <td className="py-3 text-sm text-gray-900 text-right">{item.quantity}</td>
                    <td className="py-3 text-sm text-gray-900 text-right">
                      {formatCurrency(Number(item.unitPrice))}
                    </td>
                    <td className="py-3 text-sm font-medium text-gray-900 text-right">
                      {formatCurrency(Number(item.amount))}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-gray-200">
                <tr>
                  <td colSpan={3} className="py-3 text-sm text-gray-500 text-right">Subtotal</td>
                  <td className="py-3 text-sm font-medium text-gray-900 text-right">
                    {formatCurrency(Number(invoice.subtotal))}
                  </td>
                </tr>
                {Number(invoice.discountAmount) > 0 && (
                  <tr>
                    <td colSpan={3} className="py-2 text-sm text-gray-500 text-right">Discount</td>
                    <td className="py-2 text-sm text-green-600 text-right">
                      -{formatCurrency(Number(invoice.discountAmount))}
                    </td>
                  </tr>
                )}
                {Number(invoice.taxAmount) > 0 && (
                  <tr>
                    <td colSpan={3} className="py-2 text-sm text-gray-500 text-right">Tax</td>
                    <td className="py-2 text-sm text-gray-900 text-right">
                      {formatCurrency(Number(invoice.taxAmount))}
                    </td>
                  </tr>
                )}
                <tr className="border-t border-gray-200">
                  <td colSpan={3} className="py-3 text-base font-medium text-gray-900 text-right">Total</td>
                  <td className="py-3 text-base font-bold text-gray-900 text-right">
                    {formatCurrency(Number(invoice.total))}
                  </td>
                </tr>
                {Number(invoice.amountPaid) > 0 && (
                  <>
                    <tr>
                      <td colSpan={3} className="py-2 text-sm text-gray-500 text-right">Paid</td>
                      <td className="py-2 text-sm text-green-600 text-right">
                        -{formatCurrency(Number(invoice.amountPaid))}
                      </td>
                    </tr>
                    <tr className="border-t border-gray-200">
                      <td colSpan={3} className="py-3 text-base font-medium text-gray-900 text-right">Amount Due</td>
                      <td className="py-3 text-base font-bold text-orange-600 text-right">
                        {formatCurrency(Number(invoice.amountDue))}
                      </td>
                    </tr>
                  </>
                )}
              </tfoot>
            </table>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <h3 className="text-sm font-medium text-gray-900 mb-4">Invoice Details</h3>
            <dl className="space-y-3">
              <div>
                <dt className="text-xs text-gray-500">Issue Date</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {formatDate(invoice.issueDate)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Due Date</dt>
                <dd className={`mt-1 text-sm ${invoice.status === 'overdue' ? 'text-red-600' : 'text-gray-900'}`}>
                  {formatDate(invoice.dueDate)}
                </dd>
              </div>
            </dl>
          </Card>

          {invoice.payments?.length > 0 && (
            <Card>
              <h3 className="text-sm font-medium text-gray-900 mb-4">Payments</h3>
              <div className="space-y-3">
                {invoice.payments.map((payment: any) => (
                  <div key={payment.id} className="flex justify-between items-center">
                    <div>
                      <div className="text-sm text-gray-900 capitalize">
                        {payment.method.replace('_', ' ')}
                      </div>
                      <div className="text-xs text-gray-500">
                        {formatDate(payment.paidAt, 'short')}
                      </div>
                    </div>
                    <div className="text-sm font-medium text-green-600">
                      {formatCurrency(Number(payment.amount))}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
