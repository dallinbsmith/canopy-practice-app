import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card, Badge, Avatar, Skeleton, Button, Checkbox } from '@canopy/ui';
import { formatDate, formatDuration } from '@canopy/utils';
import { api } from '@/infrastructure/api/client';

export const TaskDetailPage = () => {
  const { id } = useParams<{ id: string }>();

  const { data: task, isLoading } = useQuery({
    queryKey: ['tasks', id],
    queryFn: async () => {
      const { data } = await api.get(`/api/tasks/${id}`);
      return data;
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton height={100} />
        <Skeleton height={400} />
      </div>
    );
  }

  if (!task) {
    return <div>Task not found</div>;
  }

  const priorityColors: Record<string, 'danger' | 'warning' | 'info' | 'default'> = {
    urgent: 'danger',
    high: 'warning',
    medium: 'info',
    low: 'default',
  };

  const statusColors: Record<string, 'default' | 'warning' | 'success' | 'info'> = {
    not_started: 'default',
    in_progress: 'info',
    waiting: 'warning',
    in_review: 'info',
    completed: 'success',
    cancelled: 'default',
  };

  const checklist = task.checklistItems as Array<{
    id: string;
    title: string;
    isCompleted: boolean;
  }>;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Badge variant={statusColors[task.status]} size="sm">
              {task.status.replace('_', ' ')}
            </Badge>
            <Badge variant={priorityColors[task.priority]} size="sm">
              {task.priority}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{task.title}</h1>
          {task.client && (
            <p className="text-sm text-gray-500 mt-1">
              Client: {task.client.name}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary">Edit</Button>
          <Button>Mark Complete</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {task.description && (
            <Card>
              <h3 className="text-sm font-medium text-gray-900 mb-3">Description</h3>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{task.description}</p>
            </Card>
          )}

          {checklist.length > 0 && (
            <Card>
              <h3 className="text-sm font-medium text-gray-900 mb-3">
                Checklist ({checklist.filter((i) => i.isCompleted).length}/{checklist.length})
              </h3>
              <div className="space-y-2">
                {checklist.map((item) => (
                  <div key={item.id} className="flex items-center gap-3">
                    <Checkbox checked={item.isCompleted} onChange={() => {}} />
                    <span className={item.isCompleted ? 'text-gray-400 line-through' : 'text-gray-700'}>
                      {item.title}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {task.timeEntries?.length > 0 && (
            <Card>
              <h3 className="text-sm font-medium text-gray-900 mb-3">Recent Time Entries</h3>
              <div className="space-y-2">
                {task.timeEntries.map((entry: any) => (
                  <div key={entry.id} className="flex items-center justify-between text-sm">
                    <span className="text-gray-700">{entry.description || 'No description'}</span>
                    <span className="text-gray-500">{formatDuration(entry.durationMinutes)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <h3 className="text-sm font-medium text-gray-900 mb-4">Details</h3>
            <dl className="space-y-3">
              <div>
                <dt className="text-xs text-gray-500">Assignee</dt>
                <dd className="mt-1">
                  {task.assignee ? (
                    <div className="flex items-center gap-2">
                      <Avatar
                        name={`${task.assignee.user.firstName} ${task.assignee.user.lastName}`}
                        src={task.assignee.user.avatarUrl}
                        size="sm"
                      />
                      <span className="text-sm text-gray-900">
                        {task.assignee.user.firstName} {task.assignee.user.lastName}
                      </span>
                    </div>
                  ) : (
                    <span className="text-sm text-gray-400">Unassigned</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Due Date</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {task.dueDate ? formatDate(task.dueDate) : 'No due date'}
                </dd>
              </div>
              {task.estimatedMinutes && (
                <div>
                  <dt className="text-xs text-gray-500">Estimated Time</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {formatDuration(task.estimatedMinutes)}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-gray-500">Created</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {formatDate(task.createdAt)}
                </dd>
              </div>
            </dl>
          </Card>

          {task.tags?.length > 0 && (
            <Card>
              <h3 className="text-sm font-medium text-gray-900 mb-3">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {task.tags.map((tag: string) => (
                  <Badge key={tag} variant="default" size="sm">
                    {tag}
                  </Badge>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
