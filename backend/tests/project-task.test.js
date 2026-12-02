import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { pool } from '../src/config/database.js';
import { app, createOrgMember, loginUser, registerOrgAdmin, resetDatabase } from './helpers.js';

describe('Project & Task Management Module', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('creates projects, assigns members, manages tasks, and computes real project progress', async () => {
    const adminReg = await registerOrgAdmin();
    const adminToken = adminReg.body.data.accessToken;

    const wrkRes = await createOrgMember(adminToken, { fullName: 'Worker A', email: 'wa@alpha.test', role: 'WORKER' });
    const wrk2Res = await createOrgMember(adminToken, { fullName: 'Worker B', email: 'wb@alpha.test', role: 'WORKER' });
    const wrkToken = (await loginUser('wa@alpha.test')).body.data.accessToken;
    const wrk2Token = (await loginUser('wb@alpha.test')).body.data.accessToken;

    const projRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Faisalabad Plaza',
        code: 'FP-01',
        location: 'D-Ground',
        status: 'ACTIVE',
      });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.id;

    // Progress without tasks should be 0
    const emptyOverview = await request(app)
      .get(`/api/v1/projects/${projectId}/overview`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(emptyOverview.status).toBe(200);
    expect(emptyOverview.body.data.progressPercentage).toBe(0);

    // Assign both workers to project
    await request(app).post(`/api/v1/projects/${projectId}/members`).set('Authorization', `Bearer ${adminToken}`).send({ userId: wrkRes.body.data.user_id, projectRole: 'Mason' });
    await request(app).post(`/api/v1/projects/${projectId}/members`).set('Authorization', `Bearer ${adminToken}`).send({ userId: wrk2Res.body.data.user_id, projectRole: 'Helper' });

    // Create 2 tasks: 1 assigned to Worker A, 1 assigned to Worker B
    const t1 = (await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        projectId,
        title: 'Pour footing F1',
        assignedTo: wrkRes.body.data.user_id,
        priority: 'HIGH',
        deadline: new Date(Date.now() - 86400000).toISOString(),
      })).body.data;

    expect(t1.is_overdue).toBe(true);

    const t2 = (await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        projectId,
        title: 'Cure slab S1',
        assignedTo: wrk2Res.body.data.user_id,
        priority: 'MEDIUM',
      })).body.data;

    // Worker B cannot update Worker A's task
    const unauthUpdate = await request(app)
      .patch(`/api/v1/tasks/${t1.id}/status`)
      .set('Authorization', `Bearer ${wrk2Token}`)
      .send({ status: 'COMPLETED' });
    expect(unauthUpdate.status).toBe(403);

    // Worker A completes t1 -> progress becomes 50%
    const compRes = await request(app)
      .patch(`/api/v1/tasks/${t1.id}/status`)
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({ status: 'COMPLETED' });
    expect(compRes.status).toBe(200);
    expect(compRes.body.data.status).toBe('COMPLETED');

    const midOverview = await request(app)
      .get(`/api/v1/projects/${projectId}/overview`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(midOverview.body.data.progressPercentage).toBe(50);

    // Admin updates t2 to COMPLETED -> progress becomes 100%
    await request(app)
      .patch(`/api/v1/tasks/${t2.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'COMPLETED' });

    const finalOverview = await request(app)
      .get(`/api/v1/projects/${projectId}/overview`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(finalOverview.body.data.progressPercentage).toBe(100);
  });
});
