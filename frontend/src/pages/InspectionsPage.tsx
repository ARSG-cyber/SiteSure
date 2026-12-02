import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { inspectionService } from '../services/inspectionService';
import { projectService } from '../services/projectService';
import { organizationService } from '../services/organizationService';
import { getApiErrorMessage } from '../services/apiClient';
import { Inspection } from '../types';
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

export const InspectionsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [projectId, setProjectId] = useState('');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [inspectionDate, setInspectionDate] = useState('');
  const [inspectorId, setInspectorId] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<FileList | null>(null);
  const [formError, setFormError] = useState('');

  const canCreate = user && ['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER'].includes(user.role);

  const { data, isLoading } = useQuery({
    queryKey: ['inspections', search, statusFilter],
    queryFn: () =>
      inspectionService.list({
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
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
    enabled: Boolean(canCreate),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('projectId', projectId);
      fd.append('title', title);
      fd.append('location', location);
      fd.append('inspectionDate', new Date(inspectionDate).toISOString());
      if (inspectorId) fd.append('inspectorId', inspectorId);
      if (description) fd.append('description', description);
      if (photos) Array.from(photos).forEach((f) => fd.append('photos', f));
      return inspectionService.create(fd);
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['inspections'] });
      setModalOpen(false);
      navigate(`/inspections/${created.id}`);
    },
    onError: (err) => setFormError(getApiErrorMessage(err)),
  });

  const columns: Column<Inspection>[] = [
    {
      key: 'title',
      header: 'Inspection',
      render: (i) => (
        <div>
          <Link to={`/inspections/${i.id}`} className="font-bold text-[#252824] hover:text-[#D97745]">
            {i.title}
          </Link>
          <div className="text-xs text-[#777B73]">{i.location}</div>
        </div>
      ),
    },
    {
      key: 'project',
      header: 'Project',
      render: (i) => (
        <span className="text-xs font-semibold">
          {i.project_code} · {i.project_name}
        </span>
      ),
    },
    {
      key: 'inspector',
      header: 'Inspector',
      render: (i) => <span className="text-xs">{i.inspector_name}</span>,
    },
    {
      key: 'date',
      header: 'Scheduled Date',
      render: (i) => <span className="text-xs text-[#777B73]">{formatDate(i.inspection_date)}</span>,
    },
    {
      key: 'findings',
      header: 'Findings',
      render: (i) => <span className="text-xs font-bold">{i.finding_count || 0}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (i) => <Badge value={i.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Site Inspections"
        description="Schedule QA/QC inspections, document field findings, and convert findings into defects"
        actions={
          canCreate && (
            <Button
              onClick={() => {
                setProjectId(projectsData?.items[0]?.id || '');
                setTitle('');
                setLocation('');
                setInspectionDate('');
                setInspectorId(user?.id || '');
                setDescription('');
                setPhotos(null);
                setFormError('');
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Schedule Inspection
            </Button>
          )
        }
      />

      <div className="ss-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#777B73]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search inspections..."
            className="ss-input pl-9"
          />
        </div>
        <div className="w-full sm:w-48">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            placeholder="All Statuses"
            options={[
              { value: 'SCHEDULED', label: 'Scheduled' },
              { value: 'IN_PROGRESS', label: 'In Progress' },
              { value: 'COMPLETED', label: 'Completed' },
              { value: 'CANCELLED', label: 'Cancelled' },
            ]}
          />
        </div>
      </div>

      {isLoading ? (
        <LoadingState label="Loading site inspections..." />
      ) : (
        <DataTable
          columns={columns}
          data={data?.items || []}
          keyExtractor={(i) => i.id}
          onRowClick={(i) => navigate(`/inspections/${i.id}`)}
          emptyState={
            <EmptyState
              icon={ClipboardCheck}
              title="No inspections scheduled"
              description="Schedule a structural, MEP, or safety inspection for a project."
            />
          }
        />
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Schedule Site Inspection"
      >
        {formError && (
          <div className="mb-3 rounded border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
            {formError}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-3.5"
        >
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
            label="Inspection Title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Level 5 Rebar Pre-Pour Inspection"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Location"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Tower A · Level 5"
            />
            <Input
              label="Inspection Date & Time"
              type="datetime-local"
              required
              value={inspectionDate}
              onChange={(e) => setInspectionDate(e.target.value)}
            />
          </div>
          <Select
            label="Assigned Inspector"
            value={inspectorId}
            onChange={(e) => setInspectorId(e.target.value)}
            options={orgMembers
              .filter((m) => ['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER'].includes(m.role))
              .map((m) => ({ value: m.user_id, label: m.full_name }))}
          />
          <div>
            <label className="ss-label">Scope / Checklist Notes</label>
            <textarea
              rows={3}
              className="ss-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div>
            <label className="ss-label">Optional Reference Photos</label>
            <input
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp"
              onChange={(e) => setPhotos(e.target.files)}
              className="text-xs text-[#777B73]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createMutation.isPending}>
              Schedule Inspection
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
