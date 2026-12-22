import React from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import { 
  ShieldCheck, 
  LayoutDashboard, 
  GraduationCap, 
  Building2, 
  Briefcase, 
  FileCheck2, 
  BarChart3, 
  Settings as SettingsIcon,
  ShieldAlert
} from 'lucide-react';
import { PortalLayout } from '../components/navigation';

const AdminLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login/admin', { replace: true });
  };

  const navItems = [
    { label: 'TPO Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Student Directory', path: '/admin/students', icon: GraduationCap },
    { label: 'Company Partners', path: '/admin/companies', icon: Building2 },
    { label: 'Placement Drives', path: '/admin/drives', icon: Briefcase },
    { label: 'Applications', path: '/admin/applications', icon: FileCheck2 },
    { label: 'Reports & Analytics', path: '/admin/reports', icon: BarChart3 },
    { label: 'System Settings', path: '/admin/settings', icon: SettingsIcon },
  ];

  const brand = {
    title: 'PlaceTrack',
    subtitle: 'TPO Administration',
    mobileTitle: 'PlaceTrack TPO',
    homePath: '/admin/dashboard',
    icon: ShieldCheck
  };

  const adminName = user?.displayName || 'TPO Administrator';
  const userInitial = adminName ? adminName[0].toUpperCase() : user?.email ? user.email[0].toUpperCase() : 'A';

  const userCard = (
    <div className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs space-y-2">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-blue-600 text-white font-extrabold text-xs flex items-center justify-center flex-shrink-0">
          {userInitial}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-900 truncate">
            {adminName}
          </p>
          <p className="text-[11px] text-slate-500 truncate">
            {user?.email || 'admin@placetrack.edu'}
          </p>
        </div>
      </div>
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Access Authority
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200 text-[10px]">
          <ShieldCheck className="w-3 h-3 text-blue-600" />
          Master TPO
        </span>
      </div>
    </div>
  );

  return (
    <PortalLayout
      brand={brand}
      userCard={userCard}
      navItems={navItems}
      onLogout={handleLogout}
      logoutLabel="Sign Out Session"
      desktopTitle="TPO Placement Administration"
      desktopSubtitle="Campus Recruitment System Management"
      userBadge={
        <span className="inline-flex items-center gap-1 font-semibold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 text-xs shadow-2xs">
          <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
          TPO Authority
        </span>
      }
      userInfoText={user?.email}
      contentClassName="p-4 sm:p-6 lg:p-8 overflow-y-auto min-w-0"
    />
  );
};

export default AdminLayout;
