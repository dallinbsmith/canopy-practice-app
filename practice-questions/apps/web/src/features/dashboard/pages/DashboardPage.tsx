import { useQuery } from '@tanstack/react-query';
import { Card, CardHeader, CardContent, Skeleton, Badge } from '@canopy/ui';
import { formatCurrency, formatDuration } from '@canopy/utils';
import { api } from '@/infrastructure/api/client';

export const DashboardPage = () => {
  const { data: overview, isLoading } = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: async () => {
      const { data } = await api.get('/api/analytics/overview');
      return data;
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">Overview of your practice</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} height={120} />
          ))}
        </div>
      </div>
    );
  }

  const stats = [
    {
      name: 'Active Clients',
      value: overview?.clients?.active || 0,
      change: null,
    },
    {
      name: 'Revenue This Month',
      value: formatCurrency(overview?.revenue?.thisMonth || 0),
      change: overview?.revenue?.change
        ? `${overview.revenue.change > 0 ? '+' : ''}${overview.revenue.change.toFixed(1)}%`
        : null,
      changeType: overview?.revenue?.change > 0 ? 'positive' : 'negative',
    },
    {
      name: 'Time Logged',
      value: formatDuration(overview?.time?.thisMonth?.minutes || 0),
      subtext: formatCurrency(overview?.time?.thisMonth?.amount || 0),
    },
    {
      name: 'Outstanding AR',
      value: formatCurrency(overview?.billing?.arBalance || 0),
      subtext: `${overview?.billing?.overdueInvoices || 0} overdue invoices`,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">Overview of your practice</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card key={stat.name} padding="md">
            <div className="text-sm font-medium text-gray-500">{stat.name}</div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-semibold text-gray-900">{stat.value}</span>
              {stat.change && (
                <Badge
                  variant={stat.changeType === 'positive' ? 'success' : 'danger'}
                  size="sm"
                >
                  {stat.change}
                </Badge>
              )}
            </div>
            {stat.subtext && (
              <div className="mt-1 text-sm text-gray-500">{stat.subtext}</div>
            )}
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader
            title="Tasks Overview"
            description="Your open and overdue tasks"
          />
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Open Tasks</span>
                <span className="text-lg font-semibold">{overview?.tasks?.open || 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Overdue Tasks</span>
                <span className="text-lg font-semibold text-red-600">
                  {overview?.tasks?.overdue || 0}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Quick Actions"
            description="Common tasks"
          />
          <CardContent>
            <div className="grid grid-cols-2 gap-2">
              <QuickActionButton href="/tasks?new=true">
                New Task
              </QuickActionButton>
              <QuickActionButton href="/time?timer=true">
                Start Timer
              </QuickActionButton>
              <QuickActionButton href="/clients?new=true">
                Add Client
              </QuickActionButton>
              <QuickActionButton href="/invoices?new=true">
                Create Invoice
              </QuickActionButton>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

const QuickActionButton = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a
    href={href}
    className="flex items-center justify-center px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
  >
    {children}
  </a>
);
