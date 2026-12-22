import { Router } from 'express';
import { getStudentResumePdf } from '../controllers/resume.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';

const router = Router();

router.get(
  '/student/:studentId',
  protect,
  authorize('student', 'recruiter', 'admin'),
  getStudentResumePdf
);

export default router;
