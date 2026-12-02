import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { reportingController } from './reporting.controller.js';

const router = Router();
router.use(authenticate);

router.get('/projects', reportingController.projects);
router.get('/tasks', reportingController.tasks);
router.get('/defects', reportingController.defects);
router.get('/inspections', reportingController.inspections);
router.get('/team', reportingController.team);

export default router;
