import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { pool } from '../src/config/database.js';
import { app, registerOrgAdmin, resetDatabase } from './helpers.js';

const PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFElEQVR42mP8z8BQz0AEYBxVSF+FAP5FD/9vJ2nOAAAAAElFTkSuQmCC',
  'base64'
);

describe('File Uploads, Notifications & Reporting', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('accepts valid image evidence, rejects unsupported files, and computes real reports', async () => {
    const reg = await registerOrgAdmin();
    const token = reg.body.data.accessToken;

    const proj = (await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Warehouse A', code: 'WH-A', status: 'ACTIVE' })).body.data;

    // Upload valid PNG with defect
    const defectRes = await request(app)
      .post('/api/v1/defects')
      .set('Authorization', `Bearer ${token}`)
      .field('projectId', proj.id)
      .field('title', 'Floor joint spalling')
      .field('description', 'Spalling along expansion joint')
      .field('location', 'Bay 4')
      .field('priority', 'MEDIUM')
      .attach('photos', PNG_BUFFER, { filename: 'spall.png', contentType: 'image/png' });

    expect(defectRes.status).toBe(201);
    expect(defectRes.body.data.initialEvidence.length).toBe(1);
    expect(defectRes.body.data.initialEvidence[0].file_url).toContain('/uploads/');
    const defectId = defectRes.body.data.id;

    // Reject unsupported file type (.txt)
    const badFileRes = await request(app)
      .post(`/api/v1/defects/${defectId}/evidence`)
      .set('Authorization', `Bearer ${token}`)
      .field('evidenceType', 'CORRECTION')
      .attach('photos', Buffer.from('not an image'), { filename: 'malware.txt', contentType: 'text/plain' });

    expect(badFileRes.status).toBe(400);

    // Verify reporting endpoints reflect real DB data
    const projRep = await request(app).get('/api/v1/reports/projects').set('Authorization', `Bearer ${token}`);
    expect(projRep.status).toBe(200);
    expect(projRep.body.data.length).toBe(1);

    const defRep = await request(app).get('/api/v1/reports/defects').set('Authorization', `Bearer ${token}`);
    expect(defRep.status).toBe(200);
    expect(defRep.body.data.summary.total_defects).toBe(1);
    expect(defRep.body.data.summary.open_defects).toBe(1);

    const dashRes = await request(app).get('/api/v1/dashboard').set('Authorization', `Bearer ${token}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.metrics.find((m) => m.key === 'openDefects').value).toBe(1);
  });
});
