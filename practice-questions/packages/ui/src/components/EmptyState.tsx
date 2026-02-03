import { type ReactNode } from 'react';
import { cn } from '../utils/cn';
import { Button, type ButtonProps } from './Button';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
    variant?: ButtonProps['variant'];
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

export const EmptyState = ({
  icon,
  title,
  description,
  action,
  secondaryAction,
  className,
}: EmptyStateProps) => (
  <div className={cn('text-center py-12 px-4', className)}>
    {icon && (
      <div className="mx-auto w-12 h-12 text-gray-400 mb-4">{icon}</div>
    )}

    <h3 className="text-lg font-medium text-gray-900">{title}</h3>

    {description && (
      <p className="mt-2 text-sm text-gray-500 max-w-sm mx-auto">{description}</p>
    )}

    {(action || secondaryAction) && (
      <div className="mt-6 flex items-center justify-center gap-3">
        {action && (
          <Button variant={action.variant || 'primary'} onClick={action.onClick}>
            {action.label}
          </Button>
        )}
        {secondaryAction && (
          <Button variant="ghost" onClick={secondaryAction.onClick}>
            {secondaryAction.label}
          </Button>
        )}
      </div>
    )}
  </div>
);

export const NoResults = ({
  query,
  onClear,
}: {
  query?: string;
  onClear?: () => void;
}) => (
  <EmptyState
    icon={
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
        />
      </svg>
    }
    title="No results found"
    description={
      query
        ? `No results found for "${query}". Try adjusting your search or filter criteria.`
        : 'No items match your current filters.'
    }
    action={
      onClear
        ? {
            label: 'Clear filters',
            onClick: onClear,
            variant: 'secondary',
          }
        : undefined
    }
  />
);

export const NoData = ({
  resource,
  action,
}: {
  resource: string;
  action?: EmptyStateProps['action'];
}) => (
  <EmptyState
    icon={
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
        />
      </svg>
    }
    title={`No ${resource} yet`}
    description={`Get started by creating your first ${resource.slice(0, -1)}.`}
    action={action}
  />
);

export const ErrorState = ({
  title = 'Something went wrong',
  description = 'An error occurred while loading this content.',
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) => (
  <EmptyState
    icon={
      <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" className="text-red-400">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
        />
      </svg>
    }
    title={title}
    description={description}
    action={
      onRetry
        ? {
            label: 'Try again',
            onClick: onRetry,
            variant: 'secondary',
          }
        : undefined
    }
  />
);
