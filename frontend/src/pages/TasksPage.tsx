import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckSquare, Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { taskService } from '../services/taskService';
import { projectService } from '../services/projectService';
import { organizationService } from '../services/organizationService';
import { getApiErrorMessage } from '../services/apiClient';
import { Task, TaskStatus } from '../types';
import { formatDate } from '../utils/format';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import { DataTable, Column } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingState } from '../components/ui/LoadingState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

const taskSchema = z.object({
  projectId: z.string().uuid('Select a project'),
  title: z.string().trim().min(2, 'Task title is required'),
  description: z.string().optional(),
  assignedTo: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
  status: z.enum(['TODO', 'IN_PROGRESS', 'COMPLETED', 'BLOCKED']),
  deadline: z.string().optional(),
});

type TaskForm = z.infer<typeof taskSchema>;

const TASK_VIEWS = [
  { key: 'all', label: 'All Tasks' },
  { key: 'my', label: 'My Tasks' },
  { key: 'pending', label: 'Pending' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'overdue', label: 'Overdue' },
];

export const TasksPage: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();

  const [view, setView] = useState(searchParams.get('view') || 'all');
  const [projectId, setProjectId] = useState(searchParams.get('projectId') || '');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [formError, setFormError] = useState('');

  const canCreateOrEdit = user && ['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER'].includes(user.role);
  const canDelete = user && ['COMPANY_ADMIN', 'PROJECT_MANAGER'].includes(user.role);

  const { data, isLoading } = useQuery({
    queryKey: ['tasks', view, projectId, priorityFilter, search],
    queryFn: () =>
      taskService.list({
        view,
        ...(projectId ? { projectId } : {}),
        ...(priorityFilter ? { priority: priorityFilter } : {}),
        ...(search ? { search } : {}),
        limit: 50,
      }),
  });

  const { data: projectsData } = useQuery({
    queryKey: ['projects', 'dropdown'],
    queryFn: () => projectService.list({ limit: 100 }),
  });

  const { data: orgMembers = [] } = useQuery({
    queryKey: ['org-members-assign'],
    queryFn: () => organizationService.listMembers({ isActive: 'true' }),
    enabled: Boolean(canCreateOrEdit),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TaskForm>({
    resolver: zodResolver(taskSchema),
    defaultValues: { priority: 'MEDIUM', status: 'TODO' },
  });

  const openCreate = () => {
    setEditingTask(null);
    setFormError('');
    reset({
      projectId: projectId || projectsData?.items[0]?.id || '',
      title: '',
      description: '',
      assignedTo: '',
      priority: 'MEDIUM',
      status: 'TODO',
      deadline: '',
    });
    setModalOpen(true);
  };

  const openEdit = (task: Task) => {
    setEditingTask(task);
    setFormError('');
    reset({
      projectId: task.project_id,
      title: task.title,
      description: task.description || '',
      assignedTo: task.assigned_to || '',
      priority: task.priority,
      status: task.status,
      deadline: task.deadline ? task.deadline.slice(0, 16) : '',
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (vals: TaskForm) => {
      const payload = {
        ...vals,
        assignedTo: vals.assignedTo || null,
        deadline: vals.deadline ? new Date(vals.deadline).toISOString() : null,
      };
      return editingTask
        ? taskService.update(editingTask.id, payload)
        : taskService.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setModalOpen(false);
    },
    onError: (err) => setFormError(getApiErrorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
      taskService.updateStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => taskService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setDeleteTarget(null);
    },
  });

  const columns: Column<Task>[] = [
    {
      key: 'title',
      header: 'Task',
      render: (t) => (
        <div>
          <div className="font-semibold text-[#252824]">{t.title}</div>
          {t.description && (
            <div className="line-clamp-1 text-xs text-[#777B73]">{t.description}</div>
          )}
        </div>
      ),
    },
    {
      key: 'project',
      header: 'Project',
      render: (t) => (
        <span className="text-xs font-semibold text-[#252824]">
          {t.project_code} · {t.project_name}
        </span>
      ),
    },
    {
      key: 'assignee',
      header: 'Assigned To',
      render: (t) =>
        t.assigned_to_name ? (
          <div className="flex items-center gap-2">
            <Avatar name={t.assigned_to_name} src={t.assigned_to_avatar} size="sm" />
            <span className="text-xs font-medium">{t.assigned_to_name}</span>
          </div>
        ) : (
          <span className="text-xs text-[#777B73]">Unassigned</span>
        ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (t) => <Badge value={t.priority} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => {
        const canUpdateStatus =
          user &&
          (!['WORKER', 'SUBCONTRACTOR'].includes(user.role) || t.assigned_to === user.id);
        return canUpdateStatus ? (
          <select
            aria-label={`Status for ${t.title}`}
            value={t.status}
            onChange={(e) =>
              statusMutation.mutate({ id: t.id, status: e.target.value as TaskStatus })
            }
            className="rounded border border-[#E8E8E2] bg-[#F6F6F2] px-2 py-1 text-xs font-semibold text-[#252824] focus:border-[#D97745] focus:outline-none"
          >
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="BLOCKED">Blocked</option>
          </select>
        ) : (
          <Badge value={t.status} />
        );
      },
    },
    {
      key: 'deadline',
      header: 'Deadline',
      render: (t) => (
        <div className="flex items-center gap-1.5 text-xs">
          <span className={t.is_overdue ? 'font-bold text-[#C9685B]' : 'text-[#777B73]'}>
            {formatDate(t.deadline)}
          </span>
          {t.is_overdue && <Badge value="REJECTED" label="Overdue" showDot={false} />}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (t) => (
        <div className="flex items-center gap-1">
          {canCreateOrEdit && (
            <button
              type="button"
              onClick={() => openEdit(t)}
              title="Edit task"
              className="rounded p-1.5 text-[#777B73] hover:bg-[#F0F0EA] hover:text-[#252824]"
            >
              <Edit2 className="h-3.5 w-3.5" />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => setDeleteTarget(t)}
              title="Delete task"
              className="rounded p-1.5 text-[#777B73] hover:bg-[#F9EBEB] hover:text-[#C9685B]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Task Management"
        description="Assign field responsibilities, monitor deadlines, and track completion"
        actions={
          canCreateOrEdit && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create Task
            </Button>
          )
        }
      />

      <div className="flex flex-wrap gap-1.5">
        {TASK_VIEWS.map((v) => (
          <button
            key={v.key}
            type="button"
            onClick={() => setView(v.key)}
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
              view === v.key
                ? 'border-[#D97745] bg-[#F8EDE5] text-[#D97745]'
                : 'border-[#E8E8E2] bg-white text-[#777B73] hover:text-[#252824]'
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div className="ss-card flex flex-col gap-3 p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#777B73]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks by title or description..."
            className="ss-input pl-9"
          />
        </div>
        <div className="w-full md:w-56">
          <Select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            placeholder="All Projects"
            options={(projectsData?.items || []).map((p) => ({
              value: p.id,
              label: `${p.code} · ${p.name}`,
            }))}
          />
        </div>
        <div className="w-full md:w-44">
          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            placeholder="All Priorities"
            options={[
              { value: 'LOW', label: 'Low' },
              { value: 'MEDIUM', label: 'Medium' },
              { value: 'HIGH', label: 'High' },
              { value: 'URGENT', label: 'Urgent' },
            ]}
          />
        </div>
      </div>

      {isLoading ? (
        <LoadingState label="Loading site tasks..." />
      ) : (
        <DataTable
          columns={columns}
          data={data?.items || []}
          keyExtractor={(t) => t.id}
          emptyState={
            <EmptyState
              icon={CheckSquare}
              title="No tasks match your filters"
              description="Adjust the view filter or create a new task to assign field work."
            />
          }
        />
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? 'Edit Task' : 'Create Task'}
      >
        {formError && (
          <div className="mb-3 rounded border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
            {formError}
          </div>
        )}
        <form onSubmit={handleSubmit((vals) => saveMutation.mutate(vals))} className="space-y-3.5">
          {!editingTask && (
            <Select
              label="Project"
              placeholder="Select project"
              error={errors.projectId?.message}
              options={(projectsData?.items || []).map((p) => ({
                value: p.id,
                label: `${p.code} · ${p.name}`,
              }))}
              {...register('projectId')}
            />
          )}

          <Input
            label="Task Title"
            placeholder="e.g. Level 4 shear wall concrete pour"
            error={errors.title?.message}
            {...register('title')}
          />

          <div>
            <label className="ss-label">Description</label>
            <textarea rows={3} className="ss-input" {...register('description')} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Assigned To"
              placeholder="Unassigned"
              options={orgMembers.map((m) => ({
                value: m.user_id,
                label: `${m.full_name} (${m.role})`,
              }))}
              {...register('assignedTo')}
            />
            <Input label="Deadline" type="datetime-local" {...register('deadline')} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Priority"
              options={[
                { value: 'LOW', label: 'Low' },
                { value: 'MEDIUM', label: 'Medium' },
                { value: 'HIGH', label: 'High' },
                { value: 'URGENT', label: 'Urgent' },
              ]}
              {...register('priority')}
            />
            <Select
              label="Status"
              options={[
                { value: 'TODO', label: 'To Do' },
                { value: 'IN_PROGRESS', label: 'In Progress' },
                { value: 'COMPLETED', label: 'Completed' },
                { value: 'BLOCKED', label: 'Blocked' },
              ]}
              {...register('status')}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting || saveMutation.isPending}>
              {editingTask ? 'Save Changes' : 'Create Task'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Task"
        message={`Delete task "${deleteTarget?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Task"
        loading={deleteMutation.isPending}
      />
    </div>
  );
};
