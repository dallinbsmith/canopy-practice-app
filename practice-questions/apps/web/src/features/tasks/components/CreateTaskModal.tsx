import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal, Input, TextArea, Select, Button, DatePicker } from '@canopy/ui';
import { api } from '@/infrastructure/api/client';
import { useToast } from '@/app/providers/ToastProvider';

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientId?: string;
}

interface ChecklistItem {
  title: string;
  required: boolean;
}

export const CreateTaskModal = ({ isOpen, onClose, clientId }: CreateTaskModalProps) => {
  const queryClient = useQueryClient();
  const { success, error: showError } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedClientId, setSelectedClientId] = useState(clientId || '');
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [estimatedMinutes, setEstimatedMinutes] = useState('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [newChecklistItem, setNewChecklistItem] = useState('');

  const { data: clients } = useQuery({
    queryKey: ['clients'],
    queryFn: async () => {
      const { data } = await api.get('/api/clients');
      return data;
    },
  });

  const { data: teamMembers } = useQuery({
    queryKey: ['team-members'],
    queryFn: async () => {
      const { data } = await api.get('/api/firm/members');
      return data;
    },
  });

  const createTask = useMutation({
    mutationFn: async (taskData: any) => {
      const { data } = await api.post('/api/tasks', taskData);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      success('Task created', 'Your task has been created successfully');
      handleClose();
    },
    onError: (err: any) => {
      showError('Failed to create task', err.message);
    },
  });

  const handleClose = () => {
    setTitle('');
    setDescription('');
    setSelectedClientId(clientId || '');
    setAssigneeId('');
    setDueDate(null);
    setPriority('medium');
    setEstimatedMinutes('');
    setChecklist([]);
    setNewChecklistItem('');
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createTask.mutate({
      title,
      description: description || undefined,
      clientId: selectedClientId || undefined,
      assigneeId: assigneeId || undefined,
      dueDate: dueDate?.toISOString(),
      priority,
      estimatedMinutes: estimatedMinutes ? parseInt(estimatedMinutes, 10) : undefined,
      checklist: checklist.length > 0 ? checklist : undefined,
    });
  };

  const addChecklistItem = () => {
    if (!newChecklistItem.trim()) return;
    setChecklist([...checklist, { title: newChecklistItem.trim(), required: false }]);
    setNewChecklistItem('');
  };

  const removeChecklistItem = (index: number) => {
    setChecklist(checklist.filter((_, i) => i !== index));
  };

  const toggleRequired = (index: number) => {
    setChecklist(
      checklist.map((item, i) => (i === index ? { ...item, required: !item.required } : item))
    );
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Create Task" size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          placeholder="Enter task title"
        />

        <TextArea
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Enter task description (optional)"
          rows={3}
        />

        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Client"
            value={selectedClientId}
            onChange={(e) => setSelectedClientId(e.target.value)}
            options={[
              { value: '', label: 'No client' },
              ...(clients?.data?.map((c: any) => ({ value: c.id, label: c.name })) || []),
            ]}
          />

          <Select
            label="Assignee"
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
            options={[
              { value: '', label: 'Unassigned' },
              ...(teamMembers?.map((m: any) => ({
                value: m.id,
                label: `${m.user.firstName} ${m.user.lastName}`,
              })) || []),
            ]}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <DatePicker
            label="Due Date"
            value={dueDate ? dueDate.toISOString().split('T')[0] : ''}
            onChange={(e) => setDueDate(e.target.value ? new Date(e.target.value) : null)}
            placeholder="Select due date"
          />

          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as any)}
            options={[
              { value: 'low', label: 'Low' },
              { value: 'medium', label: 'Medium' },
              { value: 'high', label: 'High' },
              { value: 'urgent', label: 'Urgent' },
            ]}
          />
        </div>

        <Input
          label="Estimated Time (minutes)"
          type="number"
          value={estimatedMinutes}
          onChange={(e) => setEstimatedMinutes(e.target.value)}
          placeholder="e.g., 60"
        />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Checklist</label>
          {checklist.length > 0 && (
            <div className="space-y-2 mb-3">
              {checklist.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-2 bg-gray-50 rounded-md"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-900">{item.title}</span>
                    {item.required && (
                      <span className="text-xs text-red-500">(Required)</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleRequired(index)}
                      className="text-xs text-gray-500 hover:text-gray-700"
                    >
                      {item.required ? 'Make optional' : 'Make required'}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeChecklistItem(index)}
                      className="text-gray-400 hover:text-red-500"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <Input
              value={newChecklistItem}
              onChange={(e) => setNewChecklistItem(e.target.value)}
              placeholder="Add checklist item"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addChecklistItem();
                }
              }}
            />
            <Button type="button" variant="secondary" onClick={addChecklistItem}>
              Add
            </Button>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={createTask.isPending}>
            Create Task
          </Button>
        </div>
      </form>
    </Modal>
  );
};
