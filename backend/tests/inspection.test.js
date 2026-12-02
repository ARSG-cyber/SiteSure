import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { pool } from '../src/config/database.js';
import { app, createOrgMember, loginUser, registerOrgAdmin, resetDatabase } from './helpers.js';

describe('Inspections Module', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('creates inspection, adds findings, completes inspection, and converts finding to defect once', async () => {
    const adminReg = await registerOrgAdmin();
    const adminToken = adminReg.body.data.accessToken;

    const engRes = await createOrgMember(adminToken, { fullName: 'Eng', email: 'eng@alpha.test', role: 'ENGINEER' });
    const engToken = (await loginUser('eng@alpha.test')).body.data.accessToken;

    const project = (await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Bridge Deck', code: 'BD-01', status: 'ACTIVE' })).body.data;

    await request(app)
      .post(`/api/v1/projects/${project.id}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ userId: engRes.body.data.user_id, projectRole: 'QA Engineer' });

    const inspRes = await request(app)
      .post('/api/v1/inspections')
      .set('Authorization', `Bearer ${engToken}`)
      .send({
        projectId: project.id,
        title: 'Rebar Pre-Pour Audit',
        location: 'Pier 3',
        inspectionDate: new Date().toISOString(),
      });
    expect(inspRes.status).toBe(201);
    const inspectionId = inspRes.body.data.id;

    const findingRes = await request(app)
      .post(`/api/v1/inspections/${inspectionId}/findings`)
      .set('Authorization', `Bearer ${engToken}`)
      .send({
        title: 'Missing stirrup hooks',
        description: 'End hooks missing on secondary beam',
        severity: 'HIGH',
      });
    expect(findingRes.status).toBe(201);
    const findingId = findingRes.body.data.id;

    const completeRes = await request(app)
      .post(`/api/v1/inspections/${inspectionId}/complete`)
      .set('Authorization', `Bearer ${engToken}`);
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('COMPLETED');

    const convertRes = await request(app)
      .post(`/api/v1/inspections/findings/${findingId}/convert-to-defect`)
      .set('Authorization', `Bearer ${engToken}`)
      .send({});
    expect(convertRes.status).toBe(201);
    expect(convertRes.body.data.source_inspection_finding_id).toBe(findingId);

    // Duplicate conversion must fail with 409 Conflict
    const dupConvertRes = await request(app)
      .post(`/api/v1/inspections/findings/${findingId}/convert-to-defect`)
      .set('Authorization', `Bearer ${engToken}`)
      .send({});
    expect(dupConvertRes.status).toBe(409);
  });
});
