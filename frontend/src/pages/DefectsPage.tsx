import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Camera, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { defectService } from '../services/defectService';
import { projectService } from '../services/projectService';
import { organizationService } from '../services/organizationService';
import { getApiErrorMessage } from '../services/apiClient';
import { Defect } from '../types';
import { formatDate } from '../utils/format';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { DataTable, Column } from '../components/ui/DataTable';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingState } from '../components/ui/LoadingState';

export const DefectsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState(searchParams.get('projectId') || '');
  const [modalOpen, setModalOpen] = useState(false);

  // Create form state
  const [projectId, setProjectId] = useState(searchParams.get('projectId') || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [assignedTo, setAssignedTo] = useState('');
  const [correctionDeadline, setCorrectionDeadline] = useState('');
  const [photos, setPhotos] = useState<FileList | null>(null);
  const [formError, setFormError] = useState('');

  const canReport =
    user && ['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER', 'SUPERVISOR'].includes(user.role);

  useEffect(() => {
    if (searchParams.get('new') === '1' && canReport) {
      setModalOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, canReport, setSearchParams]);

  const { data, isLoading } = useQuery({
    queryKey: ['defects', search, statusFilter, priorityFilter, projectFilter],
    queryFn: () =>
      defectService.list({
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(priorityFilter ? { priority: priorityFilter } : {}),
        ...(projectFilter ? { projectId: projectFilter } : {}),
        limit: 50,
      }),
  });

  const { data: projectsData } = useQuery({
    queryKey: ['projects', 'dropdown'],
    queryFn: () => projectService.list({ limit: 100 }),
  });

  const { data: orgMembers = [] } = useQuery({
    queryKey: ['org-members-active'],
    queryFn: () => organizationService.listMembers({ isActive: 'true' }),
    enabled: Boolean(canReport),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('projectId', projectId);
      fd.append('title', title);
      fd.append('description', description);
      fd.append('location', location);
      fd.append('priority', priority);
      if (assignedTo) fd.append('assignedTo', assignedTo);
      if (correctionDeadline) fd.append('correctionDeadline', new Date(correctionDeadline).toISOString());
      if (photos) {
        Array.from(photos).forEach((f) => fd.append('photos', f));
      }
      return defectService.create(fd);
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['defects'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setModalOpen(false);
      navigate(`/defects/${created.id}`);
    },
    onError: (err) => setFormError(getApiErrorMessage(err)),
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!projectId) {
      setFormError('Please select a project');
      return;
    }
    createMutation.mutate();
  };

  const columns: Column<Defect>[] = [
    {
      key: 'title',
      header: 'Defect',
      render: (d) => (
        <div>
          <Link to={`/defects/${d.id}`} className="font-bold text-[#252824] hover:text-[#D97745]">
            {d.title}
          </Link>
          <div className="text-xs text-[#777B73]">{d.location}</div>
        </div>
      ),
    },
    {
      key: 'project',
      header: 'Project',
      render: (d) => (
        <span className="text-xs font-semibold text-[#252824]">
          {d.project_code} · {d.project_name}
        </span>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (d) => <Badge value={d.priority} />,
    },
    {
      key: 'status',
      header: 'Lifecycle Status',
      render: (d) => <Badge value={d.status} />,
    },
    {
      key: 'assigned',
      header: 'Assigned To',
      render: (d) => (
        <span className="text-xs text-[#252824]">{d.assigned_to_name || 'Unassigned'}</span>
      ),
    },
    {
      key: 'evidence',
      header: 'Photos',
      render: (d) => (
        <span className="inline-flex items-center gap-1 text-xs text-[#777B73]">
          <Camera className="h-3.5 w-3.5" />
          {d.evidence_count || 0}
        </span>
      ),
    },
    {
      key: 'deadline',
      header: 'Deadline',
      render: (d) => <span className="text-xs text-[#777B73]">{formatDate(d.correction_deadline)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Defects & Quality Control"
        description="Traceable construction defect reporting, correction evidence, and verification"
        actions={
          canReport && (
            <Button
              onClick={() => {
                setProjectId(projectFilter || projectsData?.items[0]?.id || '');
                setTitle('');
                setDescription('');
                setLocation('');
                setPriority('MEDIUM');
                setAssignedTo('');
                setCorrectionDeadline('');
                setPhotos(null);
                setFormError('');
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Report Defect
            </Button>
          )
        }
      />

      <div className="ss-card flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#777B73]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search defects by title, location, or description..."
            className="ss-input pl-9"
          />
        </div>
        <div className="w-full lg:w-52">
          <Select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            placeholder="All Projects"
            options={(projectsData?.items || []).map((p) => ({
              value: p.id,
              label: `${p.code} · ${p.name}`,
            }))}
          />
        </div>
        <div className="w-full lg:w-48">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            placeholder="All Statuses"
            options={[
              { value: 'REPORTED', label: 'Reported' },
              { value: 'ASSIGNED', label: 'Assigned' },
              { value: 'IN_PROGRESS', label: 'In Progress' },
              { value: 'SUBMITTED_FOR_VERIFICATION', label: 'Submitted for Verification' },
              { value: 'REJECTED', label: 'Rejected' },
              { value: 'VERIFIED', label: 'Verified' },
              { value: 'CLOSED', label: 'Closed' },
              { value: 'CANCELLED', label: 'Cancelled' },
            ]}
          />
        </div>
        <div className="w-full lg:w-40">
          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            placeholder="All Priorities"
            options={[
              { value: 'LOW', label: 'Low' },
              { value: 'MEDIUM', label: 'Medium' },
              { value: 'HIGH', label: 'High' },
              { value: 'CRITICAL', label: 'Critical' },
            ]}
          />
        </div>
      </div>

      {isLoading ? (
        <LoadingState label="Loading defect register..." />
      ) : (
        <DataTable
          columns={columns}
          data={data?.items || []}
          keyExtractor={(d) => d.id}
          onRowClick={(d) => navigate(`/defects/${d.id}`)}
          emptyState={
            <EmptyState
              icon={AlertTriangle}
              title="No defects found"
              description="No quality defects match your current filters."
            />
          }
        />
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Report Construction Defect"
        subtitle="Log site quality issues with location and initial photographic evidence"
        maxWidth="max-w-xl"
      >
        {formError && (
          <div className="mb-3 rounded border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
            {formError}
          </div>
        )}
        <form onSubmit={handleCreateSubmit} className="space-y-3.5">
          <Select
            label="Project"
            required
            placeholder="Select project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            options={(projectsData?.items || []).map((p) => ({
              value: p.id,
              label: `${p.code} · ${p.name}`,
            }))}
          />

          <Input
            label="Defect Title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Honeycombing on Column C-12 base"
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Construction Location"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Basement B2 · Grid C-12"
            />
            <Select
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              options={[
                { value: 'LOW', label: 'Low' },
                { value: 'MEDIUM', label: 'Medium' },
                { value: 'HIGH', label: 'High' },
                { value: 'CRITICAL', label: 'Critical' },
              ]}
            />
          </div>

          <div>
            <label className="ss-label">Description</label>
            <textarea
              rows={3}
              required
              className="ss-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the quality issue and specification requirement..."
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Assign To (Optional)"
              placeholder="Leave unassigned (Reported)"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              options={orgMembers.map((m) => ({
                value: m.user_id,
                label: `${m.full_name} (${m.role})`,
              }))}
            />
            <Input
              label="Correction Deadline"
              type="date"
              value={correctionDeadline}
              onChange={(e) => setCorrectionDeadline(e.target.value)}
            />
          </div>

          <div>
            <label className="ss-label">Initial Photographs (JPG, PNG, WEBP · Max 10MB)</label>
            <input
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={(e) => setPhotos(e.target.files)}
              className="block w-full text-xs text-[#777B73] file:mr-3 file:rounded-md file:border file:border-[#E8E8E2] file:bg-[#F6F6F2] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#252824] hover:file:bg-[#F0F0EA]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Submit Defect Report
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
