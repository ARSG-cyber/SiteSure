import { z } from 'zod';
import { ALL_ROLES } from '../../common/enums/index.js';

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  email: z.string().trim().email().optional().nullable(),
  phone: z.string().trim().max(50).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  logoUrl: z.string().trim().max(500).optional().nullable(),
});

export const createMemberSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(150),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(8, 'Temporary password must be at least 8 characters').max(100),
  role: z.enum(ALL_ROLES),
  phone: z.string().trim().max(50).optional().nullable(),
});

export const updateMemberSchema = z.object({
  role: z.enum(ALL_ROLES).optional(),
  isActive: z.boolean().optional(),
  fullName: z.string().trim().min(2).max(150).optional(),
  phone: z.string().trim().max(50).optional().nullable(),
});
