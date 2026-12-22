import { Router } from 'express';
import { 
  createCompany, 
  getCompanies, 
  getCompanyById, 
  getMyCompany,
  getRecruiterDashboardAnalytics,
  updateCompany, 
  verifyCompany 
} from '../controllers/company.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { optionalProtect } from '../middleware/optionalAuth.middleware.js';

const router = Router();

// Recruiter own company profile & scoped analytics
router.get('/me', protect, authorize('recruiter'), getMyCompany);
router.get('/me/analytics', protect, authorize('recruiter'), getRecruiterDashboardAnalytics);

// Public / Optional Auth routes
router.get('/', optionalProtect, getCompanies);
router.get('/:id', optionalProtect, getCompanyById);

// Recruiter-only creation
router.post('/', protect, authorize('recruiter'), createCompany);

// Recruiter (Owner) or Admin updates
router.put('/:id', protect, authorize('recruiter', 'admin'), updateCompany);

// Admin-only verification
router.patch('/:id/verification', protect, authorize('admin'), verifyCompany);

export default router;
