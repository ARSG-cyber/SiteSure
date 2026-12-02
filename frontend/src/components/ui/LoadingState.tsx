import React from 'react';

export const LoadingState: React.FC<{ label?: string; rows?: number }> = ({
  label = 'Loading site data...',
  rows = 4,
}) => {
  return (
    <div className="ss-card p-6 space-y-4">
      <div className="flex items-center gap-2 text-xs font-medium text-[#777B73]">
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#D97745] border-t-transparent" />
        <span>{label}</span>
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-9 w-full animate-pulse rounded bg-[#F0F0EA]" />
        ))}
      </div>
    </div>
  );
};
