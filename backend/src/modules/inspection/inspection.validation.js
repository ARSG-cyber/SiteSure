import { z } from 'zod';
import { FINDING_SEVERITY, INSPECTION_STATUS } from '../../common/enums/index.js';

export const createInspectionSchema = z.object({
  projectId: z.string().uuid('Valid project ID is required'),
  title: z.string().trim().min(2, 'Inspection title is required').max(255),
  description: z.string().trim().max(3000).optional().nullable(),
  location: z.string().trim().min(2, 'Location is required').max(255),
  inspectionDate: z.string().min(1, 'Inspection date is required'),
  inspectorId: z.string().uuid().optional().nullable(),
});

export const updateInspectionSchema = z.object({
  title: z.string().trim().min(2).max(255).optional(),
  description: z.string().trim().max(3000).optional().nullable(),
  location: z.string().trim().min(2).max(255).optional(),
  inspectionDate: z.string().optional(),
  inspectorId: z.string().uuid().optional(),
  status: z.enum(Object.values(INSPECTION_STATUS)).optional(),
});

export const createFindingSchema = z.object({
  title: z.string().trim().min(2, 'Finding title is required').max(255),
  description: z.string().trim().min(3, 'Finding description is required').max(3000),
  severity: z.enum(Object.values(FINDING_SEVERITY)).optional().default('MEDIUM'),
  linkedDefectId: z.string().uuid().optional().nullable(),
});

export const convertFindingSchema = z.object({
  assignedTo: z.string().uuid().optional().nullable(),
  correctionDeadline: z.string().optional().nullable(),
  location: z.string().trim().max(255).optional().nullable(),
});
