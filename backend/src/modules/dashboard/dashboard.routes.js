import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { dashboardController } from './dashboard.controller.js';

const router = Router();
router.use(authenticate);
router.get('/', dashboardController.get);

export default router;
