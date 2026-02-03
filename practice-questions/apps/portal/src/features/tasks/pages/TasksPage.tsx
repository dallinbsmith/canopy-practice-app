import { useQuery } from '@tanstack/react-query';
import { Card, Badge, Skeleton } from '@canopy/ui';
import { formatDate } from '@canopy/utils';
import { portalApi } from '@/infrastructure/api/client';

export const TasksPage = () => {
  const { data: tasks, isLoading } = useQuery({
    queryKey: ['portal-tasks'],
    queryFn: async () => {
      const { data } = await portalApi.get('/portal/tasks');
      return data;
    },
  });

  const statusColors: Record<string, 'default' | 'warning' | 'success' | 'info'> = {
    pending: 'default',
    in_progress: 'info',
    review: 'warning',
    completed: 'success',
  };

  const priorityColors: Record<string, string> = {
    low: 'text-gray-500',
    medium: 'text-blue-600',
    high: 'text-orange-600',
    urgent: 'text-red-600',
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Tasks</h1>
        <p className="mt-1 text-sm text-gray-500">
          Work being done on your account
        </p>
      </div>

      <Card>
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} height={72} />
            ))}
          </div>
        ) : tasks?.length === 0 ? (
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
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
              />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No tasks</h3>
            <p className="mt-1 text-sm text-gray-500">
              There are no active tasks for your account.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {tasks?.map((task: any) => (
              <div key={task.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-medium text-gray-900">{task.title}</h3>
                      <Badge variant={statusColors[task.status] || 'default'} size="sm">
                        {task.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    {task.description && (
                      <p className="mt-1 text-sm text-gray-500 line-clamp-2">
                        {task.description}
                      </p>
                    )}
                    <div className="flex items-center gap-4 mt-2">
                      {task.dueDate && (
                        <span className="text-xs text-gray-500">
                          Due: {formatDate(task.dueDate, 'short')}
                        </span>
                      )}
                      <span className={`text-xs capitalize ${priorityColors[task.priority]}`}>
                        {task.priority} priority
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
