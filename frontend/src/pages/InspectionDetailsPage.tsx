import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CheckCircle2, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { inspectionService } from '../services/inspectionService';
import { organizationService } from '../services/organizationService';
import { getApiErrorMessage } from '../services/apiClient';
import { InspectionFinding } from '../types';
import { formatDateTime } from '../utils/format';
import { PageHeader } from '../components/layout/PageHeader';
import { LoadingState } from '../components/ui/LoadingState';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';

export const InspectionDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [findingModalOpen, setFindingModalOpen] = useState(false);
  const [findingTitle, setFindingTitle] = useState('');
  const [findingDesc, setFindingDesc] = useState('');
  const [findingSeverity, setFindingSeverity] = useState('MEDIUM');
  const [findingPhotos, setFindingPhotos] = useState<FileList | null>(null);
  const [findingError, setFindingError] = useState('');

  const [convertTarget, setConvertTarget] = useState<InspectionFinding | null>(null);
  const [assigneeId, setAssigneeId] = useState('');
  const [convertError, setConvertError] = useState('');

  const canManage = user && ['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER'].includes(user.role);

  const { data: inspection, isLoading } = useQuery({
    queryKey: ['inspection', id],
    queryFn: () => inspectionService.getById(id!),
    enabled: Boolean(id),
  });

  const { data: orgMembers = [] } = useQuery({
    queryKey: ['org-members-active'],
    queryFn: () => organizationService.listMembers({ isActive: 'true' }),
    enabled: Boolean(canManage),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['inspection', id] });
    queryClient.invalidateQueries({ queryKey: ['inspections'] });
  };

  const completeMutation = useMutation({
    mutationFn: () => inspectionService.complete(id!),
    onSuccess: refresh,
  });

  const addFindingMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('title', findingTitle);
      fd.append('description', findingDesc);
      fd.append('severity', findingSeverity);
      if (findingPhotos) Array.from(findingPhotos).forEach((f) => fd.append('photos', f));
      return inspectionService.addFinding(id!, fd);
    },
    onSuccess: () => {
      refresh();
      setFindingModalOpen(false);
      setFindingTitle('');
      setFindingDesc('');
      setFindingPhotos(null);
      setFindingError('');
    },
    onError: (err) => setFindingError(getApiErrorMessage(err)),
  });

  const convertMutation = useMutation({
    mutationFn: () =>
      inspectionService.convertFindingToDefect(convertTarget!.id, {
        assignedTo: assigneeId || null,
      }),
    onSuccess: () => {
      refresh();
      queryClient.invalidateQueries({ queryKey: ['defects'] });
      setConvertTarget(null);
      setAssigneeId('');
    },
    onError: (err) => setConvertError(getApiErrorMessage(err)),
  });

  if (isLoading || !inspection) {
    return <LoadingState label="Loading inspection details..." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/inspections"
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#777B73] hover:text-[#252824]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Inspections
        </Link>

        <PageHeader
          title={inspection.title}
          description={`${inspection.project_code} · ${inspection.project_name} · ${inspection.location}`}
          actions={
            <div className="flex items-center gap-2">
              <Badge value={inspection.status} />
              {canManage && inspection.status !== 'COMPLETED' && (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={completeMutation.isPending}
                  onClick={() => completeMutation.mutate()}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Complete Inspection
                </Button>
              )}
            </div>
          }
        />
      </div>

      <div className="ss-card p-5 space-y-3">
        <p className="text-sm text-[#252824]">
          {inspection.description || 'No checklist description provided.'}
        </p>
        <div className="grid grid-cols-2 gap-4 border-t border-[#E8E8E2] pt-3 text-xs sm:grid-cols-4">
          <div>
            <div className="text-[#777B73]">Inspector</div>
            <div className="mt-0.5 font-semibold">{inspection.inspector_name}</div>
          </div>
          <div>
            <div className="text-[#777B73]">Inspection Date</div>
            <div className="mt-0.5 font-semibold">{formatDateTime(inspection.inspection_date)}</div>
          </div>
          <div>
            <div className="text-[#777B73]">Location</div>
            <div className="mt-0.5 font-semibold">{inspection.location}</div>
          </div>
          <div>
            <div className="text-[#777B73]">Completed At</div>
            <div className="mt-0.5 font-semibold">
              {inspection.completed_at ? formatDateTime(inspection.completed_at) : 'Pending'}
            </div>
          </div>
        </div>
      </div>

      <div className="ss-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#252824]">
              Inspection Findings ({inspection.findings?.length || 0})
            </h2>
            <p className="text-xs text-[#777B73]">
              Convert non-conformance findings directly into tracked defects
            </p>
          </div>
          {canManage && (
            <Button
              size="sm"
              onClick={() => {
                setFindingError('');
                setFindingModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Record Finding
            </Button>
          )}
        </div>

        {(inspection.findings || []).length === 0 ? (
          <p className="py-6 text-center text-xs text-[#777B73]">
            No findings recorded for this inspection yet.
          </p>
        ) : (
          <div className="divide-y divide-[#E8E8E2]">
            {inspection.findings?.map((f) => {
              const findingPhotosList = (inspection.evidence || []).filter(
                (ev) => ev.finding_id === f.id
              );
              return (
                <div key={f.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#252824]">{f.title}</span>
                        <Badge value={f.severity} />
                      </div>
                      <p className="mt-1 text-xs text-[#777B73]">{f.description}</p>
                    </div>

                    <div>
                      {f.converted_to_defect_id ? (
                        <Link
                          to={`/defects/${f.converted_to_defect_id}`}
                          className="inline-flex items-center gap-1 rounded border border-[#CCDEC9] bg-[#EAF0E8] px-2.5 py-1 text-xs font-semibold text-[#476B4E] hover:underline"
                        >
                          Converted to Defect <ArrowRight className="h-3 w-3" />
                        </Link>
                      ) : (
                        canManage && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setConvertError('');
                              setConvertTarget(f);
                            }}
                          >
                            Convert to Defect
                          </Button>
                        )
                      )}
                    </div>
                  </div>

                  {findingPhotosList.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {findingPhotosList.map((ev) => (
                        <a
                          key={ev.id}
                          href={ev.file_url}
                          target="_blank"
                          rel="noreferrer"
                          className="overflow-hidden rounded border border-[#E8E8E2]"
                        >
                          <img src={ev.file_url} alt={ev.file_name} className="h-16 w-20 object-cover" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        isOpen={findingModalOpen}
        onClose={() => setFindingModalOpen(false)}
        title="Record Inspection Finding"
      >
        {findingError && (
          <div className="mb-3 rounded border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
            {findingError}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addFindingMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <Input
            label="Finding Title"
            required
            value={findingTitle}
            onChange={(e) => setFindingTitle(e.target.value)}
            placeholder="e.g. Missing stirrup hooks on Beam B-3"
          />
          <Select
            label="Severity"
            value={findingSeverity}
            onChange={(e) => setFindingSeverity(e.target.value)}
            options={[
              { value: 'LOW', label: 'Low' },
              { value: 'MEDIUM', label: 'Medium' },
              { value: 'HIGH', label: 'High' },
              { value: 'CRITICAL', label: 'Critical' },
            ]}
          />
          <div>
            <label className="ss-label">Description</label>
            <textarea
              rows={3}
              required
              className="ss-input"
              value={findingDesc}
              onChange={(e) => setFindingDesc(e.target.value)}
            />
          </div>
          <div>
            <label className="ss-label">Optional Photographs</label>
            <input
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp"
              onChange={(e) => setFindingPhotos(e.target.files)}
              className="text-xs text-[#777B73]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setFindingModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={addFindingMutation.isPending}>
              Save Finding
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title="Convert Finding into Defect"
        subtitle={`Finding: ${convertTarget?.title || ''}`}
      >
        {convertError && (
          <div className="mb-3 rounded border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
            {convertError}
          </div>
        )}
        <div className="space-y-4">
          <Select
            label="Assign Defect To (Optional)"
            placeholder="Leave unassigned (Reported)"
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
            options={orgMembers.map((m) => ({
              value: m.user_id,
              label: `${m.full_name} (${m.role})`,
            }))}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConvertTarget(null)}>
              Cancel
            </Button>
            <Button loading={convertMutation.isPending} onClick={() => convertMutation.mutate()}>
              Create Linked Defect
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
