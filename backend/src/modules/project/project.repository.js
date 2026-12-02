import { query } from '../../config/database.js';
import { ROLES } from '../../common/enums/index.js';

export const projectRepository = {
  async listForUser(user, { search = '', status = '', limit = 20, offset = 0 }) {
    const params = [user.organizationId];
    const conditions = ['p.organization_id = $1'];

    if (user.role !== ROLES.COMPANY_ADMIN) {
      params.push(user.id);
      conditions.push(`(
        p.project_manager_id = $${params.length}
        OR EXISTS (
          SELECT 1 FROM project_members pm
          WHERE pm.project_id = p.id AND pm.user_id = $${params.length}
        )
      )`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(p.name ILIKE $${params.length} OR p.code ILIKE $${params.length} OR p.location ILIKE $${params.length} OR p.client_name ILIKE $${params.length})`);
    }

    if (status) {
      params.push(status);
      conditions.push(`p.status = $${params.length}`);
    }

    const whereClause = conditions.join(' AND ');

    const countRes = await query(
      `SELECT COUNT(*)::int AS total FROM projects p WHERE ${whereClause}`,
      params
    );

    const listParams = [...params, limit, offset];
    const { rows } = await query(
      `SELECT p.*,
              pm_user.full_name AS project_manager_name,
              pm_user.avatar_url AS project_manager_avatar,
              COALESCE(t_stats.total_tasks, 0)::int AS total_tasks,
              COALESCE(t_stats.completed_tasks, 0)::int AS completed_tasks,
              CASE
                WHEN COALESCE(t_stats.total_tasks, 0) = 0 THEN 0
                ELSE ROUND((t_stats.completed_tasks::numeric / t_stats.total_tasks::numeric) * 100)::int
              END AS progress_percentage,
              COALESCE(d_stats.open_defects, 0)::int AS open_defects,
              COALESCE(m_stats.member_count, 0)::int AS member_count
       FROM projects p
       LEFT JOIN users pm_user ON pm_user.id = p.project_manager_id
       LEFT JOIN (
         SELECT project_id,
                COUNT(*) AS total_tasks,
                COUNT(*) FILTER (WHERE status = 'COMPLETED') AS completed_tasks
         FROM tasks
         GROUP BY project_id
       ) t_stats ON t_stats.project_id = p.id
       LEFT JOIN (
         SELECT project_id,
                COUNT(*) FILTER (WHERE status NOT IN ('VERIFIED', 'CLOSED', 'CANCELLED')) AS open_defects
         FROM defects
         GROUP BY project_id
       ) d_stats ON d_stats.project_id = p.id
       LEFT JOIN (
         SELECT project_id, COUNT(*) AS member_count
         FROM project_members
         GROUP BY project_id
       ) m_stats ON m_stats.project_id = p.id
       WHERE ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    return {
      items: rows,
      total: countRes.rows[0]?.total || 0,
    };
  },

  async findById(projectId) {
    const { rows } = await query(
      `SELECT p.*,
              pm_user.full_name AS project_manager_name,
              pm_user.email AS project_manager_email,
              pm_user.avatar_url AS project_manager_avatar,
              COALESCE(t_stats.total_tasks, 0)::int AS total_tasks,
              COALESCE(t_stats.completed_tasks, 0)::int AS completed_tasks,
              CASE
                WHEN COALESCE(t_stats.total_tasks, 0) = 0 THEN 0
                ELSE ROUND((t_stats.completed_tasks::numeric / t_stats.total_tasks::numeric) * 100)::int
              END AS progress_percentage,
              COALESCE(d_stats.open_defects, 0)::int AS open_defects
       FROM projects p
       LEFT JOIN users pm_user ON pm_user.id = p.project_manager_id
       LEFT JOIN (
         SELECT project_id,
                COUNT(*) AS total_tasks,
                COUNT(*) FILTER (WHERE status = 'COMPLETED') AS completed_tasks
         FROM tasks
         GROUP BY project_id
       ) t_stats ON t_stats.project_id = p.id
       LEFT JOIN (
         SELECT project_id,
                COUNT(*) FILTER (WHERE status NOT IN ('VERIFIED', 'CLOSED', 'CANCELLED')) AS open_defects
         FROM defects
         GROUP BY project_id
       ) d_stats ON d_stats.project_id = p.id
       WHERE p.id = $1`,
      [projectId]
    );
    return rows[0] || null;
  },

  async create(client, data) {
    const { rows } = await client.query(
      `INSERT INTO projects (
         organization_id, name, code, description, location, client_name,
         start_date, expected_completion_date, status, project_manager_id, created_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        data.organizationId,
        data.name,
        data.code,
        data.description || null,
        data.location || null,
        data.clientName || null,
        data.startDate || null,
        data.expectedCompletionDate || null,
        data.status || 'PLANNING',
        data.projectManagerId || null,
        data.createdBy,
      ]
    );
    return rows[0];
  },

  async update(projectId, data) {
    const { rows } = await query(
      `UPDATE projects
       SET name = COALESCE($2, name),
           code = COALESCE($3, code),
           description = CASE WHEN $4::boolean THEN $5 ELSE description END,
           location = CASE WHEN $6::boolean THEN $7 ELSE location END,
           client_name = CASE WHEN $8::boolean THEN $9 ELSE client_name END,
           start_date = CASE WHEN $10::boolean THEN $11::date ELSE start_date END,
           expected_completion_date = CASE WHEN $12::boolean THEN $13::date ELSE expected_completion_date END,
           status = COALESCE($14, status),
           project_manager_id = CASE WHEN $15::boolean THEN $16::uuid ELSE project_manager_id END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        projectId,
        data.name ?? null,
        data.code ?? null,
        data.description !== undefined,
        data.description ?? null,
        data.location !== undefined,
        data.location ?? null,
        data.clientName !== undefined,
        data.clientName ?? null,
        data.startDate !== undefined,
        data.startDate || null,
        data.expectedCompletionDate !== undefined,
        data.expectedCompletionDate || null,
        data.status ?? null,
        data.projectManagerId !== undefined,
        data.projectManagerId || null,
      ]
    );
    return rows[0] || null;
  },

  async listMembers(projectId, organizationId) {
    const { rows } = await query(
      `SELECT pm.id, pm.project_id, pm.user_id, pm.project_role, pm.assigned_at,
              u.full_name, u.email, u.avatar_url, u.phone,
              om.role AS organization_role,
              (u.is_active AND om.is_active) AS is_active,
              (
                SELECT COUNT(*)::int FROM tasks t
                WHERE t.project_id = pm.project_id AND t.assigned_to = pm.user_id
              ) AS assigned_task_count,
              (
                SELECT COUNT(*)::int FROM tasks t
                WHERE t.project_id = pm.project_id AND t.assigned_to = pm.user_id AND t.status = 'COMPLETED'
              ) AS completed_task_count
       FROM project_members pm
       JOIN users u ON u.id = pm.user_id
       JOIN organization_memberships om ON om.user_id = u.id AND om.organization_id = $2
       WHERE pm.project_id = $1 AND pm.organization_id = $2
       ORDER BY pm.assigned_at ASC`,
      [projectId, organizationId]
    );
    return rows;
  },

  async addMember(client, { organizationId, projectId, userId, projectRole, assignedBy }) {
    const { rows } = await client.query(
      `INSERT INTO project_members (organization_id, project_id, user_id, project_role, assigned_by)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (project_id, user_id)
       DO UPDATE SET project_role = EXCLUDED.project_role, assigned_by = EXCLUDED.assigned_by
       RETURNING *`,
      [organizationId, projectId, userId, projectRole, assignedBy]
    );
    return rows[0];
  },

  async removeMember(projectId, userId, organizationId) {
    const { rowCount } = await query(
      `DELETE FROM project_members
       WHERE project_id = $1 AND user_id = $2 AND organization_id = $3`,
      [projectId, userId, organizationId]
    );
    return rowCount > 0;
  },

  async getOverviewStats(projectId, organizationId) {
    const taskSummaryRes = await query(
      `SELECT
         COUNT(*)::int AS total_tasks,
         COUNT(*) FILTER (WHERE status = 'TODO')::int AS todo_tasks,
         COUNT(*) FILTER (WHERE status = 'IN_PROGRESS')::int AS in_progress_tasks,
         COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS completed_tasks,
         COUNT(*) FILTER (WHERE status = 'BLOCKED')::int AS blocked_tasks,
         COUNT(*) FILTER (WHERE status != 'COMPLETED' AND deadline IS NOT NULL AND deadline < NOW())::int AS overdue_tasks
       FROM tasks
       WHERE project_id = $1 AND organization_id = $2`,
      [projectId, organizationId]
    );

    const defectSummaryRes = await query(
      `SELECT
         COUNT(*)::int AS total_defects,
         COUNT(*) FILTER (WHERE status = 'REPORTED')::int AS reported,
         COUNT(*) FILTER (WHERE status = 'ASSIGNED')::int AS assigned,
         COUNT(*) FILTER (WHERE status = 'IN_PROGRESS')::int AS in_progress,
         COUNT(*) FILTER (WHERE status = 'SUBMITTED_FOR_VERIFICATION')::int AS submitted_for_verification,
         COUNT(*) FILTER (WHERE status = 'VERIFIED')::int AS verified,
         COUNT(*) FILTER (WHERE status = 'CLOSED')::int AS closed,
         COUNT(*) FILTER (WHERE status = 'REJECTED')::int AS rejected,
         COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS cancelled,
         COUNT(*) FILTER (WHERE status NOT IN ('VERIFIED', 'CLOSED', 'CANCELLED'))::int AS open_defects
       FROM defects
       WHERE project_id = $1 AND organization_id = $2`,
      [projectId, organizationId]
    );

    const upcomingDeadlinesRes = await query(
      `SELECT t.id, t.title, t.status, t.priority, t.deadline, u.full_name AS assigned_to_name
       FROM tasks t
       LEFT JOIN users u ON u.id = t.assigned_to
       WHERE t.project_id = $1 AND t.organization_id = $2
         AND t.status != 'COMPLETED' AND t.deadline IS NOT NULL
       ORDER BY t.deadline ASC
       LIMIT 6`,
      [projectId, organizationId]
    );

    const inspectionSummaryRes = await query(
      `SELECT
         COUNT(*)::int AS total_inspections,
         COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS completed_inspections,
         COUNT(*) FILTER (WHERE status IN ('SCHEDULED', 'IN_PROGRESS'))::int AS pending_inspections
       FROM inspections
       WHERE project_id = $1 AND organization_id = $2`,
      [projectId, organizationId]
    );

    return {
      taskSummary: taskSummaryRes.rows[0],
      defectSummary: defectSummaryRes.rows[0],
      inspectionSummary: inspectionSummaryRes.rows[0],
      upcomingDeadlines: upcomingDeadlinesRes.rows,
    };
  },
};
