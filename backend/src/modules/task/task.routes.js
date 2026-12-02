import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { validateBody } from '../../common/middleware/validate.js';
import { taskController } from './task.controller.js';
import {
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from './task.validation.js';

const router = Router();
router.use(authenticate);

router.get('/', taskController.list);
router.post('/', validateBody(createTaskSchema), taskController.create);
router.get('/:id', taskController.getById);
router.patch('/:id', validateBody(updateTaskSchema), taskController.update);
router.delete('/:id', taskController.remove);
router.patch('/:id/status', validateBody(updateTaskStatusSchema), taskController.updateStatus);

export default router;
