import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { reportService } from '../services/reportService';
import { formatDate, formatRelative, formatRoleLabel } from '../utils/format';
import { PageHeader } from '../components/layout/PageHeader';
import { LoadingState } from '../components/ui/LoadingState';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { StatsCard } from '../components/dashboard/StatsCard';
import { ProjectProgress } from '../components/dashboard/ProjectProgress';
import { TaskSummary } from '../components/dashboard/TaskSummary';
import { DefectSummary } from '../components/dashboard/DefectSummary';
import { ActivityFeed } from '../components/dashboard/ActivityFeed';

const METRIC_ICONS: Record<string, typeof Building2> = {
  totalProjects: Building2,
  activeProjects: Building2,
  assignedProjects: Building2,
  totalEmployees: Users,
  totalTasks: CheckCircle2,
  myAssignedTasks: CheckCircle2,
  assignedTasks: CheckCircle2,
  pendingTasks: Clock,
  overdueTasks: Clock,
  todaysDeadlines: Clock,
  todaysWork: Clock,
  teamProgress: CheckCircle2,
  projectCompletion: CheckCircle2,
  openDefects: AlertTriangle,
  reportedDefects: AlertTriangle,
  assignedDefects: AlertTriangle,
  requiringCorrection: AlertTriangle,
  pendingSubmissions: AlertTriangle,
  verifiedDefects: CheckCircle2,
  awaitingVerification: ClipboardCheck,
  submittedCorrections: ClipboardCheck,
  pendingInspections: ClipboardCheck,
};

export const DashboardPage: React.FC = () => {
  const { user, organization } = useAuth();
  const [searchParams] = useSearchParams();
  const isOnboarding = searchParams.get('onboarding') === '1';

  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => reportService.getDashboard(),
  });

  if (isLoading) {
    return <LoadingState label="Loading operational dashboard..." rows={6} />;
  }

  if (error || !data) {
    return (
      <div className="ss-card p-6 text-sm text-[#C9685B]">
        Failed to load dashboard metrics. Please refresh the page.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.fullName}`}
        description={`${organization?.name} · ${formatRoleLabel(user?.role || '')} Overview`}
      />

      {isOnboarding && user?.role === 'COMPANY_ADMIN' && (
        <div className="ss-card border-[#E8CFC0] bg-[#F8EDE5] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-[#252824]">
              Welcome to your new SiteSure workspace
            </h2>
            <p className="mt-1 text-xs text-[#777B73]">
              Start by inviting your engineers, supervisors, and workers, then create your first construction project.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/settings/users">
              <Button variant="outline" size="sm">Invite Team Members</Button>
            </Link>
            <Link to="/projects">
              <Button size="sm">Create First Project</Button>
            </Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {data.metrics.map((metric: { key: string; label: string; value: string | number }, idx: number) => {
          const Icon = METRIC_ICONS[metric.key] || Building2;
          const tone =
            metric.key.toLowerCase().includes('defect') || metric.key.toLowerCase().includes('overdue')
              ? 'accent'
              : metric.key.toLowerCase().includes('verified') || metric.key.toLowerCase().includes('completion')
              ? 'sage'
              : 'neutral';
          return (
            <div key={metric.key} className={data.metrics.length <= 4 ? 'xl:col-span-1.5 lg:col-span-1' : idx >= 0 ? '' : ''}>
              <StatsCard label={metric.label} value={metric.value} icon={Icon} tone={tone} />
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <DefectSummary summary={data.defectSummary} />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <TaskSummary summary={data.taskSummary} />
            <ProjectProgress projects={data.projectProgress} />
          </div>
        </div>

        <div className="space-y-6">
          <div className="ss-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#252824]">Upcoming Deadlines</h2>
              <Link to="/tasks" className="text-xs font-semibold text-[#D97745] hover:underline">
                Tasks
              </Link>
            </div>
            {data.upcomingDeadlines.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#777B73]">No upcoming task deadlines.</p>
            ) : (
              <div className="space-y-3">
                {data.upcomingDeadlines.map(
                  (t: {
                    id: string;
                    title: string;
                    project_code: string;
                    priority: string;
                    deadline: string;
                    is_overdue: boolean;
                  }) => (
                    <div
                      key={t.id}
                      className="flex items-start justify-between gap-2 rounded-md border border-[#E8E8E2] bg-[#F6F6F2]/60 p-2.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[#252824]">
                          {t.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#777B73]">
                          {t.project_code} · Due {formatDate(t.deadline)}
                        </div>
                      </div>
                      <Badge value={t.is_overdue ? 'REJECTED' : t.priority} label={t.is_overdue ? 'Overdue' : undefined} />
                    </div>
                  )
                )}
              </div>
            )}
          </div>

          <div className="ss-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#252824]">Recent Notifications</h2>
              <Link to="/notifications" className="text-xs font-semibold text-[#D97745] hover:underline">
                View all
              </Link>
            </div>
            {data.recentNotifications.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#777B73]">You are all caught up.</p>
            ) : (
              <div className="space-y-2.5">
                {data.recentNotifications.slice(0, 4).map(
                  (n: { id: string; title: string; message: string; is_read: boolean; created_at: string }) => (
                    <div
                      key={n.id}
                      className={`rounded-md border p-2.5 text-xs ${
                        n.is_read
                          ? 'border-[#E8E8E2] bg-white'
                          : 'border-[#E8CFC0] bg-[#F8EDE5]/50'
                      }`}
                    >
                      <div className="font-bold text-[#252824]">{n.title}</div>
                      <div className="mt-0.5 text-[11px] text-[#777B73]">{n.message}</div>
                      <div className="mt-1 text-[10px] text-[#777B73]">
                        {formatRelative(n.created_at)}
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </div>

          <ActivityFeed items={data.recentActivity} />
        </div>
      </div>
    </div>
  );
};
