import { Router } from 'express';
import {
  applyToDrive,
  getMyApplications,
  getRecruiterApplicants,
  getApplicationById,
  updateApplicationStatus
} from '../controllers/application.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';

const router = Router();

// Student routes
router.get('/me', protect, authorize('student'), getMyApplications);

// Recruiter company-wide applicants route (must precede /:id)
router.get('/recruiter', protect, authorize('recruiter'), getRecruiterApplicants);

router.post('/:driveId', protect, authorize('student'), applyToDrive);

// Application details route (Student owner, drive-owning recruiter, or Admin)
router.get('/:id', protect, getApplicationById);

// Status update route (Drive-owning recruiter or Admin)
router.patch('/:id/status', protect, authorize('recruiter', 'admin'), updateApplicationStatus);

export default router;
