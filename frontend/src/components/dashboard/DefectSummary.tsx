import React from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../ui/Badge';

interface DefectSummaryProps {
  summary: Record<string, number>;
}

const STAGES = [
  'REPORTED',
  'ASSIGNED',
  'IN_PROGRESS',
  'SUBMITTED_FOR_VERIFICATION',
  'REJECTED',
  'VERIFIED',
  'CLOSED',
  'CANCELLED',
];

const KEY_MAP: Record<string, string> = {
  REPORTED: 'reported',
  ASSIGNED: 'assigned',
  IN_PROGRESS: 'in_progress',
  SUBMITTED_FOR_VERIFICATION: 'submitted_for_verification',
  REJECTED: 'rejected',
  VERIFIED: 'verified',
  CLOSED: 'closed',
  CANCELLED: 'cancelled',
};

export const DefectSummary: React.FC<DefectSummaryProps> = ({ summary }) => {
  return (
    <div className="ss-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-[#252824]">Defect Lifecycle Overview</h2>
          <p className="text-xs text-[#777B73]">Live count by verification workflow state</p>
        </div>
        <Link to="/defects" className="text-xs font-semibold text-[#D97745] hover:underline">
          Manage defects
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {STAGES.map((stage) => (
          <div
            key={stage}
            className="rounded-md border border-[#E8E8E2] bg-[#F6F6F2]/70 p-3 flex flex-col justify-between gap-2"
          >
            <Badge value={stage} />
            <div className="text-xl font-extrabold text-[#252824]">
              {summary[KEY_MAP[stage]] || 0}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
