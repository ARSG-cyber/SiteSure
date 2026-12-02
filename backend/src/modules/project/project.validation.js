import { z } from 'zod';
import { PROJECT_STATUS } from '../../common/enums/index.js';

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name is required').max(200),
  code: z.string().trim().min(2, 'Project code is required').max(50).toUpperCase(),
  description: z.string().trim().max(2000).optional().nullable(),
  location: z.string().trim().max(255).optional().nullable(),
  clientName: z.string().trim().max(200).optional().nullable(),
  startDate: z.string().optional().nullable(),
  expectedCompletionDate: z.string().optional().nullable(),
  status: z.enum(Object.values(PROJECT_STATUS)).optional().default('PLANNING'),
  projectManagerId: z.string().uuid().optional().nullable(),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  code: z.string().trim().min(2).max(50).toUpperCase().optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  location: z.string().trim().max(255).optional().nullable(),
  clientName: z.string().trim().max(200).optional().nullable(),
  startDate: z.string().optional().nullable(),
  expectedCompletionDate: z.string().optional().nullable(),
  status: z.enum(Object.values(PROJECT_STATUS)).optional(),
  projectManagerId: z.string().uuid().optional().nullable(),
});

export const addProjectMemberSchema = z.object({
  userId: z.string().uuid('Valid user ID is required'),
  projectRole: z.string().trim().min(2, 'Project responsibility is required').max(100),
});
