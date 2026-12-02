import React from 'react';
import { formatRelative } from '../../utils/format';

interface ActivityItem {
  id: string;
  summary: string;
  project_name?: string | null;
  created_at: string;
}

export const ActivityFeed: React.FC<{ items: ActivityItem[] }> = ({ items }) => {
  return (
    <div className="ss-card p-5">
      <h2 className="mb-3 text-sm font-bold text-[#252824]">Recent Activity</h2>
      {items.length === 0 ? (
        <p className="py-6 text-center text-xs text-[#777B73]">No activity recorded yet.</p>
      ) : (
        <div className="divide-y divide-[#E8E8E2]">
          {items.map((item) => (
            <div key={item.id} className="py-2.5 first:pt-0 last:pb-0">
              <p className="text-xs font-medium text-[#252824]">{item.summary}</p>
              <div className="mt-1 flex items-center gap-2 text-[11px] text-[#777B73]">
                {item.project_name && <span>{item.project_name}</span>}
                {item.project_name && <span>·</span>}
                <span>{formatRelative(item.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
