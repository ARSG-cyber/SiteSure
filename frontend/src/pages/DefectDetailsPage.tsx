import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  MessageSquare,
  Play,
  Send,
  ShieldAlert,
  Upload,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { defectService } from '../services/defectService';
import { organizationService } from '../services/organizationService';
import { getApiErrorMessage } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatDateTime, formatStatusLabel } from '../utils/format';
import { getStatusStyle } from '../utils/statusStyles';
import { PageHeader } from '../components/layout/PageHeader';
import { LoadingState } from '../components/ui/LoadingState';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Select } from '../components/ui/Select';
import { Input } from '../components/ui/Input';

const MAIN_PIPELINE = [
  'REPORTED',
  'ASSIGNED',
  'IN_PROGRESS',
  'SUBMITTED_FOR_VERIFICATION',
  'VERIFIED',
  'CLOSED',
];

export const DefectDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [actionModal, setActionModal] = useState<
    null | 'ASSIGN' | 'SUBMIT' | 'VERIFY' | 'REJECT' | 'CLOSE' | 'CANCEL'
  >(null);
  const [assigneeId, setAssigneeId] = useState('');
  const [deadline, setDeadline] = useState('');
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [correctionFiles, setCorrectionFiles] = useState<FileList | null>(null);
  const [actionError, setActionError] = useState('');

  const [newCommentText, setNewCommentText] = useState('');
  const [commentFile, setCommentFile] = useState<File | null>(null);
  const [commentError, setCommentError] = useState('');
  const [evidenceError, setEvidenceError] = useState('');

  const { data: defect, isLoading } = useQuery({
    queryKey: ['defect', id],
    queryFn: () => defectService.getById(id!),
    enabled: Boolean(id),
  });

  const canListMembers =
    user && ['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER', 'SUPERVISOR'].includes(user.role);

  const { data: orgMembers = [] } = useQuery({
    queryKey: ['org-members-active'],
    queryFn: () => organizationService.listMembers({ isActive: 'true' }),
    enabled: Boolean(canListMembers),
  });

  const refreshDefect = () => {
    queryClient.invalidateQueries({ queryKey: ['defect', id] });
    queryClient.invalidateQueries({ queryKey: ['defects'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const startMutation = useMutation({
    mutationFn: () => defectService.start(id!),
    onSuccess: refreshDefect,
    onError: (err) => setActionError(getApiErrorMessage(err)),
  });

  const workflowMutation = useMutation({
    mutationFn: async () => {
      if (!actionModal) return;
      if (actionModal === 'ASSIGN') {
        return defectService.assign(id!, {
          assignedTo: assigneeId,
          correctionDeadline: deadline ? new Date(deadline).toISOString() : null,
          comment: comment || undefined,
        });
      }
      if (actionModal === 'SUBMIT') {
        const fd = new FormData();
        if (comment) fd.append('comment', comment);
        if (correctionFiles) {
          Array.from(correctionFiles).forEach((f) => fd.append('photos', f));
        }
        return defectService.submitForVerification(id!, fd);
      }
      if (actionModal === 'VERIFY') {
        return defectService.verify(id!, comment || undefined);
      }
      if (actionModal === 'REJECT') {
        return defectService.reject(id!, { reason, comment: comment || undefined });
      }
      if (actionModal === 'CLOSE') {
        return defectService.close(id!, comment || undefined);
      }
      if (actionModal === 'CANCEL') {
        return defectService.cancel(id!, { reason, comment: comment || undefined });
      }
    },
    onSuccess: () => {
      refreshDefect();
      setActionModal(null);
      setReason('');
      setComment('');
      setCorrectionFiles(null);
      setActionError('');
    },
    onError: (err) => setActionError(getApiErrorMessage(err)),
  });

  const addCommentMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('commentText', newCommentText);
      if (commentFile) fd.append('attachment', commentFile);
      return defectService.addComment(id!, fd);
    },
    onSuccess: () => {
      refreshDefect();
      setNewCommentText('');
      setCommentFile(null);
      setCommentError('');
    },
    onError: (err) => setCommentError(getApiErrorMessage(err)),
  });

  const uploadEvidenceMutation = useMutation({
    mutationFn: async ({ type, files }: { type: 'INITIAL' | 'CORRECTION'; files: FileList }) => {
      const fd = new FormData();
      fd.append('evidenceType', type);
      Array.from(files).forEach((f) => fd.append('photos', f));
      return defectService.uploadEvidence(id!, fd);
    },
    onSuccess: () => {
      refreshDefect();
      setEvidenceError('');
    },
    onError: (err) => setEvidenceError(getApiErrorMessage(err)),
  });

  if (isLoading || !defect) {
    return <LoadingState label="Loading defect record & history..." />;
  }

  const allowed = defect.allowedActions || [];
  const currentStageIndex = MAIN_PIPELINE.indexOf(defect.status);

  const openModal = (type: NonNullable<typeof actionModal>) => {
    setActionError('');
    setReason('');
    setComment('');
    setAssigneeId(defect.assigned_to || '');
    setActionModal(type);
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/defects"
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#777B73] hover:text-[#252824]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Defects
        </Link>

        <PageHeader
          title={defect.title}
          description={`${defect.project_code} · ${defect.project_name} · Location: ${defect.location}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Badge value={defect.priority} />
              <Badge value={defect.status} />
            </div>
          }
        />
      </div>

      {/* Visual Defect Lifecycle Stepper */}
      <div className="ss-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#777B73]">
            Defect Verification Lifecycle
          </h2>
          {defect.status === 'REJECTED' && (
            <span className="rounded border border-[#ECC9C4] bg-[#F9EBEB] px-2.5 py-1 text-xs font-semibold text-[#A2463A]">
              Rejected — Returned to Assigned Worker for Re-work
            </span>
          )}
          {defect.status === 'CANCELLED' && (
            <span className="rounded border border-[#DFDFD6] bg-[#F0F0EA] px-2.5 py-1 text-xs font-semibold text-[#6A6A63]">
              Defect Cancelled
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {MAIN_PIPELINE.map((stage, idx) => {
            const style = getStatusStyle(stage);
            const isCurrent = defect.status === stage;
            const isPassed = currentStageIndex > idx;
            return (
              <div
                key={stage}
                className={`rounded-md border p-2.5 text-xs transition-colors ${
                  isCurrent
                    ? `${style.bg} ${style.border} ${style.text} font-bold`
                    : isPassed
                    ? 'border-[#CCDEC9] bg-[#EAF0E8]/60 text-[#476B4E] font-semibold'
                    : 'border-[#E8E8E2] bg-[#F6F6F2]/50 text-[#777B73]'
                }`}
              >
                <div className="text-[10px] uppercase tracking-wider opacity-75">Step {idx + 1}</div>
                <div className="mt-0.5 truncate">{formatStatusLabel(stage)}</div>
              </div>
            );
          })}
        </div>

        {/* Role-aware & State-aware Action Bar */}
        {allowed.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E8E8E2] pt-4">
            <span className="mr-2 text-xs font-semibold text-[#777B73]">Available Actions:</span>
            {allowed.includes('ASSIGN') && (
              <Button size="sm" variant="outline" onClick={() => openModal('ASSIGN')}>
                <UserCheck className="h-3.5 w-3.5" />
                {defect.assigned_to ? 'Reassign' : 'Assign Responsible Person'}
              </Button>
            )}
            {allowed.includes('START') && (
              <Button
                size="sm"
                loading={startMutation.isPending}
                onClick={() => startMutation.mutate()}
              >
                <Play className="h-3.5 w-3.5" />
                {defect.status === 'REJECTED' ? 'Resume Correction (In Progress)' : 'Start Correction'}
              </Button>
            )}
            {allowed.includes('SUBMIT_FOR_VERIFICATION') && (
              <Button size="sm" onClick={() => openModal('SUBMIT')}>
                <Upload className="h-3.5 w-3.5" />
                Submit for Verification
              </Button>
            )}
            {allowed.includes('VERIFY') && (
              <Button size="sm" variant="secondary" onClick={() => openModal('VERIFY')}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verify Correction
              </Button>
            )}
            {allowed.includes('REJECT') && (
              <Button size="sm" variant="danger" onClick={() => openModal('REJECT')}>
                <XCircle className="h-3.5 w-3.5" />
                Reject Correction
              </Button>
            )}
            {allowed.includes('CLOSE') && (
              <Button size="sm" variant="secondary" onClick={() => openModal('CLOSE')}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Close Defect
              </Button>
            )}
            {allowed.includes('CANCEL') && (
              <Button size="sm" variant="ghost" onClick={() => openModal('CANCEL')}>
                Cancel Defect
              </Button>
            )}
          </div>
        )}

        {defect.status === 'SUBMITTED_FOR_VERIFICATION' &&
          defect.corrected_by === user?.id && (
            <div className="mt-3 flex items-center gap-2 rounded border border-[#EEDBB1] bg-[#FAF3E1] px-3 py-2 text-xs text-[#9A6F22]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>
                Separation of duties: because you submitted this correction, another Engineer or Project Manager must verify it.
              </span>
            </div>
          )}

        {actionError && (
          <div className="mt-3 rounded border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
            {actionError}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Details */}
          <div className="ss-card p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#252824]">Defect Description</h2>
            <p className="whitespace-pre-line text-sm text-[#252824]">{defect.description}</p>
            <div className="grid grid-cols-2 gap-4 border-t border-[#E8E8E2] pt-4 text-xs sm:grid-cols-4">
              <div>
                <div className="text-[#777B73]">Reported By</div>
                <div className="mt-0.5 font-semibold">{defect.reported_by_name}</div>
              </div>
              <div>
                <div className="text-[#777B73]">Assigned To</div>
                <div className="mt-0.5 font-semibold">{defect.assigned_to_name || 'Unassigned'}</div>
              </div>
              <div>
                <div className="text-[#777B73]">Correction Deadline</div>
                <div className="mt-0.5 font-semibold">{formatDate(defect.correction_deadline)}</div>
              </div>
              <div>
                <div className="text-[#777B73]">Verified By</div>
                <div className="mt-0.5 font-semibold">{defect.verified_by_name || 'Pending'}</div>
              </div>
            </div>
          </div>

          {/* Separate Evidence Galleries */}
          {evidenceError && (
            <div className="rounded border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
              {evidenceError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="ss-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#252824]">
                  Original Evidence ({defect.initialEvidence?.length || 0})
                </h3>
                {user && ['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER', 'SUPERVISOR'].includes(user.role) && (
                  <label className="cursor-pointer rounded border border-[#E8E8E2] bg-[#F6F6F2] px-2.5 py-1 text-[11px] font-semibold hover:bg-[#F0F0EA]">
                    + Add Photo
                    <input
                      type="file"
                      multiple
                      accept=".jpg,.jpeg,.png,.webp"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.length) {
                          uploadEvidenceMutation.mutate({ type: 'INITIAL', files: e.target.files });
                        }
                      }}
                    />
                  </label>
                )}
              </div>
              {(defect.initialEvidence || []).length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded border border-dashed border-[#E8E8E2] py-8 text-xs text-[#777B73]">
                  <Camera className="mb-1.5 h-5 w-5" />
                  No initial photographs uploaded
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {defect.initialEvidence?.map((ev) => (
                    <a
                      key={ev.id}
                      href={ev.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="group overflow-hidden rounded border border-[#E8E8E2] bg-[#F6F6F2]"
                    >
                      <img
                        src={ev.file_url}
                        alt={ev.file_name}
                        className="h-28 w-full object-cover group-hover:opacity-90"
                      />
                      <div className="truncate px-2 py-1 text-[10px] text-[#777B73]">
                        {ev.file_name}
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="ss-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#252824]">
                  Correction Evidence ({defect.correctionEvidence?.length || 0})
                </h3>
                <label className="cursor-pointer rounded border border-[#E8E8E2] bg-[#F6F6F2] px-2.5 py-1 text-[11px] font-semibold hover:bg-[#F0F0EA]">
                  + Upload Proof
                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        uploadEvidenceMutation.mutate({ type: 'CORRECTION', files: e.target.files });
                      }
                    }}
                  />
                </label>
              </div>
              {(defect.correctionEvidence || []).length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded border border-dashed border-[#E8E8E2] py-8 text-xs text-[#777B73]">
                  <Camera className="mb-1.5 h-5 w-5" />
                  No correction photographs uploaded yet
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {defect.correctionEvidence?.map((ev) => (
                    <a
                      key={ev.id}
                      href={ev.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="group overflow-hidden rounded border border-[#E8E8E2] bg-[#F6F6F2]"
                    >
                      <img
                        src={ev.file_url}
                        alt={ev.file_name}
                        className="h-28 w-full object-cover group-hover:opacity-90"
                      />
                      <div className="truncate px-2 py-1 text-[10px] text-[#777B73]">
                        {ev.file_name}
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Comments */}
          <div className="ss-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#777B73]" />
              <h3 className="text-sm font-bold text-[#252824]">
                Discussion &amp; Field Notes ({defect.comments?.length || 0})
              </h3>
            </div>

            <div className="space-y-3">
              {(defect.comments || []).map((c) => (
                <div key={c.id} className="rounded-md border border-[#E8E8E2] bg-[#F6F6F2]/60 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#252824]">{c.author_name}</span>
                    <span className="text-[11px] text-[#777B73]">{formatDateTime(c.created_at)}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#252824]">{c.comment_text}</p>
                  {c.attachment_url && (
                    <a
                      href={c.attachment_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-block text-xs font-semibold text-[#D97745] hover:underline"
                    >
                      Attachment: {c.attachment_name}
                    </a>
                  )}
                </div>
              ))}
              {(defect.comments || []).length === 0 && (
                <p className="text-xs text-[#777B73]">No comments recorded yet.</p>
              )}
            </div>

            {commentError && (
              <div className="rounded border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
                {commentError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCommentText.trim()) return;
                addCommentMutation.mutate();
              }}
              className="space-y-2 border-t border-[#E8E8E2] pt-3"
            >
              <textarea
                rows={2}
                value={newCommentText}
                onChange={(e) => setNewCommentText(e.target.value)}
                placeholder="Add a technical note or inspection update..."
                className="ss-input"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  onChange={(e) => setCommentFile(e.target.files?.[0] || null)}
                  className="text-xs text-[#777B73]"
                />
                <Button type="submit" size="sm" loading={addCommentMutation.isPending}>
                  <Send className="h-3.5 w-3.5" />
                  Post Comment
                </Button>
              </div>
            </form>
          </div>
        </div>

        {/* Full Immutable Status Audit History */}
        <div className="ss-card p-5 h-fit">
          <h2 className="mb-4 text-sm font-bold text-[#252824]">Immutable Workflow History</h2>
          <div className="space-y-4">
            {(defect.history || []).map((h) => (
              <div key={h.id} className="relative border-l-2 border-[#E8E8E2] pl-4 pb-1">
                <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-[#D97745]" />
                <div className="flex flex-wrap items-center gap-1.5">
                  {h.previous_status && (
                    <>
                      <span className="text-[11px] font-medium text-[#777B73]">
                        {formatStatusLabel(h.previous_status)}
                      </span>
                      <span className="text-[11px] text-[#777B73]">→</span>
                    </>
                  )}
                  <Badge value={h.new_status} />
                </div>
                <div className="mt-1 text-xs font-semibold text-[#252824]">
                  {h.acting_user_name}
                </div>
                <div className="text-[11px] text-[#777B73]">{formatDateTime(h.created_at)}</div>
                {h.reason && (
                  <div className="mt-1 rounded border border-[#ECC9C4] bg-[#F9EBEB] px-2 py-1 text-[11px] text-[#A2463A]">
                    Reason: {h.reason}
                  </div>
                )}
                {h.comment && (
                  <div className="mt-1 text-xs text-[#777B73] italic">&ldquo;{h.comment}&rdquo;</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Action Modal */}
      <Modal
        isOpen={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        title={
          actionModal === 'ASSIGN'
            ? 'Assign Defect'
            : actionModal === 'SUBMIT'
            ? 'Submit Correction for Verification'
            : actionModal === 'VERIFY'
            ? 'Verify Defect Correction'
            : actionModal === 'REJECT'
            ? 'Reject Correction'
            : actionModal === 'CLOSE'
            ? 'Close Verified Defect'
            : 'Cancel Defect'
        }
      >
        {actionError && (
          <div className="mb-3 rounded border border-[#ECC9C4] bg-[#F9EBEB] px-3 py-2 text-xs text-[#A2463A]">
            {actionError}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            workflowMutation.mutate();
          }}
          className="space-y-4"
        >
          {actionModal === 'ASSIGN' && (
            <>
              <Select
                label="Responsible Person"
                required
                placeholder="Select team member"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                options={orgMembers.map((m) => ({
                  value: m.user_id,
                  label: `${m.full_name} (${m.role})`,
                }))}
              />
              <Input
                label="Correction Deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </>
          )}

          {actionModal === 'SUBMIT' && (
            <div>
              <label className="ss-label">Correction Evidence Photos (JPG, PNG, WEBP)</label>
              <input
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp"
                onChange={(e) => setCorrectionFiles(e.target.files)}
                className="block w-full text-xs text-[#777B73]"
              />
            </div>
          )}

          {(actionModal === 'REJECT' || actionModal === 'CANCEL') && (
            <div>
              <label className="ss-label">
                {actionModal === 'REJECT' ? 'Mandatory Rejection Reason' : 'Mandatory Cancellation Reason'}
              </label>
              <textarea
                rows={3}
                required
                className="ss-input"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Provide a clear technical or operational reason..."
              />
            </div>
          )}

          <div>
            <label className="ss-label">Optional Comment</label>
            <textarea
              rows={2}
              className="ss-input"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Add any additional notes for the audit log..."
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setActionModal(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={actionModal === 'REJECT' || actionModal === 'CANCEL' ? 'danger' : 'primary'}
              loading={workflowMutation.isPending}
            >
              Confirm
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
