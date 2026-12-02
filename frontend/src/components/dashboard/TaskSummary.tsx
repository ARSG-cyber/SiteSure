import React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

interface TaskSummaryProps {
  summary: {
    todo_tasks: number;
    in_progress_tasks: number;
    completed_tasks: number;
    blocked_tasks: number;
  };
}

export const TaskSummary: React.FC<TaskSummaryProps> = ({ summary }) => {
  const chartData = [
    { name: 'To Do', count: summary.todo_tasks || 0 },
    { name: 'In Progress', count: summary.in_progress_tasks || 0 },
    { name: 'Completed', count: summary.completed_tasks || 0 },
    { name: 'Blocked', count: summary.blocked_tasks || 0 },
  ];

  return (
    <div className="ss-card p-5">
      <h2 className="mb-1 text-sm font-bold text-[#252824]">Task Completion Overview</h2>
      <p className="mb-4 text-xs text-[#777B73]">Distribution across operational stages</p>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E8E8E2" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#777B73' }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#777B73' }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #E8E8E2',
                borderRadius: '6px',
                fontSize: '12px',
              }}
            />
            <Bar dataKey="count" fill="#657B63" radius={[4, 4, 0, 0]} barSize={36} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
