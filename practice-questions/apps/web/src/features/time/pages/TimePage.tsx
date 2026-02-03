import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  Card,
  Badge,
  Avatar,
  EmptyState,
  Skeleton,
} from '@canopy/ui';
import { formatDuration, formatDate, formatCurrency } from '@canopy/utils';
import { api } from '@/infrastructure/api/client';
import { useToast } from '@/app/providers/ToastProvider';

export const TimePage = () => {
  const queryClient = useQueryClient();
  const { success } = useToast();
  const [timerDescription, setTimerDescription] = useState('');

  const { data: timer } = useQuery({
    queryKey: ['timer'],
    queryFn: async () => {
      const { data } = await api.get('/api/time/timer');
      return data;
    },
    refetchInterval: 1000,
  });

  const { data: entries, isLoading } = useQuery({
    queryKey: ['time-entries'],
    queryFn: async () => {
      const { data } = await api.get('/api/time');
      return data;
    },
  });

  const { data: summary } = useQuery({
    queryKey: ['time-summary'],
    queryFn: async () => {
      const { data } = await api.get('/api/time/summary');
      return data;
    },
  });

  const startTimer = useMutation({
    mutationFn: async () => {
      const { data } = await api.post('/api/time/timer/start', {
        description: timerDescription,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timer'] });
      setTimerDescription('');
    },
  });

  const stopTimer = useMutation({
    mutationFn: async () => {
      const { data } = await api.post('/api/time/timer/stop');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['timer'] });
      queryClient.invalidateQueries({ queryKey: ['time-entries'] });
      queryClient.invalidateQueries({ queryKey: ['time-summary'] });
      success('Time entry saved', 'Your time has been recorded.');
    },
  });

  const getElapsedTime = () => {
    if (!timer) return 0;
    const elapsed = timer.accumulatedSeconds || 0;
    if (timer.status === 'running' && timer.startedAt) {
      const runningTime = Math.floor((Date.now() - new Date(timer.startedAt).getTime()) / 1000);
      return elapsed + runningTime;
    }
    return elapsed;
  };

  const formatTimerDisplay = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Time Tracking</h1>
          <p className="mt-1 text-sm text-gray-500">
            Track your billable hours
          </p>
        </div>
        <Button>Manual Entry</Button>
      </div>

      <Card padding="lg">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <input
              type="text"
              value={timer?.description || timerDescription}
              onChange={(e) => setTimerDescription(e.target.value)}
              placeholder="What are you working on?"
              className="w-full text-lg border-0 focus:ring-0 p-0 placeholder-gray-400"
              disabled={!!timer}
            />
          </div>
          <div className="flex items-center gap-4">
            <span className="text-3xl font-mono font-bold text-gray-900">
              {formatTimerDisplay(getElapsedTime())}
            </span>
            {timer ? (
              <Button
                variant="danger"
                onClick={() => stopTimer.mutate()}
                isLoading={stopTimer.isPending}
              >
                Stop
              </Button>
            ) : (
              <Button
                onClick={() => startTimer.mutate()}
                isLoading={startTimer.isPending}
              >
                Start
              </Button>
            )}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card padding="md">
          <div className="text-sm font-medium text-gray-500">Total Time</div>
          <div className="mt-1 text-2xl font-semibold">
            {formatDuration(summary?.totalMinutes || 0)}
          </div>
        </Card>
        <Card padding="md">
          <div className="text-sm font-medium text-gray-500">Billable</div>
          <div className="mt-1 text-2xl font-semibold">
            {formatDuration(summary?.billableMinutes || 0)}
          </div>
        </Card>
        <Card padding="md">
          <div className="text-sm font-medium text-gray-500">Billed</div>
          <div className="mt-1 text-2xl font-semibold text-green-600">
            {formatCurrency(summary?.billedAmount || 0)}
          </div>
        </Card>
        <Card padding="md">
          <div className="text-sm font-medium text-gray-500">Unbilled</div>
          <div className="mt-1 text-2xl font-semibold text-orange-600">
            {formatCurrency(summary?.unbilledAmount || 0)}
          </div>
        </Card>
      </div>

      <Card padding="none">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-lg font-medium text-gray-900">Recent Time Entries</h2>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} height={60} />
            ))}
          </div>
        ) : entries?.data?.length === 0 ? (
          <EmptyState
            title="No time entries"
            description="Start the timer or add a manual entry"
          />
        ) : (
          <div className="divide-y divide-gray-200">
            {entries?.data?.map((entry: any) => (
              <div key={entry.id} className="p-4 flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">
                    {entry.description || 'No description'}
                  </p>
                  <div className="flex items-center gap-3 mt-1">
                    {entry.client && (
                      <span className="text-xs text-gray-500">{entry.client.name}</span>
                    )}
                    {entry.task && (
                      <span className="text-xs text-gray-500">{entry.task.title}</span>
                    )}
                    <span className="text-xs text-gray-400">
                      {formatDate(entry.date, 'short')}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-gray-900">
                    {formatDuration(entry.durationMinutes)}
                  </p>
                  {entry.amount && (
                    <p className="text-xs text-gray-500">
                      {formatCurrency(Number(entry.amount))}
                    </p>
                  )}
                </div>
                <Badge size="sm" variant={entry.billed ? 'success' : entry.billable ? 'warning' : 'default'}>
                  {entry.billed ? 'Billed' : entry.billable ? 'Billable' : 'Non-billable'}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
