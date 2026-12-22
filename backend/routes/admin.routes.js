import { Router } from 'express';
import {
  getDashboardAnalytics,
  getReportsAnalytics,
  getInstitutionApplications,
  updateUserStatus
} from '../controllers/admin.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';

const router = Router();

// Apply authentication & admin authorization to all admin routes
router.use(protect);
router.use(authorize('admin'));

// Admin Dashboard Analytics
router.get('/dashboard', getDashboardAnalytics);

// Admin Analytical Reports
router.get('/reports', getReportsAnalytics);

// Institution-wide Applications Monitoring
router.get('/applications', getInstitutionApplications);

// Account Activation / Deactivation
router.patch('/users/:id/status', updateUserStatus);

export default router;
