import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '../utils/cn';

export interface RadioOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface RadioGroupProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  options: RadioOption[];
  label?: string;
  error?: string;
  orientation?: 'horizontal' | 'vertical';
}

export const RadioGroup = forwardRef<HTMLInputElement, RadioGroupProps>(
  ({ className, options, label, error, orientation = 'vertical', name, value, onChange, ...props }, ref) => {
    return (
      <fieldset className={className}>
        {label && (
          <legend className="text-sm font-medium text-gray-700 mb-2">{label}</legend>
        )}

        <div
          className={cn(
            'flex gap-4',
            orientation === 'vertical' ? 'flex-col' : 'flex-row flex-wrap'
          )}
        >
          {options.map((option) => (
            <div key={option.value} className="flex items-start">
              <div className="flex items-center h-5">
                <input
                  ref={ref}
                  type="radio"
                  id={`${name}-${option.value}`}
                  name={name}
                  value={option.value}
                  checked={value === option.value}
                  onChange={onChange}
                  disabled={option.disabled}
                  className={cn(
                    'w-4 h-4 border-gray-300 text-blue-600',
                    'focus:ring-2 focus:ring-blue-500 focus:ring-offset-2',
                    'disabled:opacity-50 disabled:cursor-not-allowed',
                    error && 'border-red-500'
                  )}
                  aria-invalid={error ? 'true' : 'false'}
                  {...props}
                />
              </div>

              <div className="ml-3">
                <label
                  htmlFor={`${name}-${option.value}`}
                  className={cn(
                    'text-sm font-medium',
                    option.disabled ? 'text-gray-400' : 'text-gray-700'
                  )}
                >
                  {option.label}
                </label>
                {option.description && (
                  <p className="text-sm text-gray-500">{option.description}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </fieldset>
    );
  }
);

RadioGroup.displayName = 'RadioGroup';
