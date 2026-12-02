import request from 'supertest';
import { pool } from '../src/config/database.js';
import { runMigrations } from '../src/db/migrate.js';
import { createApp } from '../src/app.js';

export const app = createApp();

export async function resetDatabase() {
  await runMigrations();
  await pool.query(`
    TRUNCATE TABLE
      activity_logs,
      password_reset_tokens,
      refresh_tokens,
      notifications,
      inspection_evidence,
      inspection_findings,
      inspections,
      defect_status_history,
      defect_comments,
      defect_evidence,
      defects,
      task_assignments,
      tasks,
      project_members,
      projects,
      organization_memberships,
      users,
      organizations
    RESTART IDENTITY CASCADE;
  `);
}

export async function registerOrgAdmin({
  fullName = 'Admin User',
  companyName = 'Alpha Builders',
  email = 'admin@alpha.test',
  password = 'Password123!',
} = {}) {
  const res = await request(app).post('/api/v1/auth/register').send({
    fullName,
    companyName,
    email,
    password,
    confirmPassword: password,
  });
  return res;
}

export async function createOrgMember(adminToken, { fullName, email, role, password = 'Password123!' }) {
  const res = await request(app)
    .post('/api/v1/organizations/current/members')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ fullName, email, role, password });
  return res;
}

export async function loginUser(email, password = 'Password123!') {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  return res;
}
