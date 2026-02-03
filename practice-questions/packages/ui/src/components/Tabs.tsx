import { useState, type ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface Tab {
  id: string;
  label: string;
  icon?: ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface TabsProps {
  tabs: Tab[];
  activeTab?: string;
  onChange?: (tabId: string) => void;
  variant?: 'default' | 'pills' | 'underline';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const Tabs = ({
  tabs,
  activeTab,
  onChange,
  variant = 'default',
  size = 'md',
  className,
}: TabsProps) => {
  const [internalActiveTab, setInternalActiveTab] = useState(tabs[0]?.id);
  const currentTab = activeTab ?? internalActiveTab;

  const handleTabClick = (tabId: string) => {
    if (onChange) {
      onChange(tabId);
    } else {
      setInternalActiveTab(tabId);
    }
  };

  const baseStyles = 'flex items-center gap-2 font-medium transition-colors';

  const variantStyles = {
    default: {
      container: 'border-b border-gray-200',
      tab: 'border-b-2 -mb-px',
      active: 'border-blue-500 text-blue-600',
      inactive: 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300',
    },
    pills: {
      container: 'bg-gray-100 p-1 rounded-lg',
      tab: 'rounded-md',
      active: 'bg-white text-gray-900 shadow-sm',
      inactive: 'text-gray-500 hover:text-gray-700',
    },
    underline: {
      container: '',
      tab: 'border-b-2',
      active: 'border-blue-500 text-blue-600',
      inactive: 'border-transparent text-gray-500 hover:text-gray-700',
    },
  };

  const sizeStyles = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-base',
  };

  const styles = variantStyles[variant];

  return (
    <div className={cn('flex', styles.container, className)} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={currentTab === tab.id}
          aria-disabled={tab.disabled}
          disabled={tab.disabled}
          onClick={() => !tab.disabled && handleTabClick(tab.id)}
          className={cn(
            baseStyles,
            styles.tab,
            sizeStyles[size],
            currentTab === tab.id ? styles.active : styles.inactive,
            tab.disabled && 'opacity-50 cursor-not-allowed'
          )}
        >
          {tab.icon && <span className="w-4 h-4">{tab.icon}</span>}
          {tab.label}
          {tab.badge !== undefined && (
            <span
              className={cn(
                'ml-1 px-2 py-0.5 rounded-full text-xs font-medium',
                currentTab === tab.id
                  ? 'bg-blue-100 text-blue-600'
                  : 'bg-gray-200 text-gray-600'
              )}
            >
              {tab.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  );
};

export interface TabPanelProps {
  id: string;
  activeTab: string;
  children: ReactNode;
  className?: string;
}

export const TabPanel = ({ id, activeTab, children, className }: TabPanelProps) => {
  if (id !== activeTab) return null;

  return (
    <div role="tabpanel" aria-labelledby={id} className={cn('mt-4', className)}>
      {children}
    </div>
  );
};
