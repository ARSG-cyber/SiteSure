import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { validateBody } from '../../common/middleware/validate.js';
import { projectController } from './project.controller.js';
import {
  addProjectMemberSchema,
  createProjectSchema,
  updateProjectSchema,
} from './project.validation.js';

const router = Router();
router.use(authenticate);

router.get('/', projectController.list);
router.post('/', validateBody(createProjectSchema), projectController.create);
router.get('/:id', projectController.getById);
router.patch('/:id', validateBody(updateProjectSchema), projectController.update);
router.delete('/:id', projectController.archive);
router.get('/:id/overview', projectController.overview);
router.get('/:id/members', projectController.listMembers);
router.post('/:id/members', validateBody(addProjectMemberSchema), projectController.addMember);
router.delete('/:id/members/:userId', projectController.removeMember);

export default router;
