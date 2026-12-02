import React from 'react';
import { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
}) => {
  return (
    <div className="ss-card flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-[#E8E8E2] bg-[#F6F6F2] text-[#777B73]">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-bold text-[#252824]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#777B73]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};
