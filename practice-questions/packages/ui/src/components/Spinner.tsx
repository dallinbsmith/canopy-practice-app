import { type HTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export interface SpinnerProps extends HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg';
}

export const Spinner = ({ size = 'md', className, ...props }: SpinnerProps) => {
  const sizes = {
    sm: 'w-4 h-4 border-2',
    md: 'w-6 h-6 border-2',
    lg: 'w-8 h-8 border-3',
  };

  return (
    <div
      className={cn(
        'animate-spin rounded-full border-gray-300 border-t-blue-600',
        sizes[size],
        className
      )}
      role="status"
      aria-label="Loading"
      {...props}
    />
  );
};

export interface LoadingOverlayProps {
  message?: string;
}

export const LoadingOverlay = ({ message }: LoadingOverlayProps) => (
  <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center z-10">
    <Spinner size="lg" />
    {message && <p className="mt-3 text-sm text-gray-600">{message}</p>}
  </div>
);

export interface LoadingPageProps {
  message?: string;
}

export const LoadingPage = ({ message = 'Loading...' }: LoadingPageProps) => (
  <div className="min-h-screen flex flex-col items-center justify-center">
    <Spinner size="lg" />
    <p className="mt-4 text-gray-600">{message}</p>
  </div>
);
