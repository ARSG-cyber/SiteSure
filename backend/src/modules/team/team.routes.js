import { Router } from 'express';
import { query } from '../../config/database.js';
import { ROLES } from '../../common/enums/index.js';
import { authenticate } from '../../common/middleware/authenticate.js';
import { asyncHandler, successResponse } from '../../common/response/apiResponse.js';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = req.user;
    const params = [user.organizationId];
    let projectFilter = '';

    if (user.role !== ROLES.COMPANY_ADMIN) {
      params.push(user.id);
      projectFilter = `AND (
        p.project_manager_id = $2
        OR EXISTS (SELECT 1 FROM project_members pm2 WHERE pm2.project_id = p.id AND pm2.user_id = $2)
      )`;
    }

    const { rows } = await query(
      `SELECT pm.id, pm.project_id, pm.user_id, pm.project_role, pm.assigned_at,
              p.name AS project_name, p.code AS project_code,
              u.full_name, u.email, u.avatar_url, u.phone,
              om.role AS organization_role,
              (u.is_active AND om.is_active) AS is_active,
              (
                SELECT COUNT(*)::int FROM tasks t
                WHERE t.project_id = pm.project_id AND t.assigned_to = pm.user_id
              ) AS assigned_task_count
       FROM project_members pm
       JOIN projects p ON p.id = pm.project_id
       JOIN users u ON u.id = pm.user_id
       JOIN organization_memberships om ON om.user_id = u.id AND om.organization_id = $1
       WHERE pm.organization_id = $1 ${projectFilter}
       ORDER BY p.name ASC, u.full_name ASC`,
      params
    );

    return successResponse(res, 'Project team assignments retrieved', rows);
  })
);

export default router;
