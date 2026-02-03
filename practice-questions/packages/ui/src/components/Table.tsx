import { type HTMLAttributes, type ThHTMLAttributes, type TdHTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export interface TableProps extends HTMLAttributes<HTMLTableElement> {}

export const Table = ({ className, children, ...props }: TableProps) => (
  <div className="overflow-x-auto">
    <table className={cn('min-w-full divide-y divide-gray-200', className)} {...props}>
      {children}
    </table>
  </div>
);

export interface TableHeadProps extends HTMLAttributes<HTMLTableSectionElement> {}

export const TableHead = ({ className, children, ...props }: TableHeadProps) => (
  <thead className={cn('bg-gray-50', className)} {...props}>
    {children}
  </thead>
);

export interface TableBodyProps extends HTMLAttributes<HTMLTableSectionElement> {}

export const TableBody = ({ className, children, ...props }: TableBodyProps) => (
  <tbody className={cn('bg-white divide-y divide-gray-200', className)} {...props}>
    {children}
  </tbody>
);

export interface TableRowProps extends HTMLAttributes<HTMLTableRowElement> {
  isSelected?: boolean;
  isClickable?: boolean;
}

export const TableRow = ({
  className,
  isSelected,
  isClickable,
  children,
  ...props
}: TableRowProps) => (
  <tr
    className={cn(
      isSelected && 'bg-blue-50',
      isClickable && 'cursor-pointer hover:bg-gray-50',
      className
    )}
    {...props}
  >
    {children}
  </tr>
);

export interface TableHeaderProps extends ThHTMLAttributes<HTMLTableCellElement> {
  sortable?: boolean;
  sortDirection?: 'asc' | 'desc' | null;
  onSort?: () => void;
}

export const TableHeader = ({
  className,
  sortable,
  sortDirection,
  onSort,
  children,
  ...props
}: TableHeaderProps) => (
  <th
    className={cn(
      'px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider',
      sortable && 'cursor-pointer select-none hover:bg-gray-100',
      className
    )}
    onClick={sortable ? onSort : undefined}
    {...props}
  >
    <div className="flex items-center gap-1">
      {children}
      {sortable && (
        <span className="ml-1">
          {sortDirection === 'asc' && '↑'}
          {sortDirection === 'desc' && '↓'}
          {!sortDirection && '↕'}
        </span>
      )}
    </div>
  </th>
);

export interface TableCellProps extends TdHTMLAttributes<HTMLTableCellElement> {}

export const TableCell = ({ className, children, ...props }: TableCellProps) => (
  <td
    className={cn('px-4 py-3 text-sm text-gray-900 whitespace-nowrap', className)}
    {...props}
  >
    {children}
  </td>
);

export interface TableFooterProps extends HTMLAttributes<HTMLTableSectionElement> {}

export const TableFooter = ({ className, children, ...props }: TableFooterProps) => (
  <tfoot className={cn('bg-gray-50', className)} {...props}>
    {children}
  </tfoot>
);
