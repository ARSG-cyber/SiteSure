import { query } from '../../config/database.js';

export const activityService = {
  async log(
    { organizationId, projectId = null, actorId = null, action, entityType, entityId = null, summary, metadata = {} },
    dbClient = null
  ) {
    const exec = dbClient ? (sql, params) => dbClient.query(sql, params) : query;
    await exec(
      `INSERT INTO activity_logs (organization_id, project_id, actor_id, action, entity_type, entity_id, summary, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
      [organizationId, projectId, actorId, action, entityType, entityId, summary, JSON.stringify(metadata)]
    );
  },

  async listForOrganization(organizationId, limit = 20, projectId = null) {
    const params = [organizationId];
    let filterSql = '';
    if (projectId) {
      params.push(projectId);
      filterSql = `AND a.project_id = $${params.length}`;
    }
    params.push(limit);

    const { rows } = await query(
      `SELECT a.id, a.organization_id, a.project_id, a.actor_id, a.action, a.entity_type, a.entity_id,
              a.summary, a.metadata, a.created_at,
              u.full_name AS actor_name, u.avatar_url AS actor_avatar,
              p.name AS project_name, p.code AS project_code
       FROM activity_logs a
       LEFT JOIN users u ON u.id = a.actor_id
       LEFT JOIN projects p ON p.id = a.project_id
       WHERE a.organization_id = $1 ${filterSql}
       ORDER BY a.created_at DESC
       LIMIT $${params.length}`,
      params
    );
    return rows;
  },
};
