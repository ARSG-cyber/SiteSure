import { query } from '../../config/database.js';

export const authRepository = {
  async findUserWithMembershipByEmail(email) {
    const { rows } = await query(
      `SELECT u.*,
              om.id AS membership_id,
              om.organization_id,
              om.role,
              om.is_active AS membership_active,
              o.name AS organization_name,
              o.logo_url AS organization_logo_url,
              o.email AS organization_email,
              o.phone AS organization_phone,
              o.address AS organization_address,
              o.status AS organization_status,
              o.created_at AS organization_created_at
       FROM users u
       JOIN organization_memberships om ON om.user_id = u.id
       JOIN organizations o ON o.id = om.organization_id
       WHERE LOWER(u.email) = LOWER($1)`,
      [email]
    );
    return rows[0] || null;
  },

  async findUserWithMembershipById(userId) {
    const { rows } = await query(
      `SELECT u.id, u.full_name, u.email, u.avatar_url, u.phone, u.is_active, u.created_at, u.updated_at,
              om.id AS membership_id,
              om.organization_id,
              om.role,
              om.is_active AS membership_active,
              o.name AS organization_name,
              o.logo_url AS organization_logo_url,
              o.email AS organization_email,
              o.phone AS organization_phone,
              o.address AS organization_address,
              o.status AS organization_status,
              o.created_at AS organization_created_at
       FROM users u
       JOIN organization_memberships om ON om.user_id = u.id
       JOIN organizations o ON o.id = om.organization_id
       WHERE u.id = $1`,
      [userId]
    );
    return rows[0] || null;
  },

  async findUserByEmail(email) {
    const { rows } = await query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [email]);
    return rows[0] || null;
  },

  async createOrganization(client, { name, email }) {
    const { rows } = await client.query(
      `INSERT INTO organizations (name, email, status)
       VALUES ($1, $2, 'ACTIVE')
       RETURNING *`,
      [name, email]
    );
    return rows[0];
  },

  async createUser(client, { fullName, email, passwordHash }) {
    const { rows } = await client.query(
      `INSERT INTO users (full_name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, full_name, email, avatar_url, phone, is_active, created_at`,
      [fullName, email, passwordHash]
    );
    return rows[0];
  },

  async createMembership(client, { organizationId, userId, role }) {
    const { rows } = await client.query(
      `INSERT INTO organization_memberships (organization_id, user_id, role, is_active)
       VALUES ($1, $2, $3, TRUE)
       RETURNING *`,
      [organizationId, userId, role]
    );
    return rows[0];
  },

  async saveRefreshToken(clientOrNull, { userId, tokenHash, expiresAt }) {
    const exec = clientOrNull ? (sql, params) => clientOrNull.query(sql, params) : query;
    const { rows } = await exec(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [userId, tokenHash, expiresAt]
    );
    return rows[0];
  },

  async findRefreshToken(tokenHash) {
    const { rows } = await query(
      `SELECT * FROM refresh_tokens WHERE token_hash = $1`,
      [tokenHash]
    );
    return rows[0] || null;
  },

  async revokeRefreshToken(tokenHash, replacedByTokenHash = null) {
    await query(
      `UPDATE refresh_tokens
       SET revoked_at = NOW(), replaced_by_token_hash = COALESCE($2, replaced_by_token_hash)
       WHERE token_hash = $1 AND revoked_at IS NULL`,
      [tokenHash, replacedByTokenHash]
    );
  },

  async revokeAllUserRefreshTokens(userId) {
    await query(
      `UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`,
      [userId]
    );
  },

  async savePasswordResetToken({ userId, tokenHash, expiresAt }) {
    await query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [userId, tokenHash, expiresAt]
    );
  },

  async findPasswordResetToken(tokenHash) {
    const { rows } = await query(
      `SELECT * FROM password_reset_tokens WHERE token_hash = $1`,
      [tokenHash]
    );
    return rows[0] || null;
  },

  async markResetTokenUsedAndUpdatePassword(client, { tokenId, userId, passwordHash }) {
    await client.query(`UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1`, [tokenId]);
    await client.query(`UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1`, [
      userId,
      passwordHash,
    ]);
    await client.query(
      `UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`,
      [userId]
    );
  },

  async updateProfile(userId, { fullName, phone, avatarUrl }) {
    const { rows } = await query(
      `UPDATE users
       SET full_name = COALESCE($2, full_name),
           phone = CASE WHEN $3::boolean THEN $4 ELSE phone END,
           avatar_url = CASE WHEN $5::boolean THEN $6 ELSE avatar_url END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, full_name, email, avatar_url, phone, is_active, created_at, updated_at`,
      [
        userId,
        fullName ?? null,
        phone !== undefined,
        phone ?? null,
        avatarUrl !== undefined,
        avatarUrl ?? null,
      ]
    );
    return rows[0];
  },
};
