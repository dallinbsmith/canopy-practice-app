import { type HTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export interface AvatarProps extends HTMLAttributes<HTMLDivElement> {
  src?: string;
  alt?: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
};

const getColorFromName = (name: string): string => {
  const colors = [
    'bg-red-500',
    'bg-orange-500',
    'bg-amber-500',
    'bg-yellow-500',
    'bg-lime-500',
    'bg-green-500',
    'bg-emerald-500',
    'bg-teal-500',
    'bg-cyan-500',
    'bg-sky-500',
    'bg-blue-500',
    'bg-indigo-500',
    'bg-violet-500',
    'bg-purple-500',
    'bg-fuchsia-500',
    'bg-pink-500',
    'bg-rose-500',
  ];

  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }

  return colors[Math.abs(hash) % colors.length];
};

export const Avatar = ({
  src,
  alt,
  name,
  size = 'md',
  className,
  ...props
}: AvatarProps) => {
  const sizes = {
    xs: 'w-6 h-6 text-xs',
    sm: 'w-8 h-8 text-sm',
    md: 'w-10 h-10 text-base',
    lg: 'w-12 h-12 text-lg',
    xl: 'w-16 h-16 text-xl',
  };

  const initials = name ? getInitials(name) : '?';
  const bgColor = name ? getColorFromName(name) : 'bg-gray-400';

  if (src) {
    return (
      <div
        className={cn('relative rounded-full overflow-hidden flex-shrink-0', sizes[size], className)}
        {...props}
      >
        <img
          src={src}
          alt={alt || name || 'Avatar'}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-full flex items-center justify-center text-white font-medium flex-shrink-0',
        sizes[size],
        bgColor,
        className
      )}
      aria-label={name || 'Avatar'}
      {...props}
    >
      {initials}
    </div>
  );
};

export interface AvatarGroupProps extends HTMLAttributes<HTMLDivElement> {
  max?: number;
  size?: AvatarProps['size'];
}

export const AvatarGroup = ({
  children,
  max = 4,
  size = 'md',
  className,
  ...props
}: AvatarGroupProps) => {
  const avatars = Array.isArray(children) ? children : [children];
  const visible = avatars.slice(0, max);
  const remaining = avatars.length - max;

  return (
    <div className={cn('flex -space-x-2', className)} {...props}>
      {visible}
      {remaining > 0 && (
        <div
          className={cn(
            'rounded-full flex items-center justify-center bg-gray-200 text-gray-600 font-medium border-2 border-white',
            {
              xs: 'w-6 h-6 text-xs',
              sm: 'w-8 h-8 text-xs',
              md: 'w-10 h-10 text-sm',
              lg: 'w-12 h-12 text-base',
              xl: 'w-16 h-16 text-lg',
            }[size]
          )}
        >
          +{remaining}
        </div>
      )}
    </div>
  );
};
