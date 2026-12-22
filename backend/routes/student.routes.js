import { Router } from 'express';
import {
  getStudentProfile,
  updateStudentProfile,
  updateResumeUrl,
  getStudentEligibility,
  getStudentDashboardAnalytics,
  getStudentsDirectory,
  getStudentById,
  getStudentApplications
} from '../controllers/student.controller.js';
import { generateMyResume } from '../controllers/resume.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';

const router = Router();

// Student-specific profile routes
router.get('/me', protect, authorize('student'), getStudentProfile);
router.put('/me', protect, authorize('student'), updateStudentProfile);
router.patch('/me/resume', protect, authorize('student'), updateResumeUrl);
router.post('/me/resume/generate', protect, authorize('student'), generateMyResume);
router.get('/me/eligibility/:driveId', protect, authorize('student'), getStudentEligibility);
router.get('/me/analytics', protect, authorize('student'), getStudentDashboardAnalytics);

// Admin-only directory and student inspection routes
router.get('/', protect, authorize('admin'), getStudentsDirectory);
router.get('/:id', protect, authorize('admin'), getStudentById);
router.get('/:id/applications', protect, authorize('admin'), getStudentApplications);

export default router;
