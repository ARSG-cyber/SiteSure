import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { notificationController } from './notification.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', notificationController.list);
router.patch('/read-all', notificationController.markAllRead);
router.patch('/:id/read', notificationController.markRead);

export default router;
