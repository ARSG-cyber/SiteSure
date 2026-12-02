import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { query } from '../../config/database.js';
import { AppError } from '../errors/AppError.js';

export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw AppError.unauthorized('Missing or invalid authorization token');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw AppError.unauthorized('Missing authorization token');
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwt.accessSecret);
    } catch {
      throw AppError.unauthorized('Invalid or expired access token');
    }

    const { rows } = await query(
      `SELECT
         u.id,
         u.full_name,
         u.email,
         u.avatar_url,
         u.phone,
         u.is_active AS user_active,
         om.id AS membership_id,
         om.organization_id,
         om.role,
         om.is_active AS membership_active,
         o.name AS organization_name,
         o.status AS organization_status
       FROM users u
       JOIN organization_memberships om ON om.user_id = u.id
       JOIN organizations o ON o.id = om.organization_id
       WHERE u.id = $1 AND om.organization_id = $2`,
      [payload.sub, payload.orgId]
    );

    if (rows.length === 0) {
      throw AppError.unauthorized('User account or organization membership not found');
    }

    const row = rows[0];
    if (!row.user_active || !row.membership_active) {
      throw AppError.forbidden('Your user account has been deactivated');
    }

    if (row.organization_status !== 'ACTIVE') {
      throw AppError.forbidden('Your organization account is not active');
    }

    req.user = {
      id: row.id,
      fullName: row.full_name,
      email: row.email,
      avatarUrl: row.avatar_url,
      phone: row.phone,
      membershipId: row.membership_id,
      organizationId: row.organization_id,
      organizationName: row.organization_name,
      role: row.role,
    };

    next();
  } catch (err) {
    next(err);
  }
}
