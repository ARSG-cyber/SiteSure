import { query } from '../../config/database.js';
import { ROLES } from '../../common/enums/index.js';

export const taskRepository = {
  async list(user, filters) {
    const params = [user.organizationId];
    const conditions = ['t.organization_id = $1'];

    if ([ROLES.WORKER, ROLES.SUBCONTRACTOR].includes(user.role)) {
      params.push(user.id);
      conditions.push(`t.assigned_to = $${params.length}`);
    } else if (user.role !== ROLES.COMPANY_ADMIN) {
      params.push(user.id);
      conditions.push(`(
        p.project_manager_id = $${params.length}
        OR EXISTS (
          SELECT 1 FROM project_members pm
          WHERE pm.project_id = t.project_id AND pm.user_id = $${params.length}
        )
      )`);
    }

    if (filters.projectId) {
      params.push(filters.projectId);
      conditions.push(`t.project_id = $${params.length}`);
    }
    if (filters.assignedTo) {
      params.push(filters.assignedTo);
      conditions.push(`t.assigned_to = $${params.length}`);
    }
    if (filters.priority) {
      params.push(filters.priority);
      conditions.push(`t.priority = $${params.length}`);
    }
    if (filters.status) {
      params.push(filters.status);
      conditions.push(`t.status = $${params.length}`);
    }
    if (filters.search) {
      params.push(`%${filters.search}%`);
      conditions.push(`(t.title ILIKE $${params.length} OR t.description ILIKE $${params.length} OR p.name ILIKE $${params.length})`);
    }

    if (filters.view === 'my') {
      params.push(user.id);
      conditions.push(`t.assigned_to = $${params.length}`);
    } else if (filters.view === 'pending') {
      conditions.push(`t.status IN ('TODO', 'BLOCKED')`);
    } else if (filters.view === 'in_progress') {
      conditions.push(`t.status = 'IN_PROGRESS'`);
    } else if (filters.view === 'completed') {
      conditions.push(`t.status = 'COMPLETED'`);
    } else if (filters.view === 'overdue') {
      conditions.push(`t.status != 'COMPLETED' AND t.deadline IS NOT NULL AND t.deadline < NOW()`);
    }

    const whereClause = conditions.join(' AND ');

    const countRes = await query(
      `SELECT COUNT(*)::int AS total
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       WHERE ${whereClause}`,
      params
    );

    const listParams = [...params, filters.limit, filters.offset];
    const { rows } = await query(
      `SELECT t.*,
              p.name AS project_name,
              p.code AS project_code,
              assignee.full_name AS assigned_to_name,
              assignee.avatar_url AS assigned_to_avatar,
              creator.full_name AS created_by_name,
              (t.status != 'COMPLETED' AND t.deadline IS NOT NULL AND t.deadline < NOW()) AS is_overdue
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       LEFT JOIN users assignee ON assignee.id = t.assigned_to
       LEFT JOIN users creator ON creator.id = t.created_by
       WHERE ${whereClause}
       ORDER BY
         CASE WHEN t.status = 'COMPLETED' THEN 1 ELSE 0 END ASC,
         t.deadline ASC NULLS LAST,
         t.created_at DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    return {
      items: rows,
      total: countRes.rows[0]?.total || 0,
    };
  },

  async findById(taskId) {
    const { rows } = await query(
      `SELECT t.*,
              p.name AS project_name,
              p.code AS project_code,
              assignee.full_name AS assigned_to_name,
              assignee.email AS assigned_to_email,
              assignee.avatar_url AS assigned_to_avatar,
              creator.full_name AS created_by_name,
              (t.status != 'COMPLETED' AND t.deadline IS NOT NULL AND t.deadline < NOW()) AS is_overdue
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       LEFT JOIN users assignee ON assignee.id = t.assigned_to
       LEFT JOIN users creator ON creator.id = t.created_by
       WHERE t.id = $1`,
      [taskId]
    );
    return rows[0] || null;
  },

  async create(client, data) {
    const completedAt = data.status === 'COMPLETED' ? new Date().toISOString() : null;
    const { rows } = await client.query(
      `INSERT INTO tasks (
         organization_id, project_id, title, description, assigned_to, created_by,
         priority, status, deadline, completed_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        data.organizationId,
        data.projectId,
        data.title,
        data.description || null,
        data.assignedTo || null,
        data.createdBy,
        data.priority || 'MEDIUM',
        data.status || 'TODO',
        data.deadline || null,
        completedAt,
      ]
    );
    return rows[0];
  },

  async recordAssignment(client, { organizationId, taskId, userId, assignedBy }) {
    await client.query(
      `UPDATE task_assignments SET is_current = FALSE WHERE task_id = $1 AND is_current = TRUE`,
      [taskId]
    );
    if (userId) {
      await client.query(
        `INSERT INTO task_assignments (organization_id, task_id, user_id, assigned_by, is_current)
         VALUES ($1, $2, $3, $4, TRUE)`,
        [organizationId, taskId, userId, assignedBy]
      );
    }
  },

  async update(client, taskId, data) {
    const { rows } = await client.query(
      `UPDATE tasks
       SET title = COALESCE($2, title),
           description = CASE WHEN $3::boolean THEN $4 ELSE description END,
           assigned_to = CASE WHEN $5::boolean THEN $6::uuid ELSE assigned_to END,
           priority = COALESCE($7, priority),
           status = COALESCE($8, status),
           deadline = CASE WHEN $9::boolean THEN $10::timestamptz ELSE deadline END,
           completed_at = CASE
             WHEN $8 = 'COMPLETED' THEN COALESCE(completed_at, NOW())
             WHEN $8 IS NOT NULL AND $8 != 'COMPLETED' THEN NULL
             ELSE completed_at
           END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        taskId,
        data.title ?? null,
        data.description !== undefined,
        data.description ?? null,
        data.assignedTo !== undefined,
        data.assignedTo || null,
        data.priority ?? null,
        data.status ?? null,
        data.deadline !== undefined,
        data.deadline || null,
      ]
    );
    return rows[0] || null;
  },

  async delete(taskId, organizationId) {
    const { rowCount } = await query(
      `DELETE FROM tasks WHERE id = $1 AND organization_id = $2`,
      [taskId, organizationId]
    );
    return rowCount > 0;
  },
};
