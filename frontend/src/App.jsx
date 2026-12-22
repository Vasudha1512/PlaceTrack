import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import LoadingFallback from './components/LoadingFallback';

// Layouts (Loaded synchronously for immediate structural rendering)
import MainLayout from './layouts/MainLayout';
import StudentLayout from './layouts/StudentLayout';
import RecruiterLayout from './layouts/RecruiterLayout';
import AdminLayout from './layouts/AdminLayout';

// Public & Auth Pages (Lazy-loaded chunks)
const Home = lazy(() => import('./pages/Home'));
const NotFound = lazy(() => import('./pages/NotFound'));
const StudentLogin = lazy(() => import('./pages/auth/StudentLogin'));
const StudentRegister = lazy(() => import('./pages/auth/StudentRegister'));
const RecruiterLogin = lazy(() => import('./pages/auth/RecruiterLogin'));
const RecruiterRegister = lazy(() => import('./pages/auth/RecruiterRegister'));
const AdminLogin = lazy(() => import('./pages/auth/AdminLogin'));
const VerifyEmail = lazy(() => import('./pages/auth/VerifyEmail'));
const ResendVerification = lazy(() => import('./pages/auth/ResendVerification'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));

// Student Portal Pages (Lazy-loaded chunks)
const Dashboard = lazy(() => import('./pages/student/Dashboard'));
const Profile = lazy(() => import('./pages/student/Profile'));
const Opportunities = lazy(() => import('./pages/student/Opportunities'));
const Applications = lazy(() => import('./pages/student/Applications'));
const Resume = lazy(() => import('./pages/student/Resume'));
const Settings = lazy(() => import('./pages/student/Settings'));

// Recruiter Portal Pages (Lazy-loaded chunks)
const RecruiterDashboard = lazy(() => import('./pages/recruiter/Dashboard'));
const CompanyProfile = lazy(() => import('./pages/recruiter/CompanyProfile'));
const PlacementDrives = lazy(() => import('./pages/recruiter/PlacementDrives'));
const Applicants = lazy(() => import('./pages/recruiter/Applicants'));
const RecruiterSettings = lazy(() => import('./pages/recruiter/Settings'));

// Admin / TPO Portal Pages (Lazy-loaded chunks)
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminStudents = lazy(() => import('./pages/admin/Students'));
const AdminCompanies = lazy(() => import('./pages/admin/Companies'));
const AdminPlacementDrives = lazy(() => import('./pages/admin/PlacementDrives'));
const AdminApplications = lazy(() => import('./pages/admin/Applications'));
const AdminReports = lazy(() => import('./pages/admin/Reports'));
const AdminSettings = lazy(() => import('./pages/admin/Settings'));

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
            {/* Public Routes */}
            <Route path="/" element={<MainLayout />}>
              <Route index element={<Home />} />
              <Route path="login" element={<Navigate to="/login/student" replace />} />
              <Route path="login/student" element={<StudentLogin />} />
              <Route path="register/student" element={<StudentRegister />} />
              <Route path="login/recruiter" element={<RecruiterLogin />} />
              <Route path="register/recruiter" element={<RecruiterRegister />} />
              <Route path="login/admin" element={<AdminLogin />} />
              <Route path="verify-email" element={<VerifyEmail />} />
              <Route path="resend-verification" element={<ResendVerification />} />
              <Route path="forgot-password" element={<ForgotPassword />} />
              <Route path="reset-password" element={<ResetPassword />} />
              <Route path="*" element={<NotFound />} />
            </Route>

            {/* Protected Student Portal Routes */}
            <Route
              path="/student"
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <StudentLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/student/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="profile" element={<Profile />} />
              <Route path="opportunities" element={<Opportunities />} />
              <Route path="applications" element={<Applications />} />
              <Route path="resume" element={<Resume />} />
              <Route path="settings" element={<Settings />} />
            </Route>

            {/* Protected Recruiter Portal Routes */}
            <Route
              path="/recruiter"
              element={
                <ProtectedRoute allowedRoles={['recruiter']}>
                  <RecruiterLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/recruiter/dashboard" replace />} />
              <Route path="dashboard" element={<RecruiterDashboard />} />
              <Route path="company" element={<CompanyProfile />} />
              <Route path="drives" element={<PlacementDrives />} />
              <Route path="applicants" element={<Applicants />} />
              <Route path="settings" element={<RecruiterSettings />} />
            </Route>

            {/* Protected TPO / Admin Portal Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="students" element={<AdminStudents />} />
              <Route path="companies" element={<AdminCompanies />} />
              <Route path="drives" element={<AdminPlacementDrives />} />
              <Route path="applications" element={<AdminApplications />} />
              <Route path="reports" element={<AdminReports />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
