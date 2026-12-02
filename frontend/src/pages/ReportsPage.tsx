import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { reportService } from '../services/reportService';
import { projectService } from '../services/projectService';
import { downloadCsv, formatRoleLabel, formatStatusLabel } from '../utils/format';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { LoadingState } from '../components/ui/LoadingState';

const CHART_COLORS = ['#D97745', '#657B63', '#67839B', '#D5A04C', '#9B83B2', '#C9685B', '#54765C', '#96968E'];

export const ReportsPage: React.FC = () => {
  const [projectId, setProjectId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const filters = {
    ...(projectId ? { projectId } : {}),
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
  };

  const { data: projectsData } = useQuery({
    queryKey: ['projects', 'dropdown'],
    queryFn: () => projectService.list({ limit: 100 }),
  });

  const { data: projectReport = [], isLoading: loadingProj } = useQuery({
    queryKey: ['reports', 'projects', filters],
    queryFn: () => reportService.getProjectReport(filters),
  });

  const { data: defectReport, isLoading: loadingDef } = useQuery({
    queryKey: ['reports', 'defects', filters],
    queryFn: () => reportService.getDefectReport(filters),
  });

  const { data: taskReport } = useQuery({
    queryKey: ['reports', 'tasks', filters],
    queryFn: () => reportService.getTaskReport(filters),
  });

  const { data: inspectionReport } = useQuery({
    queryKey: ['reports', 'inspections', filters],
    queryFn: () => reportService.getInspectionReport(filters),
  });

  const { data: teamReport = [] } = useQuery({
    queryKey: ['reports', 'team', filters],
    queryFn: () => reportService.getTeamReport(filters),
  });

  const handleExportProjects = () => {
    downloadCsv('sitesure-project-report.csv', projectReport);
  };

  const handleExportTeam = () => {
    downloadCsv('sitesure-team-report.csv', teamReport);
  };

  if (loadingProj || loadingDef) {
    return <LoadingState label="Generating real-time operational reports..." />;
  }

  const defectStatusData = (defectReport?.byStatus || []).map((item: { status: string; count: number }) => ({
    name: formatStatusLabel(item.status),
    count: item.count,
  }));

  const defectPriorityData = (defectReport?.byPriority || []).map((item: { priority: string; count: number }) => ({
    name: item.priority,
    count: item.count,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Live quality, task execution, inspection, and team workload metrics from PostgreSQL"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={handleExportProjects}>
              <Download className="h-3.5 w-3.5" />
              Export Projects CSV
            </Button>
            <Button size="sm" variant="outline" onClick={handleExportTeam}>
              <Download className="h-3.5 w-3.5" />
              Export Team CSV
            </Button>
          </div>
        }
      />

      <div className="ss-card grid grid-cols-1 gap-3 p-4 md:grid-cols-4">
        <Select
          label="Project Filter"
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          placeholder="All Projects"
          options={(projectsData?.items || []).map((p) => ({
            value: p.id,
            label: `${p.code} · ${p.name}`,
          }))}
        />
        <Input
          label="From Date"
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
        <Input
          label="To Date"
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
        <div className="flex items-end">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => {
              setProjectId('');
              setStartDate('');
              setEndDate('');
            }}
          >
            Reset Filters
          </Button>
        </div>
      </div>

      {/* High-level KPI Summary */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <div className="ss-card p-4">
          <div className="text-xs text-[#777B73]">Total Tasks</div>
          <div className="mt-1 text-2xl font-extrabold">{taskReport?.summary?.total_tasks || 0}</div>
        </div>
        <div className="ss-card p-4">
          <div className="text-xs text-[#777B73]">Overdue Tasks</div>
          <div className="mt-1 text-2xl font-extrabold text-[#C9685B]">
            {taskReport?.summary?.overdue_tasks || 0}
          </div>
        </div>
        <div className="ss-card p-4">
          <div className="text-xs text-[#777B73]">Open Defects</div>
          <div className="mt-1 text-2xl font-extrabold text-[#D97745]">
            {defectReport?.summary?.open_defects || 0}
          </div>
        </div>
        <div className="ss-card p-4">
          <div className="text-xs text-[#777B73]">Rejected Corrections</div>
          <div className="mt-1 text-2xl font-extrabold text-[#C9685B]">
            {defectReport?.summary?.rejected_corrections || 0}
          </div>
        </div>
        <div className="ss-card p-4">
          <div className="text-xs text-[#777B73]">Completed Inspections</div>
          <div className="mt-1 text-2xl font-extrabold text-[#657B63]">
            {inspectionReport?.summary?.completed_inspections || 0}
          </div>
        </div>
        <div className="ss-card p-4">
          <div className="text-xs text-[#777B73]">Total Findings</div>
          <div className="mt-1 text-2xl font-extrabold">
            {inspectionReport?.summary?.total_findings || 0}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="ss-card p-5">
          <h2 className="mb-1 text-sm font-bold text-[#252824]">Defects by Lifecycle Status</h2>
          <p className="mb-4 text-xs text-[#777B73]">Breakdown across quality control states</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={defectStatusData} margin={{ top: 8, right: 8, left: -16, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8E8E2" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#777B73' }} interval={0} angle={-15} textAnchor="end" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#777B73' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#D97745" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ss-card p-5">
          <h2 className="mb-1 text-sm font-bold text-[#252824]">Defects by Priority</h2>
          <p className="mb-4 text-xs text-[#777B73]">Severity distribution across site issues</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={defectPriorityData}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label
                >
                  {defectPriorityData.map((_: unknown, index: number) => (
                    <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Project Breakdown Table */}
      <div className="ss-card overflow-x-auto">
        <div className="border-b border-[#E8E8E2] px-5 py-3">
          <h2 className="text-sm font-bold text-[#252824]">Project Performance Summary</h2>
        </div>
        <table className="min-w-full divide-y divide-[#E8E8E2] text-left text-xs">
          <thead className="bg-[#F6F6F2] text-[#777B73]">
            <tr>
              <th className="px-4 py-2.5 font-bold uppercase">Project</th>
              <th className="px-4 py-2.5 font-bold uppercase">Status</th>
              <th className="px-4 py-2.5 font-bold uppercase">Progress</th>
              <th className="px-4 py-2.5 font-bold uppercase">Total Tasks</th>
              <th className="px-4 py-2.5 font-bold uppercase">Completed</th>
              <th className="px-4 py-2.5 font-bold uppercase">Pending</th>
              <th className="px-4 py-2.5 font-bold uppercase">Overdue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E8E2]">
            {projectReport.map(
              (p: {
                id: string;
                code: string;
                name: string;
                status: string;
                progress_percentage: number;
                total_tasks: number;
                completed_tasks: number;
                pending_tasks: number;
                overdue_tasks: number;
              }) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-semibold">
                    {p.code} · {p.name}
                  </td>
                  <td className="px-4 py-3">{formatStatusLabel(p.status)}</td>
                  <td className="px-4 py-3 font-bold">{p.progress_percentage}%</td>
                  <td className="px-4 py-3">{p.total_tasks}</td>
                  <td className="px-4 py-3 text-[#657B63] font-semibold">{p.completed_tasks}</td>
                  <td className="px-4 py-3">{p.pending_tasks}</td>
                  <td className="px-4 py-3 text-[#C9685B] font-semibold">{p.overdue_tasks}</td>
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>

      {/* Team Workload Table */}
      <div className="ss-card overflow-x-auto">
        <div className="border-b border-[#E8E8E2] px-5 py-3">
          <h2 className="text-sm font-bold text-[#252824]">Team Task Workload</h2>
        </div>
        <table className="min-w-full divide-y divide-[#E8E8E2] text-left text-xs">
          <thead className="bg-[#F6F6F2] text-[#777B73]">
            <tr>
              <th className="px-4 py-2.5 font-bold uppercase">Member</th>
              <th className="px-4 py-2.5 font-bold uppercase">Role</th>
              <th className="px-4 py-2.5 font-bold uppercase">Assigned Tasks</th>
              <th className="px-4 py-2.5 font-bold uppercase">Completed</th>
              <th className="px-4 py-2.5 font-bold uppercase">Outstanding</th>
              <th className="px-4 py-2.5 font-bold uppercase">Overdue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E8E2]">
            {teamReport.map(
              (m: {
                user_id: string;
                full_name: string;
                role: string;
                assigned_tasks: number;
                completed_tasks: number;
                outstanding_tasks: number;
                overdue_tasks: number;
              }) => (
                <tr key={m.user_id}>
                  <td className="px-4 py-3 font-semibold">{m.full_name}</td>
                  <td className="px-4 py-3">{formatRoleLabel(m.role)}</td>
                  <td className="px-4 py-3 font-bold">{m.assigned_tasks}</td>
                  <td className="px-4 py-3 text-[#657B63] font-semibold">{m.completed_tasks}</td>
                  <td className="px-4 py-3">{m.outstanding_tasks}</td>
                  <td className="px-4 py-3 text-[#C9685B] font-semibold">{m.overdue_tasks}</td>
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
