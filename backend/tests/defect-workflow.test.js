import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { pool } from '../src/config/database.js';
import { app, createOrgMember, loginUser, registerOrgAdmin, resetDatabase } from './helpers.js';

describe('Defect Lifecycle State Machine & Audit History', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await pool.end();
  });

  async function setupActorsAndProject() {
    const adminReg = await registerOrgAdmin();
    const adminToken = adminReg.body.data.accessToken;

    const pmRes = await createOrgMember(adminToken, { fullName: 'PM', email: 'pm@alpha.test', role: 'PROJECT_MANAGER' });
    const engRes = await createOrgMember(adminToken, { fullName: 'Eng', email: 'eng@alpha.test', role: 'ENGINEER' });
    const supRes = await createOrgMember(adminToken, { fullName: 'Sup', email: 'sup@alpha.test', role: 'SUPERVISOR' });
    const wrkRes = await createOrgMember(adminToken, { fullName: 'Wrk', email: 'wrk@alpha.test', role: 'WORKER' });

    const pmToken = (await loginUser('pm@alpha.test')).body.data.accessToken;
    const engToken = (await loginUser('eng@alpha.test')).body.data.accessToken;
    const supToken = (await loginUser('sup@alpha.test')).body.data.accessToken;
    const wrkToken = (await loginUser('wrk@alpha.test')).body.data.accessToken;

    const project = (await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${pmToken}`)
      .send({ name: 'Tower Site', code: 'TS-01', status: 'ACTIVE' })).body.data;

    for (const u of [engRes, supRes, wrkRes]) {
      await request(app)
        .post(`/api/v1/projects/${project.id}/members`)
        .set('Authorization', `Bearer ${pmToken}`)
        .send({ userId: u.body.data.user_id, projectRole: 'Team Member' });
    }

    return {
      adminToken,
      pmToken,
      engToken,
      supToken,
      wrkToken,
      workerId: wrkRes.body.data.user_id,
      engineerId: engRes.body.data.user_id,
      projectId: project.id,
    };
  }

  it('executes full defect lifecycle including rejection loop and records immutable history', async () => {
    const { pmToken, engToken, supToken, wrkToken, workerId, projectId } = await setupActorsAndProject();

    // 1. Report defect
    const reportRes = await request(app)
      .post('/api/v1/defects')
      .set('Authorization', `Bearer ${supToken}`)
      .send({
        projectId,
        title: 'Beam cracking',
        description: 'Hairline crack on B-04',
        location: 'Level 2 Grid A',
        priority: 'HIGH',
      });
    expect(reportRes.status).toBe(201);
    const defectId = reportRes.body.data.id;
    expect(reportRes.body.data.status).toBe('REPORTED');

    // Cannot start without assignee (Rule 1 & 2)
    const startNoAssignee = await request(app)
      .post(`/api/v1/defects/${defectId}/start`)
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({});
    expect(startNoAssignee.status).toBe(400);

    // Cannot close unverified defect (Rule 5)
    const closeUnverified = await request(app)
      .post(`/api/v1/defects/${defectId}/close`)
      .set('Authorization', `Bearer ${pmToken}`)
      .send({});
    expect(closeUnverified.status).toBe(400);

    // 2. Assign defect
    const assignRes = await request(app)
      .post(`/api/v1/defects/${defectId}/assign`)
      .set('Authorization', `Bearer ${pmToken}`)
      .send({ assignedTo: workerId });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.status).toBe('ASSIGNED');

    // 3. Start correction
    const startRes = await request(app)
      .post(`/api/v1/defects/${defectId}/start`)
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({ comment: 'Preparing epoxy injection' });
    expect(startRes.status).toBe(200);
    expect(startRes.body.data.status).toBe('IN_PROGRESS');

    // 4. Submit correction
    const submitRes = await request(app)
      .post(`/api/v1/defects/${defectId}/submit-for-verification`)
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({ comment: 'Completed epoxy fill' });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.status).toBe('SUBMITTED_FOR_VERIFICATION');

    // Worker cannot verify (Rule 4)
    const workerVerify = await request(app)
      .post(`/api/v1/defects/${defectId}/verify`)
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({});
    expect(workerVerify.status).toBe(403);

    // Rejection requires mandatory reason (Rule 6)
    const rejectNoReason = await request(app)
      .post(`/api/v1/defects/${defectId}/reject`)
      .set('Authorization', `Bearer ${engToken}`)
      .send({});
    expect(rejectNoReason.status).toBe(400);

    // 5. Reject correction
    const rejectRes = await request(app)
      .post(`/api/v1/defects/${defectId}/reject`)
      .set('Authorization', `Bearer ${engToken}`)
      .send({ reason: 'Surface finish uneven, needs grinding' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.status).toBe('REJECTED');

    // 6. Return rejected defect to IN_PROGRESS (Rule 9)
    const restartRes = await request(app)
      .post(`/api/v1/defects/${defectId}/start`)
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({ comment: 'Re-grinding surface' });
    expect(restartRes.status).toBe(200);
    expect(restartRes.body.data.status).toBe('IN_PROGRESS');

    // 7. Re-submit and Verify
    await request(app)
      .post(`/api/v1/defects/${defectId}/submit-for-verification`)
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({});

    const verifyRes = await request(app)
      .post(`/api/v1/defects/${defectId}/verify`)
      .set('Authorization', `Bearer ${engToken}`)
      .send({ comment: 'Meets tolerance' });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.status).toBe('VERIFIED');

    // 8. Close verified defect
    const closeRes = await request(app)
      .post(`/api/v1/defects/${defectId}/close`)
      .set('Authorization', `Bearer ${pmToken}`)
      .send({});
    expect(closeRes.status).toBe(200);
    expect(closeRes.body.data.status).toBe('CLOSED');

    // Check permanent audit history
    const historyRes = await request(app)
      .get(`/api/v1/defects/${defectId}/history`)
      .set('Authorization', `Bearer ${pmToken}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.map((h) => h.new_status)).toEqual([
      'REPORTED',
      'ASSIGNED',
      'IN_PROGRESS',
      'SUBMITTED_FOR_VERIFICATION',
      'REJECTED',
      'IN_PROGRESS',
      'SUBMITTED_FOR_VERIFICATION',
      'VERIFIED',
      'CLOSED',
    ]);
  });

  it('prevents correction author from verifying their own correction (Rule 3)', async () => {
    const { pmToken, engToken, engineerId, projectId } = await setupActorsAndProject();

    const defectRes = await request(app)
      .post('/api/v1/defects')
      .set('Authorization', `Bearer ${pmToken}`)
      .send({
        projectId,
        title: 'Self-verify test',
        description: 'Assigned to engineer who fixes it',
        location: 'Roof',
        assignedTo: engineerId,
      });
    const defectId = defectRes.body.data.id;

    await request(app).post(`/api/v1/defects/${defectId}/start`).set('Authorization', `Bearer ${engToken}`).send({});
    await request(app).post(`/api/v1/defects/${defectId}/submit-for-verification`).set('Authorization', `Bearer ${engToken}`).send({});

    // Same engineer attempts to verify their own correction -> 403 Forbidden
    const selfVerify = await request(app)
      .post(`/api/v1/defects/${defectId}/verify`)
      .set('Authorization', `Bearer ${engToken}`)
      .send({});
    expect(selfVerify.status).toBe(403);

    // PM (different person) CAN verify it
    const pmVerify = await request(app)
      .post(`/api/v1/defects/${defectId}/verify`)
      .set('Authorization', `Bearer ${pmToken}`)
      .send({});
    expect(pmVerify.status).toBe(200);
  });

  it('allows cancelling REPORTED and ASSIGNED defects with mandatory reason, and blocks cancel from IN_PROGRESS', async () => {
    const { pmToken, wrkToken, workerId, projectId } = await setupActorsAndProject();

    // Cancel from REPORTED
    const d1 = (await request(app).post('/api/v1/defects').set('Authorization', `Bearer ${pmToken}`).send({
      projectId, title: 'Cancel reported', description: 'Duplicate report', location: 'Zone 1',
    })).body.data.id;

    const cancelNoReason = await request(app).post(`/api/v1/defects/${d1}/cancel`).set('Authorization', `Bearer ${pmToken}`).send({});
    expect(cancelNoReason.status).toBe(400);

    const cancelD1 = await request(app).post(`/api/v1/defects/${d1}/cancel`).set('Authorization', `Bearer ${pmToken}`).send({ reason: 'Duplicate entry' });
    expect(cancelD1.status).toBe(200);
    expect(cancelD1.body.data.status).toBe('CANCELLED');

    // Cancel from ASSIGNED, and block cancel from IN_PROGRESS
    const d2 = (await request(app).post('/api/v1/defects').set('Authorization', `Bearer ${pmToken}`).send({
      projectId, title: 'Cancel assigned', description: 'Check', location: 'Zone 2', assignedTo: workerId,
    })).body.data.id;

    const d3 = (await request(app).post('/api/v1/defects').set('Authorization', `Bearer ${pmToken}`).send({
      projectId, title: 'In progress no cancel', description: 'Check', location: 'Zone 3', assignedTo: workerId,
    })).body.data.id;

    const cancelD2 = await request(app).post(`/api/v1/defects/${d2}/cancel`).set('Authorization', `Bearer ${pmToken}`).send({ reason: 'Scope removed by client' });
    expect(cancelD2.status).toBe(200);

    await request(app).post(`/api/v1/defects/${d3}/start`).set('Authorization', `Bearer ${wrkToken}`).send({});
    const cancelInProgress = await request(app).post(`/api/v1/defects/${d3}/cancel`).set('Authorization', `Bearer ${pmToken}`).send({ reason: 'Too late' });
    expect(cancelInProgress.status).toBe(400);
  });
});
