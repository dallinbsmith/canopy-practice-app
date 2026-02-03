import React, { useState, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../utils/cn';

export interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
  className?: string;
}

export const Tooltip = ({
  content,
  children,
  position = 'top',
  delay = 200,
  className,
}: TooltipProps): React.JSX.Element => {
  const [isVisible, setIsVisible] = useState(false);
  const [coords, setCoords] = useState({ x: 0, y: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();

  const showTooltip = () => {
    timeoutRef.current = setTimeout(() => {
      if (triggerRef.current) {
        const rect = triggerRef.current.getBoundingClientRect();
        const positions = {
          top: { x: rect.left + rect.width / 2, y: rect.top - 8 },
          bottom: { x: rect.left + rect.width / 2, y: rect.bottom + 8 },
          left: { x: rect.left - 8, y: rect.top + rect.height / 2 },
          right: { x: rect.right + 8, y: rect.top + rect.height / 2 },
        };
        setCoords(positions[position]);
        setIsVisible(true);
      }
    }, delay);
  };

  const hideTooltip = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setIsVisible(false);
  };

  const positionStyles = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  };

  const arrowStyles = {
    top: 'bottom-0 left-1/2 -translate-x-1/2 translate-y-full border-t-gray-900 border-x-transparent border-b-transparent',
    bottom: 'top-0 left-1/2 -translate-x-1/2 -translate-y-full border-b-gray-900 border-x-transparent border-t-transparent',
    left: 'right-0 top-1/2 -translate-y-1/2 translate-x-full border-l-gray-900 border-y-transparent border-r-transparent',
    right: 'left-0 top-1/2 -translate-y-1/2 -translate-x-full border-r-gray-900 border-y-transparent border-l-transparent',
  };

  const tooltipElement = isVisible ? (
    <div
      className={cn(
        'fixed z-50 px-2 py-1 text-xs text-white bg-gray-900 rounded shadow-lg',
        'transform transition-opacity duration-150',
        className
      )}
      style={{
        left: coords.x,
        top: coords.y,
        transform: position === 'top' || position === 'bottom' ? 'translateX(-50%)' : 'translateY(-50%)',
      }}
      role="tooltip"
    >
      {content}
    </div>
  ) : null;

  return (
    <>
      <div className="relative inline-block" ref={triggerRef}>
        <div onMouseEnter={showTooltip} onMouseLeave={hideTooltip} onFocus={showTooltip} onBlur={hideTooltip}>
          {children}
        </div>
      </div>
      {tooltipElement && createPortal(tooltipElement, document.body)}
    </>
  );
};
