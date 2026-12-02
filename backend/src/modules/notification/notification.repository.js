import { query } from '../../config/database.js';

export const notificationRepository = {
  async create({ organizationId, recipientId, title, message, type, relatedEntityType = null, relatedEntityId = null }, dbClient = null) {
    const exec = dbClient ? (sql, params) => dbClient.query(sql, params) : query;
    const { rows } = await exec(
      `INSERT INTO notifications (organization_id, recipient_id, title, message, type, related_entity_type, related_entity_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [organizationId, recipientId, title, message, type, relatedEntityType, relatedEntityId]
    );
    return rows[0];
  },

  async listByRecipient(organizationId, recipientId, { unreadOnly = false, limit = 30, offset = 0 }) {
    const params = [organizationId, recipientId];
    let unreadClause = '';
    if (unreadOnly) {
      unreadClause = 'AND is_read = FALSE';
    }

    const countRes = await query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE is_read = FALSE)::int AS unread_count
       FROM notifications
       WHERE organization_id = $1 AND recipient_id = $2`,
      [organizationId, recipientId]
    );

    params.push(limit, offset);
    const { rows } = await query(
      `SELECT *
       FROM notifications
       WHERE organization_id = $1 AND recipient_id = $2 ${unreadClause}
       ORDER BY created_at DESC
       LIMIT $3 OFFSET $4`,
      params
    );

    return {
      items: rows,
      total: countRes.rows[0]?.total || 0,
      unreadCount: countRes.rows[0]?.unread_count || 0,
    };
  },

  async markAsRead(id, organizationId, recipientId) {
    const { rows } = await query(
      `UPDATE notifications
       SET is_read = TRUE, read_at = NOW()
       WHERE id = $1 AND organization_id = $2 AND recipient_id = $3
       RETURNING *`,
      [id, organizationId, recipientId]
    );
    return rows[0] || null;
  },

  async markAllAsRead(organizationId, recipientId) {
    const { rowCount } = await query(
      `UPDATE notifications
       SET is_read = TRUE, read_at = NOW()
       WHERE organization_id = $1 AND recipient_id = $2 AND is_read = FALSE`,
      [organizationId, recipientId]
    );
    return rowCount;
  },
};
