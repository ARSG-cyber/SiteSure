import { z } from 'zod';
import { TASK_PRIORITY, TASK_STATUS } from '../../common/enums/index.js';

export const createTaskSchema = z.object({
  projectId: z.string().uuid('Valid project ID is required'),
  title: z.string().trim().min(2, 'Task title is required').max(255),
  description: z.string().trim().max(3000).optional().nullable(),
  assignedTo: z.string().uuid().optional().nullable(),
  priority: z.enum(Object.values(TASK_PRIORITY)).optional().default('MEDIUM'),
  status: z.enum(Object.values(TASK_STATUS)).optional().default('TODO'),
  deadline: z.string().optional().nullable(),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(255).optional(),
  description: z.string().trim().max(3000).optional().nullable(),
  assignedTo: z.string().uuid().optional().nullable(),
  priority: z.enum(Object.values(TASK_PRIORITY)).optional(),
  status: z.enum(Object.values(TASK_STATUS)).optional(),
  deadline: z.string().optional().nullable(),
});

export const updateTaskStatusSchema = z.object({
  status: z.enum(Object.values(TASK_STATUS)),
});
