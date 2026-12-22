import { Router } from 'express';
import { 
  createDrive, 
  getDrives, 
  getDriveById, 
  updateDrive, 
  updateDriveStatus,
  submitDriveForApproval,
  reviewDriveApproval,
  deleteDrive 
} from '../controllers/drive.controller.js';
import { getDriveApplications } from '../controllers/application.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { optionalProtect } from '../middleware/optionalAuth.middleware.js';

const router = Router();

// Public / Optional Auth (Students see active + approved only; forced in controller)
router.get('/', optionalProtect, getDrives);
router.get('/:id', optionalProtect, getDriveById);

// Drive applicants (Drive-owning recruiter or Admin)
router.get('/:driveId/applications', protect, authorize('recruiter', 'admin'), getDriveApplications);

// Verified Recruiter or Admin only
router.post('/', protect, authorize('recruiter', 'admin'), createDrive);
router.put('/:id', protect, authorize('recruiter', 'admin'), updateDrive);
router.patch('/:id/submit', protect, authorize('recruiter'), submitDriveForApproval);
router.patch('/:id/approval', protect, authorize('admin'), reviewDriveApproval);
router.patch('/:id/status', protect, authorize('recruiter', 'admin'), updateDriveStatus);
router.delete('/:id', protect, authorize('recruiter', 'admin'), deleteDrive);

export default router;

