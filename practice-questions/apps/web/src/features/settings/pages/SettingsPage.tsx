import { useState } from 'react';
import { Card, Tabs, TabPanel, Input, Button, Select } from '@canopy/ui';
import { useAuth } from '@/app/providers/AuthProvider';

export const SettingsPage = () => {
  const { user, firm } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');

  const tabs = [
    { id: 'profile', label: 'Profile' },
    { id: 'firm', label: 'Firm Settings' },
    { id: 'billing', label: 'Billing' },
    { id: 'team', label: 'Team' },
    { id: 'integrations', label: 'Integrations' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage your account and firm settings
        </p>
      </div>

      <Card padding="none">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        <TabPanel id="profile" activeTab={activeTab}>
          <div className="p-6 space-y-6">
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Personal Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="First Name"
                  defaultValue={user?.firstName}
                />
                <Input
                  label="Last Name"
                  defaultValue={user?.lastName}
                />
                <Input
                  label="Email"
                  type="email"
                  defaultValue={user?.email}
                  disabled
                  hint="Contact support to change your email"
                />
                <Input
                  label="Phone"
                  type="tel"
                  defaultValue={user?.phone || ''}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-gray-200">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Change Password</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Current Password"
                  type="password"
                />
                <div />
                <Input
                  label="New Password"
                  type="password"
                />
                <Input
                  label="Confirm New Password"
                  type="password"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button>Save Changes</Button>
            </div>
          </div>
        </TabPanel>

        <TabPanel id="firm" activeTab={activeTab}>
          <div className="p-6 space-y-6">
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Firm Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Firm Name"
                  defaultValue={firm?.name}
                />
                <Input
                  label="Email"
                  type="email"
                  defaultValue={firm?.email}
                />
                <Input
                  label="Phone"
                  type="tel"
                  defaultValue={firm?.phone || ''}
                />
                <Input
                  label="Website"
                  type="url"
                  placeholder="https://yourfirm.com"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-gray-200">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Preferences</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Select
                  label="Timezone"
                  defaultValue={firm?.settings?.timezone}
                  options={[
                    { value: 'America/New_York', label: 'Eastern Time' },
                    { value: 'America/Chicago', label: 'Central Time' },
                    { value: 'America/Denver', label: 'Mountain Time' },
                    { value: 'America/Los_Angeles', label: 'Pacific Time' },
                  ]}
                />
                <Select
                  label="Currency"
                  defaultValue={firm?.settings?.currency}
                  options={[
                    { value: 'USD', label: 'US Dollar ($)' },
                    { value: 'CAD', label: 'Canadian Dollar (C$)' },
                    { value: 'GBP', label: 'British Pound (£)' },
                    { value: 'EUR', label: 'Euro (€)' },
                  ]}
                />
                <Input
                  label="Default Hourly Rate"
                  type="number"
                  defaultValue={firm?.settings?.defaultHourlyRate?.toString()}
                  leftAddon="$"
                />
                <Input
                  label="Invoice Prefix"
                  defaultValue={firm?.settings?.invoicePrefix}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button>Save Changes</Button>
            </div>
          </div>
        </TabPanel>

        <TabPanel id="billing" activeTab={activeTab}>
          <div className="p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Subscription</h3>
            <Card padding="md" className="bg-gray-50">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900 capitalize">{firm?.subscription} Plan</p>
                  <p className="text-sm text-gray-500">Your current subscription plan</p>
                </div>
                <Button variant="secondary">Upgrade Plan</Button>
              </div>
            </Card>
          </div>
        </TabPanel>

        <TabPanel id="team" activeTab={activeTab}>
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-gray-900">Team Members</h3>
              <Button>Invite Member</Button>
            </div>
            <p className="text-sm text-gray-500">
              Manage your team members and their permissions.
            </p>
          </div>
        </TabPanel>

        <TabPanel id="integrations" activeTab={activeTab}>
          <div className="p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Integrations</h3>
            <p className="text-sm text-gray-500">
              Connect Canopy with your other tools and services.
            </p>
          </div>
        </TabPanel>
      </Card>
    </div>
  );
};
