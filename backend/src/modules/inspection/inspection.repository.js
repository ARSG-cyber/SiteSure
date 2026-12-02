import { query } from '../../config/database.js';
import { ROLES } from '../../common/enums/index.js';

export const inspectionRepository = {
  async list(user, filters) {
    const params = [user.organizationId];
    const conditions = ['i.organization_id = $1'];

    if (user.role !== ROLES.COMPANY_ADMIN) {
      params.push(user.id);
      conditions.push(`(
        i.inspector_id = $${params.length}
        OR p.project_manager_id = $${params.length}
        OR EXISTS (
          SELECT 1 FROM project_members pm
          WHERE pm.project_id = i.project_id AND pm.user_id = $${params.length}
        )
      )`);
    }

    if (filters.projectId) {
      params.push(filters.projectId);
      conditions.push(`i.project_id = $${params.length}`);
    }
    if (filters.status) {
      params.push(filters.status);
      conditions.push(`i.status = $${params.length}`);
    }
    if (filters.search) {
      params.push(`%${filters.search}%`);
      conditions.push(`(i.title ILIKE $${params.length} OR i.location ILIKE $${params.length} OR p.name ILIKE $${params.length})`);
    }

    const whereClause = conditions.join(' AND ');

    const countRes = await query(
      `SELECT COUNT(*)::int AS total
       FROM inspections i
       JOIN projects p ON p.id = i.project_id
       WHERE ${whereClause}`,
      params
    );

    const listParams = [...params, filters.limit, filters.offset];
    const { rows } = await query(
      `SELECT i.*,
              p.name AS project_name,
              p.code AS project_code,
              inspector.full_name AS inspector_name,
              inspector.avatar_url AS inspector_avatar,
              (SELECT COUNT(*)::int FROM inspection_findings f WHERE f.inspection_id = i.id) AS finding_count
       FROM inspections i
       JOIN projects p ON p.id = i.project_id
       LEFT JOIN users inspector ON inspector.id = i.inspector_id
       WHERE ${whereClause}
       ORDER BY i.inspection_date DESC, i.created_at DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    return {
      items: rows,
      total: countRes.rows[0]?.total || 0,
    };
  },

  async findById(inspectionId) {
    const { rows } = await query(
      `SELECT i.*,
              p.name AS project_name,
              p.code AS project_code,
              inspector.full_name AS inspector_name,
              inspector.email AS inspector_email,
              creator.full_name AS created_by_name
       FROM inspections i
       JOIN projects p ON p.id = i.project_id
       LEFT JOIN users inspector ON inspector.id = i.inspector_id
       LEFT JOIN users creator ON creator.id = i.created_by
       WHERE i.id = $1`,
      [inspectionId]
    );
    return rows[0] || null;
  },

  async create(client, data) {
    const { rows } = await client.query(
      `INSERT INTO inspections (
         organization_id, project_id, title, description, location,
         inspection_date, inspector_id, status, created_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'SCHEDULED', $8)
       RETURNING *`,
      [
        data.organizationId,
        data.projectId,
        data.title,
        data.description || null,
        data.location,
        data.inspectionDate,
        data.inspectorId,
        data.createdBy,
      ]
    );
    return rows[0];
  },

  async update(inspectionId, data) {
    const { rows } = await query(
      `UPDATE inspections
       SET title = COALESCE($2, title),
           description = CASE WHEN $3::boolean THEN $4 ELSE description END,
           location = COALESCE($5, location),
           inspection_date = COALESCE($6::timestamptz, inspection_date),
           inspector_id = COALESCE($7::uuid, inspector_id),
           status = COALESCE($8, status),
           completed_at = CASE WHEN $8 = 'COMPLETED' THEN COALESCE(completed_at, NOW()) ELSE completed_at END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        inspectionId,
        data.title ?? null,
        data.description !== undefined,
        data.description ?? null,
        data.location ?? null,
        data.inspectionDate || null,
        data.inspectorId || null,
        data.status ?? null,
      ]
    );
    return rows[0] || null;
  },

  async getFindings(inspectionId) {
    const { rows } = await query(
      `SELECT f.*,
              u.full_name AS created_by_name,
              d_linked.title AS linked_defect_title,
              d_conv.title AS converted_defect_title,
              d_conv.status AS converted_defect_status
       FROM inspection_findings f
       JOIN users u ON u.id = f.created_by
       LEFT JOIN defects d_linked ON d_linked.id = f.linked_defect_id
       LEFT JOIN defects d_conv ON d_conv.id = f.converted_to_defect_id
       WHERE f.inspection_id = $1
       ORDER BY f.created_at ASC`,
      [inspectionId]
    );
    return rows;
  },

  async findFindingById(findingId, clientOrNull = null) {
    const exec = clientOrNull ? (sql, params) => clientOrNull.query(sql, params) : query;
    const { rows } = await exec(
      `SELECT f.*, i.project_id, i.location AS inspection_location, i.title AS inspection_title
       FROM inspection_findings f
       JOIN inspections i ON i.id = f.inspection_id
       WHERE f.id = $1`,
      [findingId]
    );
    return rows[0] || null;
  },

  async createFinding(client, data) {
    const { rows } = await client.query(
      `INSERT INTO inspection_findings (
         organization_id, inspection_id, title, description, severity, linked_defect_id, created_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        data.organizationId,
        data.inspectionId,
        data.title,
        data.description,
        data.severity,
        data.linkedDefectId || null,
        data.createdBy,
      ]
    );
    return rows[0];
  },

  async markFindingConverted(client, findingId, defectId) {
    await client.query(
      `UPDATE inspection_findings
       SET converted_to_defect_id = $2
       WHERE id = $1`,
      [findingId, defectId]
    );
  },

  async addEvidence(client, data) {
    const { rows } = await client.query(
      `INSERT INTO inspection_evidence (
         organization_id, inspection_id, finding_id, uploaded_by, file_url, storage_key,
         file_name, mime_type, file_size_bytes
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        data.organizationId,
        data.inspectionId,
        data.findingId || null,
        data.uploadedBy,
        data.fileUrl,
        data.storageKey,
        data.fileName,
        data.mimeType,
        data.fileSizeBytes,
      ]
    );
    return rows[0];
  },

  async getEvidence(inspectionId) {
    const { rows } = await query(
      `SELECT ie.*, u.full_name AS uploaded_by_name
       FROM inspection_evidence ie
       JOIN users u ON u.id = ie.uploaded_by
       WHERE ie.inspection_id = $1
       ORDER BY ie.created_at ASC`,
      [inspectionId]
    );
    return rows;
  },

  async getFindingEvidence(findingId, clientOrNull = null) {
    const exec = clientOrNull ? (sql, params) => clientOrNull.query(sql, params) : query;
    const { rows } = await exec(
      `SELECT * FROM inspection_evidence WHERE finding_id = $1 ORDER BY created_at ASC`,
      [findingId]
    );
    return rows;
  },
};
