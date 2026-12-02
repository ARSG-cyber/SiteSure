import React from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../ui/Badge';

interface ProjectProgressItem {
  id: string;
  name: string;
  code: string;
  status: string;
  progress_percentage: number;
  completed_tasks: number;
  total_tasks: number;
}

export const ProjectProgress: React.FC<{ projects: ProjectProgressItem[] }> = ({ projects }) => {
  return (
    <div className="ss-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-[#252824]">Project Progress</h2>
          <p className="text-xs text-[#777B73]">Calculated from completed vs. total project tasks</p>
        </div>
        <Link to="/projects" className="text-xs font-semibold text-[#D97745] hover:underline">
          View all
        </Link>
      </div>

      {projects.length === 0 ? (
        <p className="py-6 text-center text-xs text-[#777B73]">No active projects assigned yet.</p>
      ) : (
        <div className="space-y-4">
          {projects.map((p) => (
            <div key={p.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Link
                  to={`/projects/${p.id}`}
                  className="truncate text-sm font-semibold text-[#252824] hover:text-[#D97745]"
                >
                  <span className="mr-2 font-mono text-xs text-[#777B73]">{p.code}</span>
                  {p.name}
                </Link>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge value={p.status} />
                  <span className="w-10 text-right text-xs font-bold text-[#252824]">
                    {p.progress_percentage}%
                  </span>
                </div>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#F0F0EA]">
                <div
                  className="h-full rounded-full bg-[#657B63] transition-all"
                  style={{ width: `${p.progress_percentage}%` }}
                />
              </div>
              <div className="text-[11px] text-[#777B73]">
                {p.completed_tasks} of {p.total_tasks} tasks completed
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
