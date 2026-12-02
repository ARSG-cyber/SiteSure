export type Role =
  | 'COMPANY_ADMIN'
  | 'PROJECT_MANAGER'
  | 'ENGINEER'
  | 'SUPERVISOR'
  | 'WORKER'
  | 'SUBCONTRACTOR';

export type ProjectStatus = 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'COMPLETED' | 'BLOCKED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type DefectStatus =
  | 'REPORTED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'SUBMITTED_FOR_VERIFICATION'
  | 'VERIFIED'
  | 'CLOSED'
  | 'REJECTED'
  | 'CANCELLED';
export type DefectPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type InspectionStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type FindingSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface User {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  phone?: string | null;
  role: Role;
  isActive: boolean;
  createdAt?: string;
}

export interface Organization {
  id: string;
  name: string;
  logoUrl?: string | null;
  logo_url?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  status: string;
  createdAt?: string;
  created_at?: string;
}

export interface OrganizationMember {
  membership_id: string;
  organization_id: string;
  user_id: string;
  role: Role;
  is_active: boolean;
  joined_at: string;
  full_name: string;
  email: string;
  phone?: string | null;
  avatar_url?: string | null;
  open_task_count?: number;
  project_count?: number;
}

export interface Project {
  id: string;
  organization_id: string;
  name: string;
  code: string;
  description?: string | null;
  location?: string | null;
  client_name?: string | null;
  start_date?: string | null;
  expected_completion_date?: string | null;
  status: ProjectStatus;
  project_manager_id?: string | null;
  project_manager_name?: string | null;
  total_tasks?: number;
  completed_tasks?: number;
  progress_percentage?: number;
  open_defects?: number;
  member_count?: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectMember {
  id: string;
  project_id: string;
  user_id: string;
  project_role: string;
  assigned_at: string;
  full_name: string;
  email: string;
  avatar_url?: string | null;
  phone?: string | null;
  organization_role: Role;
  is_active: boolean;
  assigned_task_count: number;
  completed_task_count?: number;
  project_name?: string;
  project_code?: string;
}

export interface Task {
  id: string;
  organization_id: string;
  project_id: string;
  project_name?: string;
  project_code?: string;
  title: string;
  description?: string | null;
  assigned_to?: string | null;
  assigned_to_name?: string | null;
  assigned_to_avatar?: string | null;
  created_by?: string | null;
  created_by_name?: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  deadline?: string | null;
  completed_at?: string | null;
  is_overdue?: boolean;
  created_at: string;
  updated_at: string;
}

export interface DefectEvidence {
  id: string;
  defect_id: string;
  uploaded_by: string;
  uploaded_by_name?: string;
  evidence_type: 'INITIAL' | 'CORRECTION' | 'COMMENT_ATTACHMENT';
  file_url: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  created_at: string;
}

export interface DefectComment {
  id: string;
  defect_id: string;
  author_id: string;
  author_name: string;
  author_avatar?: string | null;
  comment_text: string;
  attachment_url?: string | null;
  attachment_name?: string | null;
  created_at: string;
}

export interface DefectHistory {
  id: string;
  defect_id: string;
  previous_status: DefectStatus | null;
  new_status: DefectStatus;
  acting_user_id: string;
  acting_user_name: string;
  reason?: string | null;
  comment?: string | null;
  created_at: string;
}

export interface Defect {
  id: string;
  organization_id: string;
  project_id: string;
  project_name?: string;
  project_code?: string;
  title: string;
  description: string;
  location: string;
  priority: DefectPriority;
  status: DefectStatus;
  reported_by: string;
  reported_by_name?: string;
  assigned_to?: string | null;
  assigned_to_name?: string | null;
  corrected_by?: string | null;
  corrected_by_name?: string | null;
  verified_by?: string | null;
  verified_by_name?: string | null;
  correction_deadline?: string | null;
  source_inspection_finding_id?: string | null;
  evidence_count?: number;
  comment_count?: number;
  initialEvidence?: DefectEvidence[];
  correctionEvidence?: DefectEvidence[];
  allEvidence?: DefectEvidence[];
  comments?: DefectComment[];
  history?: DefectHistory[];
  allowedActions?: string[];
  created_at: string;
  updated_at: string;
}

export interface InspectionFinding {
  id: string;
  inspection_id: string;
  title: string;
  description: string;
  severity: FindingSeverity;
  linked_defect_id?: string | null;
  converted_to_defect_id?: string | null;
  converted_defect_title?: string | null;
  converted_defect_status?: DefectStatus | null;
  created_by_name?: string;
  created_at: string;
}

export interface Inspection {
  id: string;
  project_id: string;
  project_name?: string;
  project_code?: string;
  title: string;
  description?: string | null;
  location: string;
  inspection_date: string;
  inspector_id: string;
  inspector_name?: string;
  status: InspectionStatus;
  completed_at?: string | null;
  finding_count?: number;
  findings?: InspectionFinding[];
  evidence?: Array<{
    id: string;
    finding_id?: string | null;
    file_url: string;
    file_name: string;
    uploaded_by_name?: string;
    created_at: string;
  }>;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  related_entity_type?: string | null;
  related_entity_id?: string | null;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: Array<{ field?: string; message: string }>;
  timestamp: string;
}
