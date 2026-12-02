import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { pool } from '../src/config/database.js';
import { app, createOrgMember, loginUser, registerOrgAdmin, resetDatabase } from './helpers.js';

describe('Authentication Module', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('registers a new organization and COMPANY_ADMIN user', async () => {
    const res = await registerOrgAdmin();
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();
    expect(res.body.data.user.role).toBe('COMPANY_ADMIN');
    expect(res.body.data.organization.name).toBe('Alpha Builders');

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${res.body.data.accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('admin@alpha.test');
  });

  it('logs in with valid credentials and rejects invalid password', async () => {
    await registerOrgAdmin();

    const okRes = await loginUser('admin@alpha.test', 'Password123!');
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.accessToken).toBeTruthy();

    const badRes = await loginUser('admin@alpha.test', 'WrongPass!');
    expect(badRes.status).toBe(401);
    expect(badRes.body.success).toBe(false);
  });

  it('rotates refresh tokens and rejects reused old refresh token', async () => {
    const reg = await registerOrgAdmin();
    const firstRefresh = reg.body.data.refreshToken;

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.refreshToken).toBeTruthy();
    expect(refreshRes.body.data.refreshToken).not.toBe(firstRefresh);

    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(reuseRes.status).toBe(401);
  });

  it('blocks deactivated accounts from logging in or calling protected APIs', async () => {
    const reg = await registerOrgAdmin();
    const adminToken = reg.body.data.accessToken;

    const memberRes = await createOrgMember(adminToken, {
      fullName: 'Worker One',
      email: 'worker1@alpha.test',
      role: 'WORKER',
    });
    expect(memberRes.status).toBe(201);
    const membershipId = memberRes.body.data.membership_id;

    const workerLogin = await loginUser('worker1@alpha.test');
    expect(workerLogin.status).toBe(200);
    const workerToken = workerLogin.body.data.accessToken;

    const deactivateRes = await request(app)
      .patch(`/api/v1/organizations/current/members/${membershipId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactivateRes.status).toBe(200);

    const blockedApi = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${workerToken}`);
    expect(blockedApi.status).toBe(403);

    const blockedLogin = await loginUser('worker1@alpha.test');
    expect(blockedLogin.status).toBe(403);
  });
});
