import { useQuery } from '@tanstack/react-query';
import { Card, CardHeader, Skeleton } from '@canopy/ui';
import { formatCurrency, formatDuration } from '@canopy/utils';
import { api } from '@/infrastructure/api/client';

export const ReportsPage = () => {
  const { data: timeByClient, isLoading: timeLoading } = useQuery({
    queryKey: ['analytics', 'time-by-client'],
    queryFn: async () => {
      const { data } = await api.get('/api/analytics/time-by-client');
      return data;
    },
  });

  const { data: revenueTrend, isLoading: revenueLoading } = useQuery({
    queryKey: ['analytics', 'revenue-trend'],
    queryFn: async () => {
      const { data } = await api.get('/api/analytics/revenue-trend');
      return data;
    },
  });

  const { data: taskCompletion, isLoading: taskLoading } = useQuery({
    queryKey: ['analytics', 'task-completion'],
    queryFn: async () => {
      const { data } = await api.get('/api/analytics/task-completion');
      return data;
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
        <p className="mt-1 text-sm text-gray-500">
          Insights and analytics for your practice
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader
            title="Time by Client"
            description="Top clients by hours logged"
          />
          {timeLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} height={40} />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {timeByClient?.map((item: any) => (
                <div key={item.client?.id} className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {item.client?.name || 'Unknown'}
                    </p>
                    <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                      <div
                        className="bg-primary-600 h-2 rounded-full"
                        style={{
                          width: `${Math.min(100, (item.totalMinutes / (timeByClient[0]?.totalMinutes || 1)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div className="ml-4 text-right">
                    <p className="text-sm font-medium text-gray-900">
                      {formatDuration(item.totalMinutes)}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatCurrency(item.totalAmount)}
                    </p>
                  </div>
                </div>
              ))}
              {(!timeByClient || timeByClient.length === 0) && (
                <p className="text-sm text-gray-500 text-center py-4">No data available</p>
              )}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Task Completion"
            description="Task status breakdown"
          />
          {taskLoading ? (
            <div className="space-y-3">
              <Skeleton height={100} />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                {Object.entries(taskCompletion?.byStatus || {}).map(([status, count]) => (
                  <div key={status} className="text-center p-3 bg-gray-50 rounded-lg">
                    <p className="text-2xl font-bold text-gray-900">{count as number}</p>
                    <p className="text-xs text-gray-500 capitalize">{status.replace('_', ' ')}</p>
                  </div>
                ))}
              </div>
              <div className="pt-4 border-t border-gray-200">
                <p className="text-sm text-gray-600">
                  <span className="font-medium text-gray-900">{taskCompletion?.completedInPeriod || 0}</span> tasks
                  completed in the last 30 days
                </p>
              </div>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader
            title="Revenue Trend"
            description="Monthly invoiced vs collected"
          />
          {revenueLoading ? (
            <Skeleton height={200} />
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-12 gap-2">
                {revenueTrend?.map((month: any) => {
                  const maxAmount = Math.max(
                    ...revenueTrend.map((m: any) => Math.max(m.invoiced, m.collected))
                  );
                  const invoicedHeight = maxAmount > 0 ? (month.invoiced / maxAmount) * 150 : 0;
                  const collectedHeight = maxAmount > 0 ? (month.collected / maxAmount) * 150 : 0;

                  return (
                    <div key={month.month} className="flex flex-col items-center">
                      <div className="flex gap-1 items-end h-[150px]">
                        <div
                          className="w-3 bg-blue-200 rounded-t"
                          style={{ height: `${invoicedHeight}px` }}
                          title={`Invoiced: ${formatCurrency(month.invoiced)}`}
                        />
                        <div
                          className="w-3 bg-green-500 rounded-t"
                          style={{ height: `${collectedHeight}px` }}
                          title={`Collected: ${formatCurrency(month.collected)}`}
                        />
                      </div>
                      <p className="text-xs text-gray-500 mt-2">
                        {new Date(month.month + '-01').toLocaleDateString('en-US', { month: 'short' })}
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-center gap-6 pt-2">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-blue-200 rounded" />
                  <span className="text-xs text-gray-600">Invoiced</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-green-500 rounded" />
                  <span className="text-xs text-gray-600">Collected</span>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
