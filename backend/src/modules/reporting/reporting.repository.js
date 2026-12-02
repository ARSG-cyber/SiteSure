import { query } from '../../config/database.js';
import { ROLES } from '../../common/enums/index.js';

function projectScopeClause(user, alias, params) {
  if (user.role === ROLES.COMPANY_ADMIN) {
    return '';
  }
  params.push(user.id);
  return `AND (
    ${alias}.project_manager_id = $${params.length}
    OR EXISTS (
      SELECT 1 FROM project_members pm
      WHERE pm.project_id = ${alias}.id AND pm.user_id = $${params.length}
    )
  )`;
}

export const reportingRepository = {
  async getProjectReport(user, { projectId, startDate, endDate }) {
    const params = [user.organizationId];
    const projectConds = ['p.organization_id = $1'];
    const scope = projectScopeClause(user, 'p', params);
    if (scope) projectConds.push(scope.replace(/^AND\s+/, ''));
    if (projectId) {
      params.push(projectId);
      projectConds.push(`p.id = $${params.length}`);
    }

    const taskDateConds = [];
    if (startDate) {
      params.push(startDate);
      taskDateConds.push(`t.created_at >= $${params.length}::date`);
    }
    if (endDate) {
      params.push(endDate);
      taskDateConds.push(`t.created_at <= ($${params.length}::date + INTERVAL '1 day')`);
    }
    const taskFilter = taskDateConds.length ? `AND ${taskDateConds.join(' AND ')}` : '';

    const { rows } = await query(
      `SELECT p.id, p.name, p.code, p.status,
              COUNT(t.id)::int AS total_tasks,
              COUNT(t.id) FILTER (WHERE t.status = 'COMPLETED')::int AS completed_tasks,
              COUNT(t.id) FILTER (WHERE t.status != 'COMPLETED')::int AS pending_tasks,
              COUNT(t.id) FILTER (WHERE t.status != 'COMPLETED' AND t.deadline IS NOT NULL AND t.deadline < NOW())::int AS overdue_tasks,
              CASE
                WHEN COUNT(t.id) = 0 THEN 0
                ELSE ROUND((COUNT(t.id) FILTER (WHERE t.status = 'COMPLETED')::numeric / COUNT(t.id)::numeric) * 100)::int
              END AS progress_percentage
       FROM projects p
       LEFT JOIN tasks t ON t.project_id = p.id ${taskFilter}
       WHERE ${projectConds.join(' AND ')}
       GROUP BY p.id
       ORDER BY p.created_at DESC`,
      params
    );
    return rows;
  },

  async getTaskReport(user, { projectId, startDate, endDate }) {
    const params = [user.organizationId];
    const conds = ['t.organization_id = $1'];
    const scope = projectScopeClause(user, 'p', params);
    if (scope) conds.push(scope.replace(/^AND\s+/, ''));
    if (projectId) {
      params.push(projectId);
      conds.push(`t.project_id = $${params.length}`);
    }
    if (startDate) {
      params.push(startDate);
      conds.push(`t.created_at >= $${params.length}::date`);
    }
    if (endDate) {
      params.push(endDate);
      conds.push(`t.created_at <= ($${params.length}::date + INTERVAL '1 day')`);
    }

    const whereClause = conds.join(' AND ');

    const summaryRes = await query(
      `SELECT COUNT(*)::int AS total_tasks,
              COUNT(*) FILTER (WHERE t.status = 'TODO')::int AS todo_tasks,
              COUNT(*) FILTER (WHERE t.status = 'IN_PROGRESS')::int AS in_progress_tasks,
              COUNT(*) FILTER (WHERE t.status = 'COMPLETED')::int AS completed_tasks,
              COUNT(*) FILTER (WHERE t.status = 'BLOCKED')::int AS blocked_tasks,
              COUNT(*) FILTER (WHERE t.status != 'COMPLETED' AND t.deadline IS NOT NULL AND t.deadline < NOW())::int AS overdue_tasks
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       WHERE ${whereClause}`,
      params
    );

    const byPriorityRes = await query(
      `SELECT t.priority, COUNT(*)::int AS count
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       WHERE ${whereClause}
       GROUP BY t.priority`,
      params
    );

    const byStatusRes = await query(
      `SELECT t.status, COUNT(*)::int AS count
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       WHERE ${whereClause}
       GROUP BY t.status`,
      params
    );

    return {
      summary: summaryRes.rows[0],
      byPriority: byPriorityRes.rows,
      byStatus: byStatusRes.rows,
    };
  },

  async getDefectReport(user, { projectId, startDate, endDate }) {
    const params = [user.organizationId];
    const conds = ['d.organization_id = $1'];
    const scope = projectScopeClause(user, 'p', params);
    if (scope) conds.push(scope.replace(/^AND\s+/, ''));
    if (projectId) {
      params.push(projectId);
      conds.push(`d.project_id = $${params.length}`);
    }
    if (startDate) {
      params.push(startDate);
      conds.push(`d.created_at >= $${params.length}::date`);
    }
    if (endDate) {
      params.push(endDate);
      conds.push(`d.created_at <= ($${params.length}::date + INTERVAL '1 day')`);
    }

    const whereClause = conds.join(' AND ');

    const rejectedParams = [user.organizationId];
    let rejectedProjFilter = '';
    if (projectId) {
      rejectedParams.push(projectId);
      rejectedProjFilter = `AND hd.project_id = $${rejectedParams.length}`;
    }
    const rejectedRes = await query(
      `SELECT COUNT(*)::int AS rejected_corrections
       FROM defect_status_history h
       JOIN defects hd ON hd.id = h.defect_id
       WHERE h.organization_id = $1 AND h.new_status = 'REJECTED' ${rejectedProjFilter}`,
      rejectedParams
    );

    const summaryRes = await query(
      `SELECT COUNT(*)::int AS total_defects,
              COUNT(*) FILTER (WHERE d.status NOT IN ('VERIFIED', 'CLOSED', 'CANCELLED'))::int AS open_defects,
              COUNT(*) FILTER (WHERE d.status = 'VERIFIED')::int AS verified_defects,
              COUNT(*) FILTER (WHERE d.status = 'CLOSED')::int AS closed_defects,
              COUNT(*) FILTER (WHERE d.status = 'REJECTED')::int AS currently_rejected
       FROM defects d
       JOIN projects p ON p.id = d.project_id
       WHERE ${whereClause}`,
      params
    );

    summaryRes.rows[0].rejected_corrections = rejectedRes.rows[0]?.rejected_corrections || 0;

    const byPriorityRes = await query(
      `SELECT d.priority, COUNT(*)::int AS count
       FROM defects d
       JOIN projects p ON p.id = d.project_id
       WHERE ${whereClause}
       GROUP BY d.priority`,
      params
    );

    const byStatusRes = await query(
      `SELECT d.status, COUNT(*)::int AS count
       FROM defects d
       JOIN projects p ON p.id = d.project_id
       WHERE ${whereClause}
       GROUP BY d.status`,
      params
    );

    return {
      summary: summaryRes.rows[0],
      byPriority: byPriorityRes.rows,
      byStatus: byStatusRes.rows,
    };
  },

  async getInspectionReport(user, { projectId, startDate, endDate }) {
    const params = [user.organizationId];
    const conds = ['i.organization_id = $1'];
    const scope = projectScopeClause(user, 'p', params);
    if (scope) conds.push(scope.replace(/^AND\s+/, ''));
    if (projectId) {
      params.push(projectId);
      conds.push(`i.project_id = $${params.length}`);
    }
    if (startDate) {
      params.push(startDate);
      conds.push(`i.inspection_date >= $${params.length}::date`);
    }
    if (endDate) {
      params.push(endDate);
      conds.push(`i.inspection_date <= ($${params.length}::date + INTERVAL '1 day')`);
    }

    const whereClause = conds.join(' AND ');

    const summaryRes = await query(
      `SELECT COUNT(DISTINCT i.id)::int AS total_inspections,
              COUNT(DISTINCT i.id) FILTER (WHERE i.status = 'COMPLETED')::int AS completed_inspections,
              COUNT(DISTINCT i.id) FILTER (WHERE i.status IN ('SCHEDULED', 'IN_PROGRESS'))::int AS pending_inspections,
              COUNT(f.id)::int AS total_findings,
              COUNT(f.id) FILTER (WHERE f.converted_to_defect_id IS NOT NULL)::int AS converted_findings
       FROM inspections i
       JOIN projects p ON p.id = i.project_id
       LEFT JOIN inspection_findings f ON f.inspection_id = i.id
       WHERE ${whereClause}`,
      params
    );

    const bySeverityRes = await query(
      `SELECT f.severity, COUNT(*)::int AS count
       FROM inspection_findings f
       JOIN inspections i ON i.id = f.inspection_id
       JOIN projects p ON p.id = i.project_id
       WHERE ${whereClause}
       GROUP BY f.severity`,
      params
    );

    return {
      summary: summaryRes.rows[0],
      findingsBySeverity: bySeverityRes.rows,
    };
  },

  async getTeamReport(user, { projectId, startDate, endDate }) {
    const params = [user.organizationId];
    const taskConds = [];
    if (projectId) {
      params.push(projectId);
      taskConds.push(`t.project_id = $${params.length}`);
    }
    if (startDate) {
      params.push(startDate);
      taskConds.push(`t.created_at >= $${params.length}::date`);
    }
    if (endDate) {
      params.push(endDate);
      taskConds.push(`t.created_at <= ($${params.length}::date + INTERVAL '1 day')`);
    }
    const taskFilter = taskConds.length ? `AND ${taskConds.join(' AND ')}` : '';

    const { rows } = await query(
      `SELECT u.id AS user_id,
              u.full_name,
              u.email,
              om.role,
              COUNT(t.id)::int AS assigned_tasks,
              COUNT(t.id) FILTER (WHERE t.status = 'COMPLETED')::int AS completed_tasks,
              COUNT(t.id) FILTER (WHERE t.status != 'COMPLETED')::int AS outstanding_tasks,
              COUNT(t.id) FILTER (WHERE t.status != 'COMPLETED' AND t.deadline IS NOT NULL AND t.deadline < NOW())::int AS overdue_tasks
       FROM organization_memberships om
       JOIN users u ON u.id = om.user_id
       LEFT JOIN tasks t ON t.assigned_to = u.id AND t.organization_id = om.organization_id ${taskFilter}
       WHERE om.organization_id = $1 AND om.is_active = TRUE AND u.is_active = TRUE
       GROUP BY u.id, u.full_name, u.email, om.role
       ORDER BY assigned_tasks DESC, u.full_name ASC`,
      params
    );
    return rows;
  },
};
