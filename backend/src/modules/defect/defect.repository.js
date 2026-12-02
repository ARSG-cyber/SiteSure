import { query } from '../../config/database.js';
import { ROLES } from '../../common/enums/index.js';

export const defectRepository = {
  async list(user, filters) {
    const params = [user.organizationId];
    const conditions = ['d.organization_id = $1'];

    if (user.role === ROLES.SUBCONTRACTOR) {
      params.push(user.id);
      conditions.push(`d.assigned_to = $${params.length}`);
    } else if (user.role === ROLES.WORKER) {
      params.push(user.id);
      conditions.push(`(d.assigned_to = $${params.length} OR d.reported_by = $${params.length})`);
    } else if (user.role !== ROLES.COMPANY_ADMIN) {
      params.push(user.id);
      conditions.push(`(
        p.project_manager_id = $${params.length}
        OR EXISTS (
          SELECT 1 FROM project_members pm
          WHERE pm.project_id = d.project_id AND pm.user_id = $${params.length}
        )
      )`);
    }

    if (filters.projectId) {
      params.push(filters.projectId);
      conditions.push(`d.project_id = $${params.length}`);
    }
    if (filters.status) {
      params.push(filters.status);
      conditions.push(`d.status = $${params.length}`);
    }
    if (filters.priority) {
      params.push(filters.priority);
      conditions.push(`d.priority = $${params.length}`);
    }
    if (filters.assignedTo) {
      params.push(filters.assignedTo);
      conditions.push(`d.assigned_to = $${params.length}`);
    }
    if (filters.search) {
      params.push(`%${filters.search}%`);
      conditions.push(`(d.title ILIKE $${params.length} OR d.description ILIKE $${params.length} OR d.location ILIKE $${params.length} OR p.name ILIKE $${params.length})`);
    }

    const whereClause = conditions.join(' AND ');

    const countRes = await query(
      `SELECT COUNT(*)::int AS total
       FROM defects d
       JOIN projects p ON p.id = d.project_id
       WHERE ${whereClause}`,
      params
    );

    const listParams = [...params, filters.limit, filters.offset];
    const { rows } = await query(
      `SELECT d.*,
              p.name AS project_name,
              p.code AS project_code,
              reporter.full_name AS reported_by_name,
              assignee.full_name AS assigned_to_name,
              assignee.avatar_url AS assigned_to_avatar,
              corrector.full_name AS corrected_by_name,
              verifier.full_name AS verified_by_name,
              (SELECT COUNT(*)::int FROM defect_evidence de WHERE de.defect_id = d.id) AS evidence_count,
              (SELECT COUNT(*)::int FROM defect_comments dc WHERE dc.defect_id = d.id) AS comment_count
       FROM defects d
       JOIN projects p ON p.id = d.project_id
       LEFT JOIN users reporter ON reporter.id = d.reported_by
       LEFT JOIN users assignee ON assignee.id = d.assigned_to
       LEFT JOIN users corrector ON corrector.id = d.corrected_by
       LEFT JOIN users verifier ON verifier.id = d.verified_by
       WHERE ${whereClause}
       ORDER BY d.created_at DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    return {
      items: rows,
      total: countRes.rows[0]?.total || 0,
    };
  },

  async findById(defectId) {
    const { rows } = await query(
      `SELECT d.*,
              p.name AS project_name,
              p.code AS project_code,
              p.location AS project_location,
              reporter.full_name AS reported_by_name,
              reporter.email AS reported_by_email,
              assignee.full_name AS assigned_to_name,
              assignee.email AS assigned_to_email,
              assignee.avatar_url AS assigned_to_avatar,
              corrector.full_name AS corrected_by_name,
              verifier.full_name AS verified_by_name
       FROM defects d
       JOIN projects p ON p.id = d.project_id
       LEFT JOIN users reporter ON reporter.id = d.reported_by
       LEFT JOIN users assignee ON assignee.id = d.assigned_to
       LEFT JOIN users corrector ON corrector.id = d.corrected_by
       LEFT JOIN users verifier ON verifier.id = d.verified_by
       WHERE d.id = $1`,
      [defectId]
    );
    return rows[0] || null;
  },

  async create(client, data) {
    const { rows } = await client.query(
      `INSERT INTO defects (
         organization_id, project_id, title, description, location, priority,
         status, reported_by, assigned_to, correction_deadline, source_inspection_finding_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        data.organizationId,
        data.projectId,
        data.title,
        data.description,
        data.location,
        data.priority || 'MEDIUM',
        data.status || 'REPORTED',
        data.reportedBy,
        data.assignedTo || null,
        data.correctionDeadline || null,
        data.sourceInspectionFindingId || null,
      ]
    );
    return rows[0];
  },

  async updateDetails(defectId, data) {
    const { rows } = await query(
      `UPDATE defects
       SET title = COALESCE($2, title),
           description = COALESCE($3, description),
           location = COALESCE($4, location),
           priority = COALESCE($5, priority),
           correction_deadline = CASE WHEN $6::boolean THEN $7::timestamptz ELSE correction_deadline END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        defectId,
        data.title ?? null,
        data.description ?? null,
        data.location ?? null,
        data.priority ?? null,
        data.correctionDeadline !== undefined,
        data.correctionDeadline || null,
      ]
    );
    return rows[0] || null;
  },

  async updateStatus(client, defectId, { status, assignedTo, correctedBy, verifiedBy, correctionDeadline }) {
    const { rows } = await client.query(
      `UPDATE defects
       SET status = $2,
           assigned_to = COALESCE($3, assigned_to),
           corrected_by = COALESCE($4, corrected_by),
           verified_by = COALESCE($5, verified_by),
           correction_deadline = COALESCE($6, correction_deadline),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        defectId,
        status,
        assignedTo || null,
        correctedBy || null,
        verifiedBy || null,
        correctionDeadline || null,
      ]
    );
    return rows[0] || null;
  },

  async addStatusHistory(client, { organizationId, defectId, previousStatus, newStatus, actingUserId, reason = null, comment = null }) {
    const { rows } = await client.query(
      `INSERT INTO defect_status_history (
         organization_id, defect_id, previous_status, new_status, acting_user_id, reason, comment
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [organizationId, defectId, previousStatus, newStatus, actingUserId, reason, comment]
    );
    return rows[0];
  },

  async getStatusHistory(defectId) {
    const { rows } = await query(
      `SELECT h.*, u.full_name AS acting_user_name, u.avatar_url AS acting_user_avatar
       FROM defect_status_history h
       JOIN users u ON u.id = h.acting_user_id
       WHERE h.defect_id = $1
       ORDER BY h.created_at ASC`,
      [defectId]
    );
    return rows;
  },

  async addEvidence(clientOrNull, { organizationId, defectId, uploadedBy, evidenceType, fileUrl, storageKey, fileName, mimeType, fileSizeBytes }) {
    const exec = clientOrNull ? (sql, params) => clientOrNull.query(sql, params) : query;
    const { rows } = await exec(
      `INSERT INTO defect_evidence (
         organization_id, defect_id, uploaded_by, evidence_type, file_url, storage_key,
         file_name, mime_type, file_size_bytes
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [organizationId, defectId, uploadedBy, evidenceType, fileUrl, storageKey, fileName, mimeType, fileSizeBytes]
    );
    return rows[0];
  },

  async getEvidence(defectId) {
    const { rows } = await query(
      `SELECT de.*, u.full_name AS uploaded_by_name
       FROM defect_evidence de
       JOIN users u ON u.id = de.uploaded_by
       WHERE de.defect_id = $1
       ORDER BY de.created_at ASC`,
      [defectId]
    );
    return rows;
  },

  async getComments(defectId) {
    const { rows } = await query(
      `SELECT dc.*, u.full_name AS author_name, u.avatar_url AS author_avatar
       FROM defect_comments dc
       JOIN users u ON u.id = dc.author_id
       WHERE dc.defect_id = $1
       ORDER BY dc.created_at ASC`,
      [defectId]
    );
    return rows;
  },

  async addComment(clientOrNull, { organizationId, defectId, authorId, commentText, attachmentUrl = null, attachmentName = null }) {
    const exec = clientOrNull ? (sql, params) => clientOrNull.query(sql, params) : query;
    const { rows } = await exec(
      `INSERT INTO defect_comments (organization_id, defect_id, author_id, comment_text, attachment_url, attachment_name)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [organizationId, defectId, authorId, commentText, attachmentUrl, attachmentName]
    );
    return rows[0];
  },

  async delete(defectId, organizationId) {
    const { rowCount } = await query(
      `DELETE FROM defects WHERE id = $1 AND organization_id = $2`,
      [defectId, organizationId]
    );
    return rowCount > 0;
  },
};
