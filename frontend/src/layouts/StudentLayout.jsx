import React from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { 
  GraduationCap, 
  LayoutDashboard, 
  User as UserIcon, 
  Briefcase, 
  FileText, 
  FileCheck, 
  Settings as SettingsIcon,
  ShieldCheck
} from 'lucide-react';
import { PortalLayout } from '../components/navigation';

const StudentLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login/student', { replace: true });
  };

  const navItems = [
    { label: 'Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
    { label: 'My Profile', path: '/student/profile', icon: UserIcon },
    { label: 'Placement Opportunities', path: '/student/opportunities', icon: Briefcase },
    { label: 'My Applications', path: '/student/applications', icon: FileCheck },
    { label: 'Resume', path: '/student/resume', icon: FileText },
    { label: 'Settings', path: '/student/settings', icon: SettingsIcon },
  ];

  const brand = {
    title: 'PlaceTrack',
    subtitle: '',
    mobileTitle: 'PlaceTrack',
    homePath: '/student/dashboard',
    icon: GraduationCap
  };

  const userCard = (
    <div className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center flex-shrink-0">
          {user?.studentProfile?.fullName ? user.studentProfile.fullName[0].toUpperCase() : 'S'}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-900 truncate">
            {user?.studentProfile?.fullName || 'Student'}
          </p>
          <p className="text-[11px] text-slate-500 truncate">
            {user?.studentProfile?.rollNumber || user?.email}
          </p>
        </div>
      </div>
      <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 text-[10px]">
          <ShieldCheck className="w-3 h-3 text-emerald-600" />
          Verified Student
        </span>
      </div>
    </div>
  );

  const departmentBadge = (
    <span className="text-xs text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md font-mono">
      {user?.studentProfile?.department || 'Engineering'}
    </span>
  );

  return (
    <PortalLayout
      brand={brand}
      userCard={userCard}
      navItems={navItems}
      onLogout={handleLogout}
      logoutLabel="Sign Out"
      desktopTitle="Student Placement Portal"
      desktopSubtitle="PlaceTrack Campus Recruitment System"
      userBadge={departmentBadge}
      userInfoText={user?.studentProfile?.rollNumber || user?.email}
      contentClassName="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto"
    />
  );
};

export default StudentLayout;
