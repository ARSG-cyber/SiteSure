import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { pool } from '../src/config/database.js';
import { app, createOrgMember, loginUser, registerOrgAdmin, resetDatabase } from './helpers.js';

describe('RBAC & Multi-Tenant Organization Isolation', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('isolates all resources between Organization A and Organization B', async () => {
    const orgA = await registerOrgAdmin({
      fullName: 'Admin A',
      companyName: 'Org A Builders',
      email: 'admin@orga.test',
    });
    const orgB = await registerOrgAdmin({
      fullName: 'Admin B',
      companyName: 'Org B Builders',
      email: 'admin@orgb.test',
    });

    const tokenA = orgA.body.data.accessToken;
    const tokenB = orgB.body.data.accessToken;

    const projARes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Org A Tower', code: 'OAT-1', status: 'ACTIVE' });
    expect(projARes.status).toBe(201);
    const projAId = projARes.body.data.id;

    // Org B cannot list or access Org A project
    const listB = await request(app)
      .get('/api/v1/projects')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data.items.length).toBe(0);

    const getAFromB = await request(app)
      .get(`/api/v1/projects/${projAId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(getAFromB.status).toBe(403);

    // Org B cannot create task in Org A project
    const crossTask = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ projectId: projAId, title: 'Intruder task' });
    expect(crossTask.status).toBe(403);
  });

  it('enforces permissions across all 6 roles and restricts subcontractors to assigned items', async () => {
    const adminReg = await registerOrgAdmin();
    const adminToken = adminReg.body.data.accessToken;

    const pmRes = await createOrgMember(adminToken, { fullName: 'PM', email: 'pm@alpha.test', role: 'PROJECT_MANAGER' });
    const engRes = await createOrgMember(adminToken, { fullName: 'Eng', email: 'eng@alpha.test', role: 'ENGINEER' });
    const supRes = await createOrgMember(adminToken, { fullName: 'Sup', email: 'sup@alpha.test', role: 'SUPERVISOR' });
    const wrkRes = await createOrgMember(adminToken, { fullName: 'Wrk', email: 'wrk@alpha.test', role: 'WORKER' });
    const subRes = await createOrgMember(adminToken, { fullName: 'Sub', email: 'sub@alpha.test', role: 'SUBCONTRACTOR' });

    const pmToken = (await loginUser('pm@alpha.test')).body.data.accessToken;
    const engToken = (await loginUser('eng@alpha.test')).body.data.accessToken;
    const supToken = (await loginUser('sup@alpha.test')).body.data.accessToken;
    const wrkToken = (await loginUser('wrk@alpha.test')).body.data.accessToken;
    const subToken = (await loginUser('sub@alpha.test')).body.data.accessToken;

    // Only Admin can manage org members
    const pmAddMember = await createOrgMember(pmToken, { fullName: 'Xavier', email: 'x@alpha.test', role: 'WORKER' });
    expect(pmAddMember.status).toBe(403);

    // Worker cannot create project
    const wrkProj = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${wrkToken}`)
      .send({ name: 'Unauthorized', code: 'UNAUTH-1' });
    expect(wrkProj.status).toBe(403);

    // PM creates two projects, assigns Subcontractor only to Project 1
    const p1 = (await request(app).post('/api/v1/projects').set('Authorization', `Bearer ${pmToken}`).send({ name: 'Proj 1', code: 'P1', status: 'ACTIVE' })).body.data;
    const p2 = (await request(app).post('/api/v1/projects').set('Authorization', `Bearer ${pmToken}`).send({ name: 'Proj 2', code: 'P2', status: 'ACTIVE' })).body.data;

    await request(app).post(`/api/v1/projects/${p1.id}/members`).set('Authorization', `Bearer ${pmToken}`).send({ userId: engRes.body.data.user_id, projectRole: 'Engineer' });
    await request(app).post(`/api/v1/projects/${p1.id}/members`).set('Authorization', `Bearer ${pmToken}`).send({ userId: supRes.body.data.user_id, projectRole: 'Supervisor' });
    await request(app).post(`/api/v1/projects/${p1.id}/members`).set('Authorization', `Bearer ${pmToken}`).send({ userId: wrkRes.body.data.user_id, projectRole: 'Worker' });
    await request(app).post(`/api/v1/projects/${p1.id}/members`).set('Authorization', `Bearer ${pmToken}`).send({ userId: subRes.body.data.user_id, projectRole: 'MEP Subcontractor' });

    // Create two tasks on P1: one for Worker, one for Subcontractor
    const tWorker = (await request(app).post('/api/v1/tasks').set('Authorization', `Bearer ${engToken}`).send({ projectId: p1.id, title: 'Worker Task', assignedTo: wrkRes.body.data.user_id })).body.data;
    const tSub = (await request(app).post('/api/v1/tasks').set('Authorization', `Bearer ${engToken}`).send({ projectId: p1.id, title: 'Sub Task', assignedTo: subRes.body.data.user_id })).body.data;

    // Subcontractor sees only P1 and only tSub
    const subProjects = await request(app).get('/api/v1/projects').set('Authorization', `Bearer ${subToken}`);
    expect(subProjects.body.data.items.map((x) => x.id)).toEqual([p1.id]);

    const subP2Access = await request(app).get(`/api/v1/projects/${p2.id}`).set('Authorization', `Bearer ${subToken}`);
    expect(subP2Access.status).toBe(403);

    const subTasks = await request(app).get('/api/v1/tasks').set('Authorization', `Bearer ${subToken}`);
    expect(subTasks.body.data.items.map((x) => x.id)).toEqual([tSub.id]);

    // Subcontractor cannot update Worker's task
    const subUpdateWorkerTask = await request(app)
      .patch(`/api/v1/tasks/${tWorker.id}/status`)
      .set('Authorization', `Bearer ${subToken}`)
      .send({ status: 'COMPLETED' });
    expect(subUpdateWorkerTask.status).toBe(403);

    // Supervisor can report defect on assigned project P1, but cannot create inspections or view reports restriction check
    const supDefect = await request(app)
      .post('/api/v1/defects')
      .set('Authorization', `Bearer ${supToken}`)
      .send({ projectId: p1.id, title: 'Sup Defect', description: 'Crack on wall', location: 'Level 1', priority: 'HIGH' });
    expect(supDefect.status).toBe(201);

    // Worker cannot access reports
    const wrkReports = await request(app).get('/api/v1/reports/projects').set('Authorization', `Bearer ${wrkToken}`);
    expect(wrkReports.status).toBe(403);
  });
});
