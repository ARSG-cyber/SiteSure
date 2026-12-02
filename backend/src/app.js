import fs from 'fs';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { apiRateLimiter } from './common/middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './common/errors/errorHandler.js';
import { successResponse } from './common/response/apiResponse.js';

import authRoutes from './modules/auth/auth.routes.js';
import organizationRoutes from './modules/organization/organization.routes.js';
import projectRoutes from './modules/project/project.routes.js';
import taskRoutes from './modules/task/task.routes.js';
import defectRoutes from './modules/defect/defect.routes.js';
import inspectionRoutes from './modules/inspection/inspection.routes.js';
import notificationRoutes from './modules/notification/notification.routes.js';
import reportingRoutes from './modules/reporting/reporting.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';
import teamRoutes from './modules/team/team.routes.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: env.corsOrigin.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );

  if (!env.isTest) {
    app.use(morgan('dev'));
  }

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use('/api', apiRateLimiter);

  fs.mkdirSync(env.storage.localUploadDir, { recursive: true });
  app.use('/uploads', express.static(env.storage.localUploadDir));

  app.get('/api/v1/health', (_req, res) => {
    return successResponse(res, 'SiteSure API is healthy', {
      status: 'UP',
      environment: env.nodeEnv,
      storageProvider: env.storage.provider,
    });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/organizations', organizationRoutes);
  app.use('/api/v1/projects', projectRoutes);
  app.use('/api/v1/tasks', taskRoutes);
  app.use('/api/v1/defects', defectRoutes);
  app.use('/api/v1/inspections', inspectionRoutes);
  app.use('/api/v1/notifications', notificationRoutes);
  app.use('/api/v1/reports', reportingRoutes);
  app.use('/api/v1/dashboard', dashboardRoutes);
  app.use('/api/v1/team', teamRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
