import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { validateBody } from '../../common/middleware/validate.js';
import { organizationController } from './organization.controller.js';
import {
  createMemberSchema,
  updateMemberSchema,
  updateOrganizationSchema,
} from './organization.validation.js';

const router = Router();
router.use(authenticate);

router.get('/current', organizationController.getCurrent);
router.patch('/current', validateBody(updateOrganizationSchema), organizationController.updateCurrent);
router.get('/current/members', organizationController.listMembers);
router.post('/current/members', validateBody(createMemberSchema), organizationController.addMember);
router.patch('/current/members/:id', validateBody(updateMemberSchema), organizationController.updateMember);
router.delete('/current/members/:id', organizationController.removeMember);

export default router;
