import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, className = '', id, ...props }, ref) => {
    const inputId = id || props.name;
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className="ss-label">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`ss-input ${error ? 'border-[#C9685B] focus:border-[#C9685B] focus:ring-[#C9685B]' : ''} ${className}`}
          {...props}
        />
        {error && <p className="mt-1 text-xs text-[#C9685B]">{error}</p>}
        {!error && hint && <p className="mt-1 text-xs text-[#777B73]">{hint}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';
