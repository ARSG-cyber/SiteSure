export interface StatusStyle {
  bg: string;
  text: string;
  dot: string;
  border: string;
  hex: string;
}

export const DEFECT_STATUS_STYLES: Record<string, StatusStyle> = {
  REPORTED: {
    bg: 'bg-[#F8EDE5]',
    text: 'text-[#A05B2E]',
    dot: 'bg-[#C77B48]',
    border: 'border-[#E8CFC0]',
    hex: '#C77B48',
  },
  ASSIGNED: {
    bg: 'bg-[#FAF3E1]',
    text: 'text-[#9A6F22]',
    dot: 'bg-[#D5A04C]',
    border: 'border-[#EEDBB1]',
    hex: '#D5A04C',
  },
  IN_PROGRESS: {
    bg: 'bg-[#EBF0F4]',
    text: 'text-[#4B647A]',
    dot: 'bg-[#67839B]',
    border: 'border-[#CFDCE6]',
    hex: '#67839B',
  },
  SUBMITTED_FOR_VERIFICATION: {
    bg: 'bg-[#F2EEF6]',
    text: 'text-[#6D5585]',
    dot: 'bg-[#9B83B2]',
    border: 'border-[#DDD2E8]',
    hex: '#9B83B2',
  },
  VERIFIED: {
    bg: 'bg-[#EAF0E8]',
    text: 'text-[#476B4E]',
    dot: 'bg-[#6C9272]',
    border: 'border-[#CCDEC9]',
    hex: '#6C9272',
  },
  CLOSED: {
    bg: 'bg-[#E6ECE7]',
    text: 'text-[#39553F]',
    dot: 'bg-[#54765C]',
    border: 'border-[#C5D4C8]',
    hex: '#54765C',
  },
  REJECTED: {
    bg: 'bg-[#F9EBEB]',
    text: 'text-[#A2463A]',
    dot: 'bg-[#C9685B]',
    border: 'border-[#ECC9C4]',
    hex: '#C9685B',
  },
  CANCELLED: {
    bg: 'bg-[#F0F0EA]',
    text: 'text-[#6A6A63]',
    dot: 'bg-[#96968E]',
    border: 'border-[#DFDFD6]',
    hex: '#96968E',
  },
};

export const GENERIC_STATUS_STYLES: Record<string, StatusStyle> = {
  ...DEFECT_STATUS_STYLES,
  PLANNING: DEFECT_STATUS_STYLES.ASSIGNED,
  ACTIVE: DEFECT_STATUS_STYLES.VERIFIED,
  ON_HOLD: DEFECT_STATUS_STYLES.REPORTED,
  COMPLETED: DEFECT_STATUS_STYLES.CLOSED,
  ARCHIVED: DEFECT_STATUS_STYLES.CANCELLED,
  TODO: DEFECT_STATUS_STYLES.REPORTED,
  BLOCKED: DEFECT_STATUS_STYLES.REJECTED,
  SCHEDULED: DEFECT_STATUS_STYLES.ASSIGNED,
  LOW: {
    bg: 'bg-[#F0F0EA]',
    text: 'text-[#5A5D55]',
    dot: 'bg-[#96968E]',
    border: 'border-[#E0E0D8]',
    hex: '#96968E',
  },
  MEDIUM: {
    bg: 'bg-[#FAF3E1]',
    text: 'text-[#9A6F22]',
    dot: 'bg-[#D5A04C]',
    border: 'border-[#EEDBB1]',
    hex: '#D5A04C',
  },
  HIGH: {
    bg: 'bg-[#F8EDE5]',
    text: 'text-[#A05B2E]',
    dot: 'bg-[#D97745]',
    border: 'border-[#E8CFC0]',
    hex: '#D97745',
  },
  URGENT: DEFECT_STATUS_STYLES.REJECTED,
  CRITICAL: DEFECT_STATUS_STYLES.REJECTED,
};

export function getStatusStyle(status: string): StatusStyle {
  return GENERIC_STATUS_STYLES[status] || DEFECT_STATUS_STYLES.CANCELLED;
}
