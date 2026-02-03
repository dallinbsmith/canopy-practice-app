import { useState, useRef, type ReactNode } from 'react';
import { cn } from '../utils/cn';
import { useClickOutside } from '../hooks/useClickOutside';

export interface DropdownProps {
  trigger: ReactNode;
  children: ReactNode;
  align?: 'left' | 'right';
  className?: string;
}

export const Dropdown = ({ trigger, children, align = 'left', className }: DropdownProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useClickOutside(dropdownRef, () => setIsOpen(false));

  return (
    <div className={cn('relative inline-block', className)} ref={dropdownRef}>
      <div onClick={() => setIsOpen(!isOpen)}>{trigger}</div>

      {isOpen && (
        <div
          className={cn(
            'absolute z-50 mt-2 w-56 rounded-lg bg-white shadow-lg ring-1 ring-black ring-opacity-5',
            'transform opacity-100 scale-100 transition-all',
            align === 'left' ? 'left-0 origin-top-left' : 'right-0 origin-top-right'
          )}
        >
          <div className="py-1" role="menu" aria-orientation="vertical">
            {children}
          </div>
        </div>
      )}
    </div>
  );
};

export interface DropdownItemProps {
  onClick?: () => void;
  disabled?: boolean;
  destructive?: boolean;
  icon?: ReactNode;
  children: ReactNode;
}

export const DropdownItem = ({
  onClick,
  disabled,
  destructive,
  icon,
  children,
}: DropdownItemProps) => (
  <button
    className={cn(
      'w-full px-4 py-2 text-left text-sm flex items-center gap-2',
      'transition-colors',
      disabled
        ? 'text-gray-400 cursor-not-allowed'
        : destructive
          ? 'text-red-600 hover:bg-red-50'
          : 'text-gray-700 hover:bg-gray-100'
    )}
    onClick={disabled ? undefined : onClick}
    disabled={disabled}
    role="menuitem"
  >
    {icon && <span className="w-4 h-4 flex-shrink-0">{icon}</span>}
    {children}
  </button>
);

export const DropdownDivider = () => <div className="h-px my-1 bg-gray-200" role="separator" />;

export const DropdownLabel = ({ children }: { children: ReactNode }) => (
  <div className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
    {children}
  </div>
);
