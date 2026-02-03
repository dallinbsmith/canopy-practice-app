import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Modal, Card, Button, Input, Select, DatePicker } from '@canopy/ui';
import { api } from '@/infrastructure/api/client';
import { useToast } from '@/app/providers/ToastProvider';

interface TemplateSelectorProps {
  isOpen: boolean;
  onClose: () => void;
  clientId?: string;
}

export const TemplateSelector = ({ isOpen, onClose, clientId }: TemplateSelectorProps) => {
  const queryClient = useQueryClient();
  const { success, error: showError } = useToast();

  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
  const [selectedClientId, setSelectedClientId] = useState(clientId || '');
  const [baseDate, setBaseDate] = useState<Date | null>(new Date());
  const [searchTerm, setSearchTerm] = useState('');

  const { data: templates, isLoading } = useQuery({
    queryKey: ['task-templates', searchTerm],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchTerm) params.set('search', searchTerm);
      const { data } = await api.get(`/api/workflow/templates?${params}`);
      return data;
    },
  });

  const { data: clients } = useQuery({
    queryKey: ['clients'],
    queryFn: async () => {
      const { data } = await api.get('/api/clients');
      return data;
    },
  });

  const instantiateTemplate = useMutation({
    mutationFn: async () => {
      const { data } = await api.post(`/api/workflow/templates/${selectedTemplate.id}/instantiate`, {
        clientId: selectedClientId,
        baseDate: baseDate?.toISOString(),
      });
      return data;
    },
    onSuccess: (tasks) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      success('Template applied', `${tasks.length} tasks have been created`);
      handleClose();
    },
    onError: (err: any) => {
      showError('Failed to apply template', err.message);
    },
  });

  const handleClose = () => {
    setSelectedTemplate(null);
    setSelectedClientId(clientId || '');
    setBaseDate(new Date());
    setSearchTerm('');
    onClose();
  };

  const handleApply = () => {
    if (!selectedTemplate || !selectedClientId) return;
    instantiateTemplate.mutate();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Create from Template" size="lg">
      <div className="space-y-4">
        {!selectedTemplate ? (
          <>
            <Input
              placeholder="Search templates..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />

            <div className="space-y-3 max-h-96 overflow-y-auto">
              {isLoading ? (
                <p className="text-sm text-gray-500 text-center py-4">Loading templates...</p>
              ) : templates?.data?.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">No templates found</p>
              ) : (
                templates?.data?.map((template: any) => (
                  <Card
                    key={template.id}
                    padding="md"
                    className="cursor-pointer hover:bg-gray-50 transition-colors"
                    onClick={() => setSelectedTemplate(template)}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-medium text-gray-900">{template.name}</h4>
                        {template.description && (
                          <p className="text-sm text-gray-500 mt-1">{template.description}</p>
                        )}
                        <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                          <span>
                            {(template.tasks as any[])?.length || 0} tasks
                          </span>
                          {template.category && (
                            <span className="capitalize">{template.category}</span>
                          )}
                        </div>
                      </div>
                      <svg
                        className="w-5 h-5 text-gray-400"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </div>
                  </Card>
                ))
              )}
            </div>
          </>
        ) : (
          <>
            <button
              onClick={() => setSelectedTemplate(null)}
              className="flex items-center text-sm text-gray-500 hover:text-gray-700"
            >
              <svg className="w-4 h-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              Back to templates
            </button>

            <Card padding="md" className="bg-gray-50">
              <h4 className="font-medium text-gray-900">{selectedTemplate.name}</h4>
              {selectedTemplate.description && (
                <p className="text-sm text-gray-500 mt-1">{selectedTemplate.description}</p>
              )}
            </Card>

            <div className="space-y-3">
              <h5 className="text-sm font-medium text-gray-700">Tasks that will be created:</h5>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {(selectedTemplate.tasks as any[])?.map((task: any, index: number) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-2 bg-gray-50 rounded-md"
                  >
                    <span className="text-sm text-gray-900">{task.title}</span>
                    <span className="text-xs text-gray-500">
                      +{task.offsetDays} day{task.offsetDays !== 1 ? 's' : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <Select
              label="Client"
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              options={[
                { value: '', label: 'Select a client' },
                ...(clients?.data?.map((c: any) => ({ value: c.id, label: c.name })) || []),
              ]}
              required
            />

            <DatePicker
              label="Start Date"
              value={baseDate ? baseDate.toISOString().split('T')[0] : ''}
              onChange={(e) => setBaseDate(e.target.value ? new Date(e.target.value) : null)}
              hint="Task due dates will be calculated from this date"
            />

            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="secondary" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                onClick={handleApply}
                disabled={!selectedClientId}
                isLoading={instantiateTemplate.isPending}
              >
                Create {(selectedTemplate.tasks as any[])?.length || 0} Tasks
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
