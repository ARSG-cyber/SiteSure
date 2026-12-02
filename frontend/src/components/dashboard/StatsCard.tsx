import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatsCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: 'neutral' | 'accent' | 'sage';
}

export const StatsCard: React.FC<StatsCardProps> = ({
  label,
  value,
  icon: Icon,
  tone = 'neutral',
}) => {
  const iconStyle =
    tone === 'accent'
      ? 'bg-[#F8EDE5] text-[#D97745] border-[#E8CFC0]'
      : tone === 'sage'
      ? 'bg-[#EAF0E8] text-[#657B63] border-[#CCDEC9]'
      : 'bg-[#F0F0EA] text-[#252824] border-[#E8E8E2]';

  return (
    <div className="ss-card flex items-center justify-between p-4">
      <div>
        <div className="text-xs font-semibold text-[#777B73]">{label}</div>
        <div className="mt-1 text-2xl font-extrabold tracking-tight text-[#252824]">{value}</div>
      </div>
      <div className={`flex h-10 w-10 items-center justify-center rounded-md border ${iconStyle}`}>
        <Icon className="h-5 w-5" />
      </div>
    </div>
  );
};
