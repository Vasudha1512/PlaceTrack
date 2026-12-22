import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { Loader2, ShieldAlert } from 'lucide-react';

export const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="text-sm font-medium">Verifying authentication session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Route to appropriate login portal based on target path
    const loginTarget = location.pathname.startsWith('/admin')
      ? '/login/admin'
      : location.pathname.startsWith('/recruiter')
      ? '/login/recruiter'
      : '/login/student';
    return <Navigate to={loginTarget} state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Redirect unauthorized roles away to their respective dashboard
    const userDashboard = user.role === 'admin'
      ? '/admin/dashboard'
      : user.role === 'recruiter'
      ? '/recruiter/dashboard'
      : '/student/dashboard';
    return <Navigate to={userDashboard} replace />;
  }

  return children;
};

export default ProtectedRoute;
