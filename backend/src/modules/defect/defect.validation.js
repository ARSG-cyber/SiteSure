import { z } from 'zod';
import { DEFECT_PRIORITY } from '../../common/enums/index.js';

export const createDefectSchema = z.object({
  projectId: z.string().uuid('Valid project ID is required'),
  title: z.string().trim().min(2, 'Defect title is required').max(255),
  description: z.string().trim().min(3, 'Description is required').max(3000),
  location: z.string().trim().min(2, 'Construction location is required').max(255),
  priority: z.enum(Object.values(DEFECT_PRIORITY)).optional().default('MEDIUM'),
  assignedTo: z.string().uuid().optional().nullable(),
  correctionDeadline: z.string().optional().nullable(),
});

export const updateDefectSchema = z.object({
  title: z.string().trim().min(2).max(255).optional(),
  description: z.string().trim().min(3).max(3000).optional(),
  location: z.string().trim().min(2).max(255).optional(),
  priority: z.enum(Object.values(DEFECT_PRIORITY)).optional(),
  correctionDeadline: z.string().optional().nullable(),
});

export const assignDefectSchema = z.object({
  assignedTo: z.string().uuid('Valid assignee user ID is required'),
  correctionDeadline: z.string().optional().nullable(),
  comment: z.string().trim().max(1000).optional().nullable(),
});

export const optionalCommentSchema = z.object({
  comment: z.string().trim().max(1000).optional().nullable(),
});

export const rejectDefectSchema = z.object({
  reason: z.string().trim().min(3, 'Rejection reason is mandatory').max(1000),
  comment: z.string().trim().max(1000).optional().nullable(),
});

export const cancelDefectSchema = z.object({
  reason: z.string().trim().min(3, 'Cancellation reason is mandatory').max(1000),
  comment: z.string().trim().max(1000).optional().nullable(),
});

export const createDefectCommentSchema = z.object({
  commentText: z.string().trim().min(1, 'Comment text cannot be empty').max(2000),
});
