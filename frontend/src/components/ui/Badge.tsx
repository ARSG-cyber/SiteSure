import React from 'react';
import { formatStatusLabel } from '../../utils/format';
import { getStatusStyle } from '../../utils/statusStyles';

interface BadgeProps {
  value: string;
  label?: string;
  showDot?: boolean;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ value, label, showDot = true, className = '' }) => {
  const style = getStatusStyle(value);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${style.bg} ${style.text} ${style.border} ${className}`}
    >
      {showDot && <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />}
      {label || formatStatusLabel(value)}
    </span>
  );
};
