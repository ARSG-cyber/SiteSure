import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { validateBody } from '../../common/middleware/validate.js';
import { uploadImageMiddleware } from '../storage/storage.service.js';
import { defectController } from './defect.controller.js';
import {
  assignDefectSchema,
  cancelDefectSchema,
  createDefectCommentSchema,
  createDefectSchema,
  optionalCommentSchema,
  rejectDefectSchema,
  updateDefectSchema,
} from './defect.validation.js';

const router = Router();
router.use(authenticate);

router.get('/', defectController.list);
router.post(
  '/',
  uploadImageMiddleware.array('photos', 10),
  validateBody(createDefectSchema),
  defectController.create
);
router.get('/:id', defectController.getById);
router.patch('/:id', validateBody(updateDefectSchema), defectController.update);
router.delete('/:id', defectController.remove);

router.post('/:id/assign', validateBody(assignDefectSchema), defectController.assign);
router.post('/:id/start', validateBody(optionalCommentSchema), defectController.start);
router.post(
  '/:id/submit-for-verification',
  uploadImageMiddleware.array('photos', 10),
  validateBody(optionalCommentSchema),
  defectController.submitForVerification
);
router.post('/:id/verify', validateBody(optionalCommentSchema), defectController.verify);
router.post('/:id/reject', validateBody(rejectDefectSchema), defectController.reject);
router.post('/:id/close', validateBody(optionalCommentSchema), defectController.close);
router.post('/:id/cancel', validateBody(cancelDefectSchema), defectController.cancel);

router.get('/:id/history', defectController.history);
router.get('/:id/comments', defectController.getComments);
router.post(
  '/:id/comments',
  uploadImageMiddleware.single('attachment'),
  validateBody(createDefectCommentSchema),
  defectController.addComment
);
router.post(
  '/:id/evidence',
  uploadImageMiddleware.array('photos', 10),
  defectController.uploadEvidence
);

export default router;
