import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { validateBody } from '../../common/middleware/validate.js';
import { uploadImageMiddleware } from '../storage/storage.service.js';
import { inspectionController } from './inspection.controller.js';
import {
  convertFindingSchema,
  createFindingSchema,
  createInspectionSchema,
  updateInspectionSchema,
} from './inspection.validation.js';

const router = Router();
router.use(authenticate);

router.get('/', inspectionController.list);
router.post(
  '/',
  uploadImageMiddleware.array('photos', 10),
  validateBody(createInspectionSchema),
  inspectionController.create
);
router.get('/:id', inspectionController.getById);
router.patch('/:id', validateBody(updateInspectionSchema), inspectionController.update);
router.post('/:id/complete', inspectionController.complete);
router.post(
  '/:id/findings',
  uploadImageMiddleware.array('photos', 5),
  validateBody(createFindingSchema),
  inspectionController.addFinding
);
router.post(
  '/findings/:id/convert-to-defect',
  validateBody(convertFindingSchema),
  inspectionController.convertFinding
);

export default router;
