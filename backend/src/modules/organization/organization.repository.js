import { query } from '../../config/database.js';

export const organizationRepository = {
  async findById(organizationId) {
    const { rows } = await query(
      `SELECT id, name, logo_url, email, phone, address, status, created_at, updated_at
       FROM organizations
       WHERE id = $1`,
      [organizationId]
    );
    return rows[0] || null;
  },

  async update(organizationId, { name, email, phone, address, logoUrl }) {
    const { rows } = await query(
      `UPDATE organizations
       SET name = COALESCE($2, name),
           email = CASE WHEN $3::boolean THEN $4 ELSE email END,
           phone = CASE WHEN $5::boolean THEN $6 ELSE phone END,
           address = CASE WHEN $7::boolean THEN $8 ELSE address END,
           logo_url = CASE WHEN $9::boolean THEN $10 ELSE logo_url END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, name, logo_url, email, phone, address, status, created_at, updated_at`,
      [
        organizationId,
        name ?? null,
        email !== undefined,
        email ?? null,
        phone !== undefined,
        phone ?? null,
        address !== undefined,
        address ?? null,
        logoUrl !== undefined,
        logoUrl ?? null,
      ]
    );
    return rows[0] || null;
  },

  async listMembers(organizationId, { search = '', role = '', isActive = '' }) {
    const params = [organizationId];
    const conditions = ['om.organization_id = $1'];

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
    }
    if (role) {
      params.push(role);
      conditions.push(`om.role = $${params.length}`);
    }
    if (isActive === 'true' || isActive === 'false') {
      params.push(isActive === 'true');
      conditions.push(`(u.is_active AND om.is_active) = $${params.length}`);
    }

    const { rows } = await query(
      `SELECT om.id AS membership_id,
              om.organization_id,
              om.role,
              om.is_active AS membership_active,
              om.joined_at,
              u.id AS user_id,
              u.full_name,
              u.email,
              u.phone,
              u.avatar_url,
              u.is_active AS user_active,
              (u.is_active AND om.is_active) AS is_active,
              (
                SELECT COUNT(*)::int FROM tasks t
                WHERE t.organization_id = om.organization_id AND t.assigned_to = u.id AND t.status != 'COMPLETED'
              ) AS open_task_count,
              (
                SELECT COUNT(*)::int FROM project_members pm
                WHERE pm.organization_id = om.organization_id AND pm.user_id = u.id
              ) AS project_count
       FROM organization_memberships om
       JOIN users u ON u.id = om.user_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY om.joined_at ASC`,
      params
    );
    return rows;
  },

  async findMember(organizationId, memberOrUserId) {
    const { rows } = await query(
      `SELECT om.id AS membership_id,
              om.organization_id,
              om.role,
              om.is_active AS membership_active,
              om.joined_at,
              u.id AS user_id,
              u.full_name,
              u.email,
              u.phone,
              u.avatar_url,
              u.is_active AS user_active
       FROM organization_memberships om
       JOIN users u ON u.id = om.user_id
       WHERE om.organization_id = $1 AND (om.id = $2 OR om.user_id = $2)`,
      [organizationId, memberOrUserId]
    );
    return rows[0] || null;
  },

  async findUserByEmail(email) {
    const { rows } = await query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [email]);
    return rows[0] || null;
  },

  async createUserAndMembership(client, { organizationId, fullName, email, passwordHash, role, phone }) {
    const userRes = await client.query(
      `INSERT INTO users (full_name, email, password_hash, phone, is_active)
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id, full_name, email, phone, avatar_url, is_active, created_at`,
      [fullName, email, passwordHash, phone || null]
    );
    const user = userRes.rows[0];

    const memRes = await client.query(
      `INSERT INTO organization_memberships (organization_id, user_id, role, is_active)
       VALUES ($1, $2, $3, TRUE)
       RETURNING id, organization_id, role, is_active, joined_at`,
      [organizationId, user.id, role]
    );
    const membership = memRes.rows[0];

    return {
      membership_id: membership.id,
      organization_id: membership.organization_id,
      role: membership.role,
      is_active: true,
      joined_at: membership.joined_at,
      user_id: user.id,
      full_name: user.full_name,
      email: user.email,
      phone: user.phone,
      avatar_url: user.avatar_url,
    };
  },

  async updateMember(client, { membershipId, userId, role, isActive, fullName, phone }) {
    if (role !== undefined || isActive !== undefined) {
      await client.query(
        `UPDATE organization_memberships
         SET role = COALESCE($2, role),
             is_active = COALESCE($3, is_active),
             updated_at = NOW()
         WHERE id = $1`,
        [membershipId, role ?? null, isActive ?? null]
      );
    }

    if (isActive !== undefined || fullName !== undefined || phone !== undefined) {
      await client.query(
        `UPDATE users
         SET is_active = COALESCE($2, is_active),
             full_name = COALESCE($3, full_name),
             phone = CASE WHEN $4::boolean THEN $5 ELSE phone END,
             updated_at = NOW()
         WHERE id = $1`,
        [userId, isActive ?? null, fullName ?? null, phone !== undefined, phone ?? null]
      );
    }

    if (isActive === false) {
      await client.query(
        `UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`,
        [userId]
      );
    }
  },

  async deactivateOrRemoveMember(client, { membershipId, userId }) {
    await client.query(
      `UPDATE organization_memberships SET is_active = FALSE, updated_at = NOW() WHERE id = $1`,
      [membershipId]
    );
    await client.query(`UPDATE users SET is_active = FALSE, updated_at = NOW() WHERE id = $1`, [userId]);
    await client.query(
      `UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`,
      [userId]
    );
  },
};
