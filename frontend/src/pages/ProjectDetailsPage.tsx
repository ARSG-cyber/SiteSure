import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MapPin, Plus, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { projectService } from '../services/projectService';
import { taskService } from '../services/taskService';
import { defectService } from '../services/defectService';
import { inspectionService } from '../services/inspectionService';
import { organizationService } from '../services/organizationService';
import { getApiErrorMessage } from '../services/apiClient';
import { formatDate, formatRelative, formatRoleLabel } from '../utils/format';
import { PageHeader } from '../components/layout/PageHeader';
import { LoadingState } from '../components/ui/LoadingState';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Avatar } from '../components/ui/Avatar';
import { Modal } from '../components/ui/Modal';
import { Select } from '../components/ui/Select';
import { Input } from '../components/ui/Input';

type TabKey = 'overview' | 'tasks' | 'defects' | 'inspections' | 'team' | 'activity';

export const ProjectDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabKey>('overview');
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [projectRole, setProjectRole] = useState('Site Engineer');
  const [memberError, setMemberError] = useState('');

  const canManageTeam = user && ['COMPANY_ADMIN', 'PROJECT_MANAGER'].includes(user.role);

  const { data: overview, isLoading } = useQuery({
    queryKey: ['project-overview', id],
    queryFn: () => projectService.getOverview(id!),
    enabled: Boolean(id),
  });

  const { data: tasksData } = useQuery({
    queryKey: ['project-tasks', id],
    queryFn: () => taskService.list({ projectId: id!, limit: 50 }),
    enabled: Boolean(id) && tab === 'tasks',
  });

  const { data: defectsData } = useQuery({
    queryKey: ['project-defects', id],
    queryFn: () => defectService.list({ projectId: id!, limit: 50 }),
    enabled: Boolean(id) && tab === 'defects',
  });

  const { data: inspectionsData } = useQuery({
    queryKey: ['project-inspections', id],
    queryFn: () => inspectionService.list({ projectId: id!, limit: 50 }),
    enabled: Boolean(id) && tab === 'inspections',
  });

  const { data: orgMembers = [] } = useQuery({
    queryKey: ['org-members-active'],
    queryFn: () => organizationService.listMembers({ isActive: 'true' }),
    enabled: Boolean(canManageTeam) && memberModalOpen,
  });

  const addMemberMutation = useMutation({
    mutationFn: () => projectService.addMember(id!, { userId: selectedUserId, projectRole }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-overview', id] });
      setMemberModalOpen(false);
      setSelectedUserId('');
    },
    onError: (err) => setMemberError(getApiErrorMessage(err)),
  });

  const removeMemberMutation = useMutation({
    mutationFn: (userId: string) => projectService.removeMember(id!, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project-overview', id] });
    },
  });

  if (isLoading || !overview) {
    return <LoadingState label="Loading project workspace..." />;
  }

  const { project, progressPercentage, taskSummary, defectSummary, members, upcomingDeadlines, recentActivity } =
    overview;

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: 'overview', label: 'Overview' },
    { key: 'tasks', label: `Tasks (${taskSummary.total_tasks || 0})` },
    { key: 'defects', label: `Defects (${defectSummary.total_defects || 0})` },
    { key: 'inspections', label: 'Inspections' },
    { key: 'team', label: `Team (${members.length})` },
    { key: 'activity', label: 'Activity' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/projects"
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#777B73] hover:text-[#252824]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Projects
        </Link>
        <PageHeader
          title={`${project.code} · ${project.name}`}
          description={project.location ? `${project.location}${project.client_name ? ` · Client: ${project.client_name}` : ''}` : undefined}
          actions={<Badge value={project.status} />}
        />
      </div>

      <div className="flex overflow-x-auto border-b border-[#E8E8E2] gap-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`whitespace-nowrap px-4 py-2.5 text-xs font-bold border-b-2 transition-colors ${
              tab === t.key
                ? 'border-[#D97745] text-[#D97745]'
                : 'border-transparent text-[#777B73] hover:text-[#252824]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <div className="ss-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#252824]">Project Details &amp; Progress</h2>
                <span className="text-lg font-extrabold text-[#657B63]">{progressPercentage}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F0F0EA]">
                <div
                  className="h-full rounded-full bg-[#657B63]"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
              <p className="text-xs text-[#777B73]">
                {project.description || 'No project description provided.'}
              </p>
              <div className="grid grid-cols-2 gap-4 border-t border-[#E8E8E2] pt-4 text-xs sm:grid-cols-4">
                <div>
                  <div className="text-[#777B73]">Manager</div>
                  <div className="mt-0.5 font-semibold text-[#252824]">
                    {project.project_manager_name || 'Unassigned'}
                  </div>
                </div>
                <div>
                  <div className="text-[#777B73]">Start Date</div>
                  <div className="mt-0.5 font-semibold text-[#252824]">
                    {formatDate(project.start_date)}
                  </div>
                </div>
                <div>
                  <div className="text-[#777B73]">Target Completion</div>
                  <div className="mt-0.5 font-semibold text-[#252824]">
                    {formatDate(project.expected_completion_date)}
                  </div>
                </div>
                <div>
                  <div className="text-[#777B73]">Location</div>
                  <div className="mt-0.5 flex items-center gap-1 font-semibold text-[#252824]">
                    <MapPin className="h-3 w-3 text-[#777B73]" />
                    <span className="truncate">{project.location || '—'}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="ss-card p-5">
                <h3 className="mb-3 text-sm font-bold text-[#252824]">Task Summary</h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded bg-[#F6F6F2] p-3">
                    <div className="text-[#777B73]">Total</div>
                    <div className="text-lg font-extrabold">{taskSummary.total_tasks || 0}</div>
                  </div>
                  <div className="rounded bg-[#EAF0E8] p-3">
                    <div className="text-[#476B4E]">Completed</div>
                    <div className="text-lg font-extrabold text-[#476B4E]">
                      {taskSummary.completed_tasks || 0}
                    </div>
                  </div>
                  <div className="rounded bg-[#EBF0F4] p-3">
                    <div className="text-[#4B647A]">In Progress</div>
                    <div className="text-lg font-extrabold text-[#4B647A]">
                      {taskSummary.in_progress_tasks || 0}
                    </div>
                  </div>
                  <div className="rounded bg-[#F9EBEB] p-3">
                    <div className="text-[#A2463A]">Overdue</div>
                    <div className="text-lg font-extrabold text-[#A2463A]">
                      {taskSummary.overdue_tasks || 0}
                    </div>
                  </div>
                </div>
              </div>

              <div className="ss-card p-5">
                <h3 className="mb-3 text-sm font-bold text-[#252824]">Defect Summary</h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded bg-[#F6F6F2] p-3">
                    <div className="text-[#777B73]">Total</div>
                    <div className="text-lg font-extrabold">{defectSummary.total_defects || 0}</div>
                  </div>
                  <div className="rounded bg-[#F8EDE5] p-3">
                    <div className="text-[#A05B2E]">Open</div>
                    <div className="text-lg font-extrabold text-[#A05B2E]">
                      {defectSummary.open_defects || 0}
                    </div>
                  </div>
                  <div className="rounded bg-[#F2EEF6] p-3">
                    <div className="text-[#6D5585]">Awaiting Verify</div>
                    <div className="text-lg font-extrabold text-[#6D5585]">
                      {defectSummary.submitted_for_verification || 0}
                    </div>
                  </div>
                  <div className="rounded bg-[#EAF0E8] p-3">
                    <div className="text-[#476B4E]">Verified / Closed</div>
                    <div className="text-lg font-extrabold text-[#476B4E]">
                      {(defectSummary.verified || 0) + (defectSummary.closed || 0)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="ss-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#252824]">Team ({members.length})</h3>
                <button
                  type="button"
                  onClick={() => setTab('team')}
                  className="text-xs font-semibold text-[#D97745] hover:underline"
                >
                  Manage
                </button>
              </div>
              <div className="space-y-2.5">
                {members.slice(0, 6).map((m) => (
                  <div key={m.id} className="flex items-center gap-2.5">
                    <Avatar name={m.full_name} src={m.avatar_url} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-[#252824]">{m.full_name}</div>
                      <div className="truncate text-[11px] text-[#777B73]">{m.project_role}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="ss-card p-5">
              <h3 className="mb-3 text-sm font-bold text-[#252824]">Upcoming Deadlines</h3>
              {upcomingDeadlines.length === 0 ? (
                <p className="text-xs text-[#777B73]">No upcoming task deadlines.</p>
              ) : (
                <div className="space-y-2">
                  {upcomingDeadlines.map((d) => (
                    <div key={String(d.id)} className="rounded border border-[#E8E8E2] p-2.5 text-xs">
                      <div className="font-semibold text-[#252824]">{String(d.title)}</div>
                      <div className="mt-0.5 text-[11px] text-[#777B73]">
                        {formatDate(String(d.deadline))} · {String(d.assigned_to_name || 'Unassigned')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'tasks' && (
        <div className="ss-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#252824]">Project Tasks</h2>
            <Link to={`/tasks?projectId=${id}`}>
              <Button size="sm">Open in Task Board</Button>
            </Link>
          </div>
          <div className="divide-y divide-[#E8E8E2]">
            {(tasksData?.items || []).map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                <div>
                  <div className="font-semibold text-[#252824]">{t.title}</div>
                  <div className="text-[#777B73]">
                    Assignee: {t.assigned_to_name || 'Unassigned'} · Due {formatDate(t.deadline)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge value={t.priority} />
                  <Badge value={t.status} />
                </div>
              </div>
            ))}
            {(tasksData?.items || []).length === 0 && (
              <p className="py-6 text-center text-xs text-[#777B73]">No tasks recorded for this project.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'defects' && (
        <div className="ss-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#252824]">Project Defects</h2>
            <Link to={`/defects?new=1&projectId=${id}`}>
              <Button size="sm">
                <Plus className="h-3.5 w-3.5" />
                Report Defect
              </Button>
            </Link>
          </div>
          <div className="divide-y divide-[#E8E8E2]">
            {(defectsData?.items || []).map((d) => (
              <Link
                key={d.id}
                to={`/defects/${d.id}`}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs hover:bg-[#F6F6F2]/60 px-2 rounded"
              >
                <div>
                  <div className="font-semibold text-[#252824]">{d.title}</div>
                  <div className="text-[#777B73]">
                    {d.location} · Assigned: {d.assigned_to_name || 'Unassigned'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge value={d.priority} />
                  <Badge value={d.status} />
                </div>
              </Link>
            ))}
            {(defectsData?.items || []).length === 0 && (
              <p className="py-6 text-center text-xs text-[#777B73]">No defects logged for this project.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'inspections' && (
        <div className="ss-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#252824]">Site Inspections</h2>
            <Link to="/inspections">
              <Button size="sm" variant="outline">All Inspections</Button>
            </Link>
          </div>
          <div className="divide-y divide-[#E8E8E2]">
            {(inspectionsData?.items || []).map((insp) => (
              <Link
                key={insp.id}
                to={`/inspections/${insp.id}`}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs hover:bg-[#F6F6F2]/60 px-2 rounded"
              >
                <div>
                  <div className="font-semibold text-[#252824]">{insp.title}</div>
                  <div className="text-[#777B73]">
                    {insp.location} · Inspector: {insp.inspector_name} · {formatDate(insp.inspection_date)}
                  </div>
                </div>
                <Badge value={insp.status} />
              </Link>
            ))}
            {(inspectionsData?.items || []).length === 0 && (
              <p className="py-6 text-center text-xs text-[#777B73]">No inspections scheduled.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'team' && (
        <div className="ss-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#252824]">Assigned Project Team</h2>
            {canManageTeam && (
              <Button
                size="sm"
                onClick={() => {
                  setMemberError('');
                  setMemberModalOpen(true);
                }}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Assign Member
              </Button>
            )}
          </div>
          <div className="divide-y divide-[#E8E8E2]">
            {members.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                <div className="flex items-center gap-3">
                  <Avatar name={m.full_name} src={m.avatar_url} />
                  <div>
                    <div className="font-bold text-[#252824]">{m.full_name}</div>
                    <div className="text-[#777B73]">
                      {m.project_role} · {formatRoleLabel(m.organization_role)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[#777B73]">{m.assigned_task_count} tasks</span>
                  <Badge value={m.is_active ? 'ACTIVE' : 'CANCELLED'} label={m.is_active ? 'Active' : 'Inactive'} />
                  {canManageTeam && (
                    <button
                      type="button"
                      onClick={() => removeMemberMutation.mutate(m.user_id)}
                      className="rounded p-1.5 text-[#777B73] hover:bg-[#F9EBEB] hover:text-[#C9685B]"
                      title="Remove from project"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <div className="ss-card p-5">
          <h2 className="mb-3 text-sm font-bold text-[#252824]">Project Audit Activity</h2>
          <div className="divide-y divide-[#E8E8E2]">
            {recentActivity.map((act) => (
              <div key={String(act.id)} className="py-2.5 text-xs">
                <div className="font-medium text-[#252824]">{String(act.summary)}</div>
                <div className="mt-0.5 text-[11px] text-[#777B73]">
                  {formatRelative(String(act.created_at))}
                </div>
              </div>
            ))}
            {recentActivity.length === 0 && (
              <p className="py-6 text-center text-xs text-[#777B73]">No project activity yet.</p>
            )}
          </div>
        </div>
      )}

      <Modal
        isOpen={memberModalOpen}
        onClose={() => setMemberModalOpen(false)}
        title="Assign Team Member to Project"
      >
        {memberError && (
          <div className="mb-3 rounded border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
            {memberError}
          </div>
        )}
        <div className="space-y-4">
          <Select
            label="Organization User"
            placeholder="Select a team member"
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            options={orgMembers.map((m) => ({
              value: m.user_id,
              label: `${m.full_name} (${formatRoleLabel(m.role)})`,
            }))}
          />
          <Input
            label="Project Responsibility / Title"
            value={projectRole}
            onChange={(e) => setProjectRole(e.target.value)}
            placeholder="e.g. Lead Structural Engineer"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setMemberModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!selectedUserId || !projectRole.trim()}
              loading={addMemberMutation.isPending}
              onClick={() => addMemberMutation.mutate()}
            >
              Assign to Project
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
