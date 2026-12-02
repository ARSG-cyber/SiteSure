import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { pool, withTransaction } from '../config/database.js';
import { runMigrations } from './migrate.js';
import {
  DEFECT_PRIORITY,
  DEFECT_STATUS,
  FINDING_SEVERITY,
  INSPECTION_STATUS,
  NOTIFICATION_TYPE,
  PROJECT_STATUS,
  ROLES,
  TASK_PRIORITY,
  TASK_STATUS,
} from '../common/enums/index.js';

// Minimal valid 1x1 PNG buffer for realistic seeded image evidence
const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFElEQVR42mP8z8BQz0AEYBxVSF+FAP5FD/9vJ2nOAAAAAElFTkSuQmCC';

function ensureSeedImage(fileName) {
  const seedDir = path.join(env.storage.localUploadDir, 'seed');
  fs.mkdirSync(seedDir, { recursive: true });
  const filePath = path.join(seedDir, fileName);
  const buffer = Buffer.from(SAMPLE_PNG_BASE64, 'base64');
  fs.writeFileSync(filePath, buffer);
  return {
    storageKey: `seed/${fileName}`,
    fileUrl: `/uploads/seed/${fileName}`,
    fileName,
    mimeType: 'image/png',
    fileSizeBytes: buffer.length,
  };
}

