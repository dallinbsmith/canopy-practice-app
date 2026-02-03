import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Modal, Input, Select, TextArea, Button, Alert } from '@canopy/ui';
import { api, getErrorMessage } from '@/infrastructure/api/client';
import { useToast } from '@/app/providers/ToastProvider';

interface CreateClientModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export const CreateClientModal = ({ onClose, onSuccess }: CreateClientModalProps) => {
  const { success } = useToast();
  const [formData, setFormData] = useState({
    type: 'individual',
    name: '',
    email: '',
    phone: '',
    notes: '',
  });
  const [error, setError] = useState('');

  const { mutate, isPending } = useMutation({
    mutationFn: async (data: typeof formData) => {
      const { data: result } = await api.post('/api/clients', data);
      return result;
    },
    onSuccess: () => {
      success('Client created', 'The client has been added successfully.');
      onSuccess();
    },
    onError: (err) => {
      setError(getErrorMessage(err));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    mutate(formData);
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Add Client"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} isLoading={isPending}>
            Create Client
          </Button>
        </>
      }
    >
      {error && (
        <Alert type="error" className="mb-4">
          {error}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Select
          label="Client Type"
          name="type"
          value={formData.type}
          onChange={handleChange}
          options={[
            { value: 'individual', label: 'Individual' },
            { value: 'business', label: 'Business' },
            { value: 'trust', label: 'Trust' },
            { value: 'estate', label: 'Estate' },
            { value: 'nonprofit', label: 'Nonprofit' },
          ]}
        />

        <Input
          label="Name"
          name="name"
          value={formData.name}
          onChange={handleChange}
          required
          placeholder={formData.type === 'individual' ? 'John Doe' : 'Acme Corporation'}
        />

        <Input
          label="Email"
          type="email"
          name="email"
          value={formData.email}
          onChange={handleChange}
          placeholder="client@example.com"
        />

        <Input
          label="Phone"
          type="tel"
          name="phone"
          value={formData.phone}
          onChange={handleChange}
          placeholder="(555) 123-4567"
        />

        <TextArea
          label="Notes"
          name="notes"
          value={formData.notes}
          onChange={handleChange}
          rows={3}
          placeholder="Any additional notes about this client..."
        />
      </form>
    </Modal>
  );
};
