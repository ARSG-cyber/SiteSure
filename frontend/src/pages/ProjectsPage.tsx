import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Archive, Building2, Edit2, MapPin, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { projectService } from '../services/projectService';
import { organizationService } from '../services/organizationService';
import { getApiErrorMessage } from '../services/apiClient';
import { Project } from '../types';
import { formatDate } from '../utils/format';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingState } from '../components/ui/LoadingState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

const projectSchema = z.object({
  name: z.string().trim().min(2, 'Project name is required'),
  code: z.string().trim().min(2, 'Project code is required'),
  description: z.string().optional(),
  location: z.string().optional(),
  clientName: z.string().optional(),
  startDate: z.string().optional(),
  expectedCompletionDate: z.string().optional(),
  status: z.enum(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED']),
  projectManagerId: z.string().optional(),
});

type ProjectForm = z.infer<typeof projectSchema>;

export const ProjectsPage: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Project | null>(null);
  const [formError, setFormError] = useState('');

  const canManage = user && ['COMPANY_ADMIN', 'PROJECT_MANAGER'].includes(user.role);

  const { data, isLoading } = useQuery({
    queryKey: ['projects', search, statusFilter],
    queryFn: () =>
      projectService.list({
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        limit: 50,
      }),
  });

  const { data: orgMembers = [] } = useQuery({
    queryKey: ['org-members-managers'],
    queryFn: () => organizationService.listMembers({ isActive: 'true' }),
    enabled: Boolean(canManage),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProjectForm>({
    resolver: zodResolver(projectSchema),
    defaultValues: { status: 'PLANNING' },
  });

  const openCreate = () => {
    setEditingProject(null);
    setFormError('');
    reset({
      name: '',
      code: '',
      description: '',
      location: '',
      clientName: '',
      startDate: '',
      expectedCompletionDate: '',
      status: 'PLANNING',
      projectManagerId: user?.id || '',
    });
    setModalOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditingProject(p);
    setFormError('');
    reset({
      name: p.name,
      code: p.code,
      description: p.description || '',
      location: p.location || '',
      clientName: p.client_name || '',
      startDate: p.start_date ? p.start_date.slice(0, 10) : '',
      expectedCompletionDate: p.expected_completion_date
        ? p.expected_completion_date.slice(0, 10)
        : '',
      status: p.status,
      projectManagerId: p.project_manager_id || '',
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: (values: ProjectForm) => {
      const payload = {
        ...values,
        projectManagerId: values.projectManagerId || null,
        startDate: values.startDate || null,
        expectedCompletionDate: values.expectedCompletionDate || null,
      };
      return editingProject
        ? projectService.update(editingProject.id, payload)
        : projectService.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setModalOpen(false);
    },
    onError: (err) => setFormError(getApiErrorMessage(err)),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => projectService.archive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setArchiveTarget(null);
    },
  });

  const projects = data?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Manage construction sites, schedules, and task-driven progress"
        actions={
          canManage && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              New Project
            </Button>
          )
        }
      />

      <div className="ss-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#777B73]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, code, location..."
            className="ss-input pl-9"
          />
        </div>

        <div className="w-full sm:w-48">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            placeholder="All Statuses"
            options={[
              { value: 'PLANNING', label: 'Planning' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'ON_HOLD', label: 'On Hold' },
              { value: 'COMPLETED', label: 'Completed' },
              { value: 'ARCHIVED', label: 'Archived' },
            ]}
          />
        </div>
      </div>

      {isLoading ? (
        <LoadingState label="Loading construction projects..." />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No projects found"
          description="Create a project or adjust your filters to view construction sites."
          action={
            canManage && (
              <Button onClick={openCreate} size="sm">
                <Plus className="h-4 w-4" />
                Create Project
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <div
              key={p.id}
              className="ss-card flex flex-col justify-between p-5 hover:border-[#D97745]/60 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded border border-[#E8E8E2] bg-[#F6F6F2] px-2 py-0.5 font-mono text-[11px] font-bold text-[#777B73]">
                    {p.code}
                  </span>
                  <Badge value={p.status} />
                </div>

                <Link
                  to={`/projects/${p.id}`}
                  className="mt-3 block text-base font-extrabold text-[#252824] hover:text-[#D97745]"
                >
                  {p.name}
                </Link>

                {p.location && (
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-[#777B73]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{p.location}</span>
                  </div>
                )}

                {p.description && (
                  <p className="mt-2.5 line-clamp-2 text-xs text-[#777B73]">{p.description}</p>
                )}

                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#777B73]">Task Progress</span>
                    <span className="font-bold text-[#252824]">{p.progress_percentage || 0}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#F0F0EA]">
                    <div
                      className="h-full rounded-full bg-[#657B63]"
                      style={{ width: `${p.progress_percentage || 0}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-[#777B73]">
                    <span>
                      {p.completed_tasks || 0}/{p.total_tasks || 0} tasks done
                    </span>
                    <span>{p.open_defects || 0} open defects</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#E8E8E2] pt-3 text-xs">
                <div className="text-[#777B73]">
                  PM: <span className="font-semibold text-[#252824]">{p.project_manager_name || 'Unassigned'}</span>
                  <div className="text-[11px]">Target: {formatDate(p.expected_completion_date)}</div>
                </div>

                <div className="flex items-center gap-1">
                  {canManage && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        title="Edit project"
                        className="rounded p-1.5 text-[#777B73] hover:bg-[#F0F0EA] hover:text-[#252824]"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      {p.status !== 'ARCHIVED' && (
                        <button
                          type="button"
                          onClick={() => setArchiveTarget(p)}
                          title="Archive project"
                          className="rounded p-1.5 text-[#777B73] hover:bg-[#F9EBEB] hover:text-[#C9685B]"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </>
                  )}
                  <Link to={`/projects/${p.id}`}>
                    <Button variant="outline" size="sm">
                      Open
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProject ? 'Edit Project' : 'Create New Project'}
        subtitle="Define project scope, schedule, and ownership"
      >
        {formError && (
          <div className="mb-3 rounded border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
            {formError}
          </div>
        )}
        <form onSubmit={handleSubmit((vals) => saveMutation.mutate(vals))} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                label="Project Name"
                placeholder="e.g. Residential Tower Block B"
                error={errors.name?.message}
                {...register('name')}
              />
            </div>
            <Input
              label="Code"
              placeholder="RTC-2026"
              error={errors.code?.message}
              {...register('code')}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Site Location" placeholder="Sector / City" {...register('location')} />
            <Input label="Client Name" placeholder="Client organization" {...register('clientName')} />
          </div>

          <div>
            <label className="ss-label">Description</label>
            <textarea
              rows={3}
              className="ss-input"
              placeholder="Scope and structural summary..."
              {...register('description')}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Start Date" type="date" {...register('startDate')} />
            <Input label="Expected Completion" type="date" {...register('expectedCompletionDate')} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Status"
              options={[
                { value: 'PLANNING', label: 'Planning' },
                { value: 'ACTIVE', label: 'Active' },
                { value: 'ON_HOLD', label: 'On Hold' },
                { value: 'COMPLETED', label: 'Completed' },
                { value: 'ARCHIVED', label: 'Archived' },
              ]}
              {...register('status')}
            />
            <Select
              label="Project Manager"
              placeholder="Select manager"
              options={orgMembers
                .filter((m) => ['COMPANY_ADMIN', 'PROJECT_MANAGER'].includes(m.role))
                .map((m) => ({ value: m.user_id, label: m.full_name }))}
              {...register('projectManagerId')}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting || saveMutation.isPending}>
              {editingProject ? 'Save Changes' : 'Create Project'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => archiveTarget && archiveMutation.mutate(archiveTarget.id)}
        title="Archive Project"
        message={`Archive "${archiveTarget?.name}"? Records and history will remain preserved.`}
        confirmLabel="Archive Project"
        loading={archiveMutation.isPending}
      />
    </div>
  );
};