export async function seedDevelopmentData() {
  if (env.nodeEnv === 'production') {
    throw new Error('Development seed cannot run in production mode');
  }

  await runMigrations();

  const existing = await pool.query(
    `SELECT id FROM organizations WHERE name = 'SiteSure Construction Group' LIMIT 1`
  );
  if (existing.rowCount > 0) {
    console.log('Seed data for SiteSure Construction Group already exists. Skipping.');
    return;
  }

  const passwordHash = await bcrypt.hash('Password123!', 10);
  const initialImg1 = ensureSeedImage('crack-column-b2.png');
  const initialImg2 = ensureSeedImage('rebar-spacing-slab.png');
  const correctionImg = ensureSeedImage('repaired-column-b2.png');

  await withTransaction(async (client) => {
    const orgRes = await client.query(
      `INSERT INTO organizations (name, email, phone, address, status)
       VALUES ($1, $2, $3, $4, 'ACTIVE')
       RETURNING id`,
      [
        'SiteSure Construction Group',
        'operations@sitesuregroup.com',
        '+92-41-8542100',
        'Plot 14-B, Canal Expressway Commercial Zone, Faisalabad',
      ]
    );
    const orgId = orgRes.rows[0].id;

    const usersSpec = [
      { key: 'admin', fullName: 'Tariq Mahmood', email: 'admin@sitesure.dev', role: ROLES.COMPANY_ADMIN, phone: '+92-300-8661001' },
      { key: 'pm', fullName: 'Ayesha Siddiqui', email: 'pm@sitesure.dev', role: ROLES.PROJECT_MANAGER, phone: '+92-300-8661002' },
      { key: 'engineer', fullName: 'Bilal Ahmed', email: 'engineer@sitesure.dev', role: ROLES.ENGINEER, phone: '+92-300-8661003' },
      { key: 'supervisor', fullName: 'Kamran Raza', email: 'supervisor@sitesure.dev', role: ROLES.SUPERVISOR, phone: '+92-300-8661004' },
      { key: 'worker', fullName: 'Usman Ali', email: 'worker@sitesure.dev', role: ROLES.WORKER, phone: '+92-300-8661005' },
      { key: 'subcontractor', fullName: 'Apex MEP Contractors', email: 'subcontractor@sitesure.dev', role: ROLES.SUBCONTRACTOR, phone: '+92-300-8661006' },
    ];

    const u = {};
    for (const spec of usersSpec) {
      const userRes = await client.query(
        `INSERT INTO users (full_name, email, password_hash, phone, is_active)
         VALUES ($1, $2, $3, $4, TRUE)
         RETURNING id`,
        [spec.fullName, spec.email, passwordHash, spec.phone]
      );
      u[spec.key] = userRes.rows[0].id;

      await client.query(
        `INSERT INTO organization_memberships (organization_id, user_id, role, is_active)
         VALUES ($1, $2, $3, TRUE)`,
        [orgId, u[spec.key], spec.role]
      );
    }

    const proj1Res = await client.query(
      `INSERT INTO projects (organization_id, name, code, description, location, client_name, start_date, expected_completion_date, status, project_manager_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id`,
      [
        orgId,
        'Residential Tower Construction',
        'RTC-2026',
        '14-story reinforced concrete residential tower with basement parking and MEP core.',
        'Sector F, Kohinoor Enclave, Faisalabad',
        'Chenab Urban Developers',
        '2026-03-01',
        '2027-06-30',
        PROJECT_STATUS.ACTIVE,
        u.pm,
        u.admin,
      ]
    );
    const p1 = proj1Res.rows[0].id;

    const proj2Res = await client.query(
      `INSERT INTO projects (organization_id, name, code, description, location, client_name, start_date, expected_completion_date, status, project_manager_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id`,
      [
        orgId,
        'Commercial Office Development',
        'COD-2026',
        '6-story Grade-A corporate plaza with curtain wall facade and HVAC plant.',
        'D-Ground Boulevard, Faisalabad',
        'Lyallpur Business Holdings',
        '2026-05-15',
        '2027-03-15',
        PROJECT_STATUS.ACTIVE,
        u.pm,
        u.admin,
      ]
    );
    const p2 = proj2Res.rows[0].id;

    const proj3Res = await client.query(
      `INSERT INTO projects (organization_id, name, code, description, location, client_name, start_date, expected_completion_date, status, project_manager_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING id`,
      [
        orgId,
        'Road Infrastructure Project',
        'RIP-2026',
        '4.2 km dual-carriageway arterial road widening with stormwater drainage culverts.',
        'Jaranwala Link Corridor, Faisalabad',
        'Faisalabad Highway Authority',
        '2026-12-15',
        '2027-11-30',
        PROJECT_STATUS.PLANNING,
        u.pm,
        u.admin,
      ]
    );
    const p3 = proj3Res.rows[0].id;

    const memberships = [
      [p1, u.pm, 'Project Manager'],
      [p1, u.engineer, 'Lead Structural Engineer'],
      [p1, u.supervisor, 'Site Supervisor'],
      [p1, u.worker, 'Concrete & Finishing Technician'],
      [p1, u.subcontractor, 'MEP & Fire Safety Subcontractor'],
      [p2, u.pm, 'Project Manager'],
      [p2, u.engineer, 'QA/QC Inspection Engineer'],
      [p2, u.supervisor, 'Facade & Finishing Supervisor'],
      [p2, u.worker, 'Site Mason'],
      [p3, u.pm, 'Project Manager'],
      [p3, u.engineer, 'Civil Highway Engineer'],
    ];

    for (const [projectId, userId, projectRole] of memberships) {
      await client.query(
        `INSERT INTO project_members (organization_id, project_id, user_id, project_role, assigned_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [orgId, projectId, userId, projectRole, u.admin]
      );
    }

    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    const tasksSpec = [
      [p1, 'Pour Level 4 shear wall concrete', 'Verify slump test 100mm and vibrator compaction across Grid A-D.', u.worker, u.engineer, TASK_PRIORITY.HIGH, TASK_STATUS.COMPLETED, new Date(now - 5 * day)],
      [p1, 'Install basement B2 drainage sump pumps', 'Subcontractor MEP installation and pressure check.', u.subcontractor, u.pm, TASK_PRIORITY.URGENT, TASK_STATUS.IN_PROGRESS, new Date(now + 2 * day)],
      [p1, 'Level 5 rebar spacing & cover block check', 'Pre-pour rebar inspection checklist completion.', u.worker, u.engineer, TASK_PRIORITY.HIGH, TASK_STATUS.TODO, new Date(now + 4 * day)],
      [p1, 'Cure Level 3 slab expansion joints', 'Maintain wet hessian curing for 7-day cycle.', u.worker, u.supervisor, TASK_PRIORITY.MEDIUM, TASK_STATUS.IN_PROGRESS, new Date(now - 1 * day)],
      [p2, 'Curtain wall mullion anchor torque test', 'Test 20% sample anchors on East Elevation.', u.engineer, u.pm, TASK_PRIORITY.HIGH, TASK_STATUS.COMPLETED, new Date(now - 3 * day)],
      [p2, 'Ground floor electrical riser containment', 'Install galvanized cable trays and earth continuity.', u.subcontractor, u.pm, TASK_PRIORITY.MEDIUM, TASK_STATUS.TODO, new Date(now + 6 * day)],
      [p2, 'Fire-rated stairwell door frame grouting', 'Non-shrink grout infill on Floors 1-3.', u.worker, u.engineer, TASK_PRIORITY.LOW, TASK_STATUS.BLOCKED, new Date(now + 8 * day)],
      [p3, 'Subgrade CBR soil compaction survey', 'Complete geotechnical compaction baseline report.', u.engineer, u.pm, TASK_PRIORITY.MEDIUM, TASK_STATUS.TODO, new Date(now + 10 * day)],
    ];

    for (const [projectId, title, desc, assignedTo, createdBy, priority, status, deadline] of tasksSpec) {
      const completedAt = status === TASK_STATUS.COMPLETED ? new Date(now - 2 * day) : null;
      const tRes = await client.query(
        `INSERT INTO tasks (organization_id, project_id, title, description, assigned_to, created_by, priority, status, deadline, completed_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id`,
        [orgId, projectId, title, desc, assignedTo, createdBy, priority, status, deadline, completedAt]
      );
      await client.query(
        `INSERT INTO task_assignments (organization_id, task_id, user_id, assigned_by, is_current)
         VALUES ($1, $2, $3, $4, TRUE)`,
        [orgId, tRes.rows[0].id, assignedTo, createdBy]
      );
    }

    // Defects across workflow stages
    const createSeedDefect = async ({
      projectId,
      title,
      description,
      location,
      priority,
      status,
      reportedBy,
      assignedTo = null,
      correctedBy = null,
      verifiedBy = null,
      deadlineDays = 5,
      historySteps = [],
      initialPhoto = null,
      correctionPhoto = null,
    }) => {
      const dRes = await client.query(
        `INSERT INTO defects (organization_id, project_id, title, description, location, priority, status, reported_by, assigned_to, corrected_by, verified_by, correction_deadline)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING id`,
        [
          orgId,
          projectId,
          title,
          description,
          location,
          priority,
          status,
          reportedBy,
          assignedTo,
          correctedBy,
          verifiedBy,
          new Date(now + deadlineDays * day),
        ]
      );
      const defectId = dRes.rows[0].id;

      for (const h of historySteps) {
        await client.query(
          `INSERT INTO defect_status_history (organization_id, defect_id, previous_status, new_status, acting_user_id, reason, comment)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [orgId, defectId, h.prev, h.next, h.actor, h.reason || null, h.comment || null]
        );
      }

      if (initialPhoto) {
        await client.query(
          `INSERT INTO defect_evidence (organization_id, defect_id, uploaded_by, evidence_type, file_url, storage_key, file_name, mime_type, file_size_bytes)
           VALUES ($1, $2, $3, 'INITIAL', $4, $5, $6, $7, $8)`,
          [orgId, defectId, reportedBy, initialPhoto.fileUrl, initialPhoto.storageKey, initialPhoto.fileName, initialPhoto.mimeType, initialPhoto.fileSizeBytes]
        );
      }
      if (correctionPhoto) {
        await client.query(
          `INSERT INTO defect_evidence (organization_id, defect_id, uploaded_by, evidence_type, file_url, storage_key, file_name, mime_type, file_size_bytes)
           VALUES ($1, $2, $3, 'CORRECTION', $4, $5, $6, $7, $8)`,
          [orgId, defectId, correctedBy || assignedTo, correctionPhoto.fileUrl, correctionPhoto.storageKey, correctionPhoto.fileName, correctionPhoto.mimeType, correctionPhoto.fileSizeBytes]
        );
      }
      return defectId;
    };

    // 1. REPORTED
    await createSeedDefect({
      projectId: p1,
      title: 'Exposed rebar tie wires on Level 4 Slab Edge',
      description: 'Insufficient concrete cover observed along north perimeter beam formwork.',
      location: 'Tower A - Level 4 Grid N2',
      priority: DEFECT_PRIORITY.HIGH,
      status: DEFECT_STATUS.REPORTED,
      reportedBy: u.supervisor,
      initialPhoto: initialImg2,
      historySteps: [
        { prev: null, next: DEFECT_STATUS.REPORTED, actor: u.supervisor, comment: 'Observed during formwork strip' },
      ],
    });

    // 2. ASSIGNED
    await createSeedDefect({
      projectId: p1,
      title: 'HVAC chilled water pipe sleeve misalignment',
      description: 'Core sleeve at Shaft S2 is offset by 45mm from structural drawing.',
      location: 'Basement B1 - Mechanical Shaft S2',
      priority: DEFECT_PRIORITY.MEDIUM,
      status: DEFECT_STATUS.ASSIGNED,
      reportedBy: u.engineer,
      assignedTo: u.subcontractor,
      historySteps: [
        { prev: null, next: DEFECT_STATUS.REPORTED, actor: u.engineer, comment: 'Reported during MEP coordination walk' },
        { prev: DEFECT_STATUS.REPORTED, next: DEFECT_STATUS.ASSIGNED, actor: u.pm, comment: 'Assigned to Apex MEP Contractors' },
      ],
    });

    // 3. IN_PROGRESS
    const dInProgress = await createSeedDefect({
      projectId: p1,
      title: 'Honeycombing on Column C-12 base',
      description: 'Aggregate segregation pocket (~180mm x 120mm) requiring non-shrink epoxy mortar patch.',
      location: 'Basement B2 - Grid C-12',
      priority: DEFECT_PRIORITY.CRITICAL,
      status: DEFECT_STATUS.IN_PROGRESS,
      reportedBy: u.engineer,
      assignedTo: u.worker,
      initialPhoto: initialImg1,
      historySteps: [
        { prev: null, next: DEFECT_STATUS.REPORTED, actor: u.engineer, comment: 'Logged after shuttering removal' },
        { prev: DEFECT_STATUS.REPORTED, next: DEFECT_STATUS.ASSIGNED, actor: u.engineer, comment: 'Assigned to Usman Ali' },
        { prev: DEFECT_STATUS.ASSIGNED, next: DEFECT_STATUS.IN_PROGRESS, actor: u.worker, comment: 'Chipping loose concrete and preparing bonding primer' },
      ],
    });

    await client.query(
      `INSERT INTO defect_comments (organization_id, defect_id, author_id, comment_text)
       VALUES ($1, $2, $3, $4)`,
      [orgId, dInProgress, u.engineer, 'Please use SikaGrout-214 and upload a photo after surface preparation.']
    );

    // 4. SUBMITTED_FOR_VERIFICATION
    await createSeedDefect({
      projectId: p2,
      title: 'Curtain wall silicone sealant gap at Mullion E-08',
      description: 'Weatherproofing silicone bead had air void at 3rd floor spandrel joint.',
      location: 'East Facade - Level 3 Mullion E-08',
      priority: DEFECT_PRIORITY.HIGH,
      status: DEFECT_STATUS.SUBMITTED_FOR_VERIFICATION,
      reportedBy: u.supervisor,
      assignedTo: u.worker,
      correctedBy: u.worker,
      initialPhoto: initialImg1,
      correctionPhoto: correctionImg,
      historySteps: [
        { prev: null, next: DEFECT_STATUS.REPORTED, actor: u.supervisor, comment: 'Spotted during water-hose test' },
        { prev: DEFECT_STATUS.REPORTED, next: DEFECT_STATUS.ASSIGNED, actor: u.pm, comment: 'Assigned to Usman Ali' },
        { prev: DEFECT_STATUS.ASSIGNED, next: DEFECT_STATUS.IN_PROGRESS, actor: u.worker, comment: 'Stripped voided bead and re-applied primer' },
        { prev: DEFECT_STATUS.IN_PROGRESS, next: DEFECT_STATUS.SUBMITTED_FOR_VERIFICATION, actor: u.worker, comment: 'Re-sealed joint and uploaded evidence' },
      ],
    });

    // 5. REJECTED
    await createSeedDefect({
      projectId: p1,
      title: 'Firestop collar missing on Riser R-04 penetration',
      description: 'Intumescent fire collar required around 110mm uPVC stack penetrating Level 2 slab.',
      location: 'Level 2 - Plumbing Riser R-04',
      priority: DEFECT_PRIORITY.CRITICAL,
      status: DEFECT_STATUS.REJECTED,
      reportedBy: u.engineer,
      assignedTo: u.subcontractor,
      correctedBy: u.subcontractor,
      correctionPhoto: correctionImg,
      historySteps: [
        { prev: null, next: DEFECT_STATUS.REPORTED, actor: u.engineer, comment: 'Fire safety non-conformance' },
        { prev: DEFECT_STATUS.REPORTED, next: DEFECT_STATUS.ASSIGNED, actor: u.pm, comment: 'Assigned to Apex MEP' },
        { prev: DEFECT_STATUS.ASSIGNED, next: DEFECT_STATUS.IN_PROGRESS, actor: u.subcontractor, comment: 'Installing collar' },
        { prev: DEFECT_STATUS.IN_PROGRESS, next: DEFECT_STATUS.SUBMITTED_FOR_VERIFICATION, actor: u.subcontractor, comment: 'Collar fitted' },
        { prev: DEFECT_STATUS.SUBMITTED_FOR_VERIFICATION, next: DEFECT_STATUS.REJECTED, actor: u.engineer, reason: 'Anchor bolts were not torque-checked and annular gap lacks intumescent mastic' },
      ],
    });

    // 6. VERIFIED
    await createSeedDefect({
      projectId: p2,
      title: 'Lobby terrazzo floor levelness deviation',
      description: '4mm dip detected over 2m straightedge near main reception entrance.',
      location: 'Ground Floor - Main Lobby',
      priority: DEFECT_PRIORITY.MEDIUM,
      status: DEFECT_STATUS.VERIFIED,
      reportedBy: u.engineer,
      assignedTo: u.worker,
      correctedBy: u.worker,
      verifiedBy: u.engineer,
      correctionPhoto: correctionImg,
      historySteps: [
        { prev: null, next: DEFECT_STATUS.REPORTED, actor: u.engineer },
        { prev: DEFECT_STATUS.REPORTED, next: DEFECT_STATUS.ASSIGNED, actor: u.pm },
        { prev: DEFECT_STATUS.ASSIGNED, next: DEFECT_STATUS.IN_PROGRESS, actor: u.worker },
        { prev: DEFECT_STATUS.IN_PROGRESS, next: DEFECT_STATUS.SUBMITTED_FOR_VERIFICATION, actor: u.worker },
        { prev: DEFECT_STATUS.SUBMITTED_FOR_VERIFICATION, next: DEFECT_STATUS.VERIFIED, actor: u.engineer, comment: 'Laser level check passed within 1.5mm tolerance' },
      ],
    });

    // 7. CLOSED
    await createSeedDefect({
      projectId: p1,
      title: 'Basement ramp anti-slip groove depth shallow',
      description: 'Groove depth averaged 2mm instead of specified 4mm.',
      location: 'Basement B1 Ramp',
      priority: DEFECT_PRIORITY.LOW,
      status: DEFECT_STATUS.CLOSED,
      reportedBy: u.supervisor,
      assignedTo: u.worker,
      correctedBy: u.worker,
      verifiedBy: u.pm,
      historySteps: [
        { prev: null, next: DEFECT_STATUS.REPORTED, actor: u.supervisor },
        { prev: DEFECT_STATUS.REPORTED, next: DEFECT_STATUS.ASSIGNED, actor: u.pm },
        { prev: DEFECT_STATUS.ASSIGNED, next: DEFECT_STATUS.IN_PROGRESS, actor: u.worker },
        { prev: DEFECT_STATUS.IN_PROGRESS, next: DEFECT_STATUS.SUBMITTED_FOR_VERIFICATION, actor: u.worker },
        { prev: DEFECT_STATUS.SUBMITTED_FOR_VERIFICATION, next: DEFECT_STATUS.VERIFIED, actor: u.pm },
        { prev: DEFECT_STATUS.VERIFIED, next: DEFECT_STATUS.CLOSED, actor: u.pm, comment: 'Signed off and closed' },
      ],
    });

    // Inspections
    const insp1Res = await client.query(
      `INSERT INTO inspections (organization_id, project_id, title, description, location, inspection_date, inspector_id, status, completed_at, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        orgId,
        p1,
        'Level 4 Structural Pre-Pour Inspection',
        'Reinforcement bar spacing, lap lengths, stirrup hooks, and MEP conduit sleeves audit.',
        'Tower A - Level 4 Deck',
        new Date(now - 2 * day),
        u.engineer,
        INSPECTION_STATUS.COMPLETED,
        new Date(now - 2 * day),
        u.pm,
      ]
    );
    const insp1 = insp1Res.rows[0].id;

    await client.query(
      `INSERT INTO inspection_findings (organization_id, inspection_id, title, description, severity, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        orgId,
        insp1,
        'Insufficient spacer chairs near Cantilever Beam CB-3',
        'Top mat reinforcement sagging by 12mm; add heavy-duty plastic chairs at 600mm centers.',
        FINDING_SEVERITY.HIGH,
        u.engineer,
      ]
    );

    await client.query(
      `INSERT INTO inspections (organization_id, project_id, title, description, location, inspection_date, inspector_id, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        orgId,
        p2,
        'East Curtain Wall Water Tightness & Anchor Audit',
        'Check structural bracket torque values and perimeter weather seal continuity.',
        'East Elevation Levels 1-4',
        new Date(now + 1 * day),
        u.engineer,
        INSPECTION_STATUS.SCHEDULED,
        u.pm,
      ]
    );

    // Notifications
    const notifSpecs = [
      [u.worker, 'Defect Assigned to You', 'You were assigned "Honeycombing on Column C-12 base" at Basement B2.', NOTIFICATION_TYPE.DEFECT_ASSIGNED, 'DEFECT', dInProgress],
      [u.engineer, 'Defect Correction Submitted', 'Usman Ali submitted correction for "Curtain wall silicone sealant gap at Mullion E-08".', NOTIFICATION_TYPE.DEFECT_SUBMITTED, 'DEFECT', null],
      [u.subcontractor, 'Defect Correction Rejected', 'Correction for "Firestop collar missing on Riser R-04" was rejected by Bilal Ahmed.', NOTIFICATION_TYPE.DEFECT_REJECTED, 'DEFECT', null],
      [u.pm, 'New Organization Workspace Ready', 'SiteSure Construction Group workspace is active with 3 projects.', NOTIFICATION_TYPE.PROJECT_UPDATED, 'PROJECT', p1],
    ];
    for (const [recipientId, title, message, type, entityType, entityId] of notifSpecs) {
      await client.query(
        `INSERT INTO notifications (organization_id, recipient_id, title, message, type, related_entity_type, related_entity_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [orgId, recipientId, title, message, type, entityType, entityId]
      );
    }

    // Activity logs
    await client.query(
      `INSERT INTO activity_logs (organization_id, project_id, actor_id, action, entity_type, entity_id, summary)
       VALUES
       ($1, $2, $3, 'PROJECT_CREATED', 'PROJECT', $2, 'Tariq Mahmood initialized Residential Tower Construction (RTC-2026)'),
       ($1, $4, $5, 'INSPECTION_COMPLETED', 'INSPECTION', $6, 'Bilal Ahmed completed Level 4 Structural Pre-Pour Inspection'),
       ($1, $2, $7, 'DEFECT_STARTED', 'DEFECT', $8, 'Usman Ali started correction on Honeycombing on Column C-12 base')`,
      [orgId, p1, u.admin, p1, u.engineer, insp1, u.worker, dInProgress]
    );
  });

  console.log('Development seed data inserted for SiteSure Construction Group.');
}

if (process.argv[1] && path.resolve(process.argv[1]).includes('seed.js')) {
  seedDevelopmentData()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await pool.end();
      process.exit(1);
    });
}
