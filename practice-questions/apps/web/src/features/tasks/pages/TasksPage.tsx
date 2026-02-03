import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
  Badge,
  Avatar,
  EmptyState,
  Skeleton,
  Checkbox,
} from '@canopy/ui';
import { formatDate, isOverdue, isToday, isTomorrow } from '@canopy/utils';
import { api } from '@/infrastructure/api/client';

export const TasksPage = () => {
  const [filter, setFilter] = useState<'all' | 'my' | 'overdue'>('all');

  const { data, isLoading } = useQuery({
    queryKey: ['tasks', { filter }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filter === 'overdue') {
        params.set('dueDateEnd', new Date().toISOString());
      }
      const { data } = await api.get(`/api/tasks?${params}`);
      return data;
    },
  });

  const priorityColors: Record<string, 'danger' | 'warning' | 'info' | 'default'> = {
    urgent: 'danger',
    high: 'warning',
    medium: 'info',
    low: 'default',
  };

  const statusLabels: Record<string, string> = {
    not_started: 'Not Started',
    in_progress: 'In Progress',
    waiting: 'Waiting',
    in_review: 'In Review',
    completed: 'Completed',
    cancelled: 'Cancelled',
  };

  const groupTasksByDueDate = (tasks: any[]) => {
    const groups: Record<string, any[]> = {
      overdue: [],
      today: [],
      tomorrow: [],
      this_week: [],
      later: [],
      no_date: [],
    };

    const now = new Date();
    const endOfWeek = new Date(now);
    endOfWeek.setDate(now.getDate() + (7 - now.getDay()));

    tasks?.forEach((task: any) => {
      if (!task.dueDate) {
        groups.no_date.push(task);
      } else {
        const dueDate = new Date(task.dueDate);
        if (isOverdue(dueDate)) {
          groups.overdue.push(task);
        } else if (isToday(dueDate)) {
          groups.today.push(task);
        } else if (isTomorrow(dueDate)) {
          groups.tomorrow.push(task);
        } else if (dueDate <= endOfWeek) {
          groups.this_week.push(task);
        } else {
          groups.later.push(task);
        }
      }
    });

    return groups;
  };

  const groupedTasks = groupTasksByDueDate(data?.data || []);

  const renderGroup = (title: string, tasks: any[], variant?: 'danger' | 'warning') => {
    if (tasks.length === 0) return null;

    return (
      <div className="mb-6">
        <h3 className={`text-sm font-medium mb-3 ${variant === 'danger' ? 'text-red-600' : variant === 'warning' ? 'text-orange-600' : 'text-gray-500'}`}>
          {title} ({tasks.length})
        </h3>
        <div className="space-y-2">
          {tasks.map((task: any) => (
            <TaskRow key={task.id} task={task} priorityColors={priorityColors} statusLabels={statusLabels} />
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tasks</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage your work and deadlines
          </p>
        </div>
        <Button>New Task</Button>
      </div>

      <div className="flex gap-2">
        {(['all', 'my', 'overdue'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 text-sm font-medium rounded-lg ${
              filter === f
                ? 'bg-primary-100 text-primary-700'
                : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
            }`}
          >
            {f === 'all' ? 'All Tasks' : f === 'my' ? 'My Tasks' : 'Overdue'}
          </button>
        ))}
      </div>

      <Card padding="md">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} height={60} />
            ))}
          </div>
        ) : data?.data?.length === 0 ? (
          <EmptyState
            title="No tasks found"
            description="Create a task to get started"
            action={{ label: 'New Task', onClick: () => {} }}
          />
        ) : (
          <>
            {renderGroup('Overdue', groupedTasks.overdue, 'danger')}
            {renderGroup('Today', groupedTasks.today, 'warning')}
            {renderGroup('Tomorrow', groupedTasks.tomorrow)}
            {renderGroup('This Week', groupedTasks.this_week)}
            {renderGroup('Later', groupedTasks.later)}
            {renderGroup('No Due Date', groupedTasks.no_date)}
          </>
        )}
      </Card>
    </div>
  );
};

const TaskRow = ({
  task,
  priorityColors,
  statusLabels,
}: {
  task: any;
  priorityColors: Record<string, 'danger' | 'warning' | 'info' | 'default'>;
  statusLabels: Record<string, string>;
}) => (
  <Link
    to={`/tasks/${task.id}`}
    className="flex items-center gap-4 p-3 rounded-lg border border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-colors"
  >
    <Checkbox checked={task.status === 'completed'} onChange={() => {}} />
    <div className="flex-1 min-w-0">
      <p className="text-sm font-medium text-gray-900 truncate">{task.title}</p>
      <div className="flex items-center gap-2 mt-1">
        {task.client && (
          <span className="text-xs text-gray-500">{task.client.name}</span>
        )}
        {task.dueDate && (
          <span className={`text-xs ${isOverdue(task.dueDate) ? 'text-red-600' : 'text-gray-500'}`}>
            Due {formatDate(task.dueDate, 'short')}
          </span>
        )}
      </div>
    </div>
    <Badge size="sm" variant={priorityColors[task.priority]}>
      {task.priority}
    </Badge>
    {task.assignee && (
      <Avatar
        name={`${task.assignee.user.firstName} ${task.assignee.user.lastName}`}
        src={task.assignee.user.avatarUrl}
        size="xs"
      />
    )}
  </Link>
);
