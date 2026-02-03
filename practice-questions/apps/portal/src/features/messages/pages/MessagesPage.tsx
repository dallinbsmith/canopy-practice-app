import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, Button, Input, TextArea, Skeleton } from '@canopy/ui';
import { formatDate } from '@canopy/utils';
import { portalApi } from '@/infrastructure/api/client';

export const MessagesPage = () => {
  const queryClient = useQueryClient();
  const [isComposing, setIsComposing] = useState(false);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const { data: messages, isLoading } = useQuery({
    queryKey: ['portal-messages'],
    queryFn: async () => {
      const { data } = await portalApi.get('/portal/messages');
      return data;
    },
  });

  const sendMessage = useMutation({
    mutationFn: async () => {
      const { data } = await portalApi.post('/portal/messages', { subject, message });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portal-messages'] });
      setIsComposing(false);
      setSubject('');
      setMessage('');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (subject.trim() && message.trim()) {
      sendMessage.mutate();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Messages</h1>
          <p className="mt-1 text-sm text-gray-500">
            Communicate with your accountant
          </p>
        </div>
        {!isComposing && (
          <Button onClick={() => setIsComposing(true)}>New Message</Button>
        )}
      </div>

      {isComposing && (
        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              placeholder="What is this about?"
            />
            <TextArea
              label="Message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              rows={5}
              placeholder="Type your message here..."
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setIsComposing(false);
                  setSubject('');
                  setMessage('');
                }}
              >
                Cancel
              </Button>
              <Button type="submit" isLoading={sendMessage.isPending}>
                Send Message
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card>
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} height={80} />
            ))}
          </div>
        ) : messages?.length === 0 ? (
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
                d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
              />
            </svg>
            <h3 className="mt-2 text-sm font-medium text-gray-900">No messages</h3>
            <p className="mt-1 text-sm text-gray-500">
              Start a conversation with your accountant.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {messages?.map((msg: any) => (
              <div key={msg.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs px-2 py-0.5 rounded ${
                          msg.direction === 'inbound'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {msg.direction === 'inbound' ? 'You' : 'Firm'}
                      </span>
                      <span className="text-xs text-gray-500">
                        {formatDate(msg.createdAt, 'short')}
                      </span>
                    </div>
                    <h3 className="text-sm font-medium text-gray-900 mt-1">
                      {msg.subject}
                    </h3>
                    <p className="text-sm text-gray-500 mt-1 whitespace-pre-wrap">
                      {msg.message}
                    </p>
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
