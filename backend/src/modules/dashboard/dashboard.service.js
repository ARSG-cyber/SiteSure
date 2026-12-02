import { query } from '../../config/database.js';
import { ROLES } from '../../common/enums/index.js';
import { activityService } from '../activity/activity.service.js';
import { notificationRepository } from '../notification/notification.repository.js';

export const dashboardService = {
  async getDashboard(user) {
    const orgId = user.organizationId;
    const isAdmin = user.role === ROLES.COMPANY_ADMIN;
    const isFieldWorker = [ROLES.WORKER, ROLES.SUBCONTRACTOR].includes(user.role);

    const projectFilterParams = isAdmin ? [orgId] : [orgId, user.id];
    const projectAccessSql = isAdmin
      ? ''
      : `AND (p.project_manager_id = $2 OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.user_id = $2))`;

    const projectsRes = await query(
      `SELECT p.id, p.name, p.code, p.status, p.location, p.expected_completion_date,
              COUNT(t.id)::int AS total_tasks,
              COUNT(t.id) FILTER (WHERE t.status = 'COMPLETED')::int AS completed_tasks,
              CASE
                WHEN COUNT(t.id) = 0 THEN 0
                ELSE ROUND((COUNT(t.id) FILTER (WHERE t.status = 'COMPLETED')::numeric / COUNT(t.id)::numeric) * 100)::int
              END AS progress_percentage
       FROM projects p
       LEFT JOIN tasks t ON t.project_id = p.id
       WHERE p.organization_id = $1 AND p.status != 'ARCHIVED' ${projectAccessSql}
       GROUP BY p.id
       ORDER BY p.created_at DESC`,
      projectFilterParams
    );

    const taskFilterSql = isFieldWorker
      ? 'AND t.assigned_to = $2'
      : isAdmin
      ? ''
      : `AND (p.project_manager_id = $2 OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = t.project_id AND pm.user_id = $2))`;

    const taskStatsRes = await query(
      `SELECT COUNT(*)::int AS total_tasks,
              COUNT(*) FILTER (WHERE t.status = 'TODO')::int AS todo_tasks,
              COUNT(*) FILTER (WHERE t.status = 'IN_PROGRESS')::int AS in_progress_tasks,
              COUNT(*) FILTER (WHERE t.status = 'COMPLETED')::int AS completed_tasks,
              COUNT(*) FILTER (WHERE t.status = 'BLOCKED')::int AS blocked_tasks,
              COUNT(*) FILTER (WHERE t.status != 'COMPLETED')::int AS pending_tasks,
              COUNT(*) FILTER (WHERE t.status != 'COMPLETED' AND t.deadline IS NOT NULL AND t.deadline < NOW())::int AS overdue_tasks,
              COUNT(*) FILTER (WHERE t.status != 'COMPLETED' AND t.deadline IS NOT NULL AND t.deadline::date = CURRENT_DATE)::int AS due_today_tasks
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       WHERE t.organization_id = $1 ${taskFilterSql}`,
      projectFilterParams
    );

    const defectFilterSql = isFieldWorker
      ? 'AND d.assigned_to = $2'
      : isAdmin
      ? ''
      : `AND (p.project_manager_id = $2 OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = d.project_id AND pm.user_id = $2))`;

    const defectStatsRes = await query(
      `SELECT COUNT(*)::int AS total_defects,
              COUNT(*) FILTER (WHERE d.status = 'REPORTED')::int AS reported,
              COUNT(*) FILTER (WHERE d.status = 'ASSIGNED')::int AS assigned,
              COUNT(*) FILTER (WHERE d.status = 'IN_PROGRESS')::int AS in_progress,
              COUNT(*) FILTER (WHERE d.status = 'SUBMITTED_FOR_VERIFICATION')::int AS submitted_for_verification,
              COUNT(*) FILTER (WHERE d.status = 'VERIFIED')::int AS verified,
              COUNT(*) FILTER (WHERE d.status = 'CLOSED')::int AS closed,
              COUNT(*) FILTER (WHERE d.status = 'REJECTED')::int AS rejected,
              COUNT(*) FILTER (WHERE d.status = 'CANCELLED')::int AS cancelled,
              COUNT(*) FILTER (WHERE d.status NOT IN ('VERIFIED', 'CLOSED', 'CANCELLED'))::int AS open_defects,
              COUNT(*) FILTER (WHERE d.status IN ('ASSIGNED', 'IN_PROGRESS', 'REJECTED'))::int AS requiring_correction
       FROM defects d
       JOIN projects p ON p.id = d.project_id
       WHERE d.organization_id = $1 ${defectFilterSql}`,
      projectFilterParams
    );

    const inspectionStatsRes = await query(
      `SELECT COUNT(*)::int AS total_inspections,
              COUNT(*) FILTER (WHERE i.status IN ('SCHEDULED', 'IN_PROGRESS'))::int AS pending_inspections,
              COUNT(*) FILTER (WHERE i.status = 'COMPLETED')::int AS completed_inspections
       FROM inspections i
       JOIN projects p ON p.id = i.project_id
       WHERE i.organization_id = $1 ${projectAccessSql}`,
      projectFilterParams
    );

    const employeeCountRes = await query(
      `SELECT COUNT(*)::int AS total_employees
       FROM organization_memberships om
       JOIN users u ON u.id = om.user_id
       WHERE om.organization_id = $1 AND om.is_active = TRUE AND u.is_active = TRUE`,
      [orgId]
    );

    const upcomingDeadlinesRes = await query(
      `SELECT t.id, t.title, t.status, t.priority, t.deadline, p.name AS project_name, p.code AS project_code,
              u.full_name AS assigned_to_name,
              (t.deadline < NOW()) AS is_overdue
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       LEFT JOIN users u ON u.id = t.assigned_to
       WHERE t.organization_id = $1 AND t.status != 'COMPLETED' AND t.deadline IS NOT NULL ${taskFilterSql}
       ORDER BY t.deadline ASC
       LIMIT 6`,
      projectFilterParams
    );

    const recentTasksRes = await query(
      `SELECT t.id, t.title, t.status, t.priority, t.updated_at, p.name AS project_name
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       WHERE t.organization_id = $1 ${taskFilterSql}
       ORDER BY t.updated_at DESC
       LIMIT 5`,
      projectFilterParams
    );

    const [recentActivity, notifData] = await Promise.all([
      activityService.listForOrganization(orgId, 10),
      notificationRepository.listByRecipient(orgId, user.id, { limit: 6, offset: 0 }),
    ]);

    const projects = projectsRes.rows;
    const taskStats = taskStatsRes.rows[0];
    const defectStats = defectStatsRes.rows[0];
    const inspectionStats = inspectionStatsRes.rows[0];
    const totalEmployees = employeeCountRes.rows[0]?.total_employees || 0;

    const avgCompletion =
      projects.length === 0
        ? 0
        : Math.round(projects.reduce((acc, p) => acc + p.progress_percentage, 0) / projects.length);

    let roleMetrics = [];
    if (user.role === ROLES.COMPANY_ADMIN) {
      roleMetrics = [
        { key: 'totalProjects', label: 'Total Projects', value: projects.length },
        {
          key: 'activeProjects',
          label: 'Active Projects',
          value: projects.filter((p) => p.status === 'ACTIVE').length,
        },
        { key: 'totalEmployees', label: 'Team Members', value: totalEmployees },
        { key: 'totalTasks', label: 'Total Tasks', value: taskStats.total_tasks },
        { key: 'openDefects', label: 'Open Defects', value: defectStats.open_defects },
        { key: 'verifiedDefects', label: 'Verified Defects', value: defectStats.verified },
      ];
    } else if (user.role === ROLES.PROJECT_MANAGER) {
      roleMetrics = [
        { key: 'assignedProjects', label: 'Assigned Projects', value: projects.length },
        { key: 'projectCompletion', label: 'Avg Completion', value: `${avgCompletion}%` },
        { key: 'pendingTasks', label: 'Pending Tasks', value: taskStats.pending_tasks },
        { key: 'overdueTasks', label: 'Overdue Tasks', value: taskStats.overdue_tasks },
        { key: 'openDefects', label: 'Open Defects', value: defectStats.open_defects },
        {
          key: 'awaitingVerification',
          label: 'Awaiting Verification',
          value: defectStats.submitted_for_verification,
        },
      ];
    } else if (user.role === ROLES.ENGINEER) {
      roleMetrics = [
        { key: 'assignedProjects', label: 'Assigned Projects', value: projects.length },
        {
          key: 'pendingInspections',
          label: 'Pending Inspections',
          value: inspectionStats.pending_inspections,
        },
        { key: 'reportedDefects', label: 'Open Defects', value: defectStats.open_defects },
        {
          key: 'submittedCorrections',
          label: 'Submitted Corrections',
          value: defectStats.submitted_for_verification,
        },
        {
          key: 'awaitingVerification',
          label: 'Awaiting Verification',
          value: defectStats.submitted_for_verification,
        },
      ];
    } else if (user.role === ROLES.SUPERVISOR) {
      roleMetrics = [
        { key: 'todaysWork', label: "Today's Due Tasks", value: taskStats.due_today_tasks },
        {
          key: 'teamProgress',
          label: 'Tasks Completed',
          value: `${taskStats.completed_tasks}/${taskStats.total_tasks}`,
        },
        { key: 'openDefects', label: 'Open Defects', value: defectStats.open_defects },
        { key: 'overdueTasks', label: 'Overdue Tasks', value: taskStats.overdue_tasks },
      ];
    } else if (user.role === ROLES.WORKER) {
      roleMetrics = [
        { key: 'myAssignedTasks', label: 'My Assigned Tasks', value: taskStats.total_tasks },
        { key: 'todaysDeadlines', label: "Today's Deadlines", value: taskStats.due_today_tasks },
        { key: 'assignedDefects', label: 'Assigned Defects', value: defectStats.total_defects },
        {
          key: 'requiringCorrection',
          label: 'Requiring Correction',
          value: defectStats.requiring_correction,
        },
      ];
    } else {
      // SUBCONTRACTOR
      roleMetrics = [
        { key: 'assignedProjects', label: 'Assigned Projects', value: projects.length },
        { key: 'assignedTasks', label: 'Assigned Tasks', value: taskStats.total_tasks },
        { key: 'assignedDefects', label: 'Assigned Defects', value: defectStats.total_defects },
        {
          key: 'pendingSubmissions',
          label: 'Pending Submissions',
          value: defectStats.requiring_correction,
        },
      ];
    }

    return {
      role: user.role,
      metrics: roleMetrics,
      projectProgress: projects.slice(0, 6),
      taskSummary: taskStats,
      defectSummary: defectStats,
      inspectionSummary: inspectionStats,
      upcomingDeadlines: upcomingDeadlinesRes.rows,
      recentlyUpdatedTasks: recentTasksRes.rows,
      recentActivity,
      recentNotifications: notifData.items,
      unreadNotificationCount: notifData.unreadCount,
    };
  },
};
