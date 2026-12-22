import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import companyService from '../services/company.service';
import {
  Building2,
  LayoutDashboard,
  Briefcase,
  Users,
  Settings as SettingsIcon,
  ShieldCheck,
  Clock,
  AlertCircle
} from 'lucide-react';
import { PortalLayout } from '../components/navigation';

const RecruiterLayout = () => {
  const { user, logout } = useAuth();
  const [company, setCompany] = useState(null);
  const navigate = useNavigate();

  // Load recruiter's company profile to get live verification status
  useEffect(() => {
    let isMounted = true;
    const loadCompany = async () => {
      try {
        const res = await companyService.getMyCompany();
        if (isMounted) {
          if (res?.success && res.data) {
            setCompany(res.data);
          } else {
            setCompany(null);
          }
        }
      } catch (err) {
        console.error('Failed to load recruiter company:', err);
        if (isMounted) setCompany(null);
      }
    };
    loadCompany();

    const handleCompanyUpdated = (e) => {
      if (e?.detail) {
        setCompany(e.detail);
      } else {
        loadCompany();
      }
    };
    window.addEventListener('company-profile-updated', handleCompanyUpdated);

    return () => {
      isMounted = false;
      window.removeEventListener('company-profile-updated', handleCompanyUpdated);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login/recruiter', { replace: true });
  };

  const navItems = [
    { label: 'Dashboard', path: '/recruiter/dashboard', icon: LayoutDashboard },
    { label: 'Company Profile', path: '/recruiter/company', icon: Building2 },
    { label: 'Placement Drives', path: '/recruiter/drives', icon: Briefcase },
    { label: 'Applicants', path: '/recruiter/applicants', icon: Users },
    { label: 'Settings', path: '/recruiter/settings', icon: SettingsIcon },
  ];

  // The Company document is the single source of truth for company verification.
  // When no Company document exists, the status is strictly 'not_submitted'.
  const verificationStatus = company ? (company.verificationStatus || 'pending') : 'not_submitted';

  const getVerificationBadge = () => {
    switch (verificationStatus) {
      case 'verified':
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 text-[10px]">
            <ShieldCheck className="w-3 h-3 text-emerald-600" />
            Verified Partner
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200 text-[10px]">
            <AlertCircle className="w-3 h-3 text-rose-600" />
            Rejected by TPO
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 text-[10px]">
            <Clock className="w-3 h-3 text-amber-600" />
            Pending TPO Review
          </span>
        );
      case 'not_submitted':
      default:
        return (
          <span className="inline-flex items-center gap-1 font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 text-[10px]">
            <AlertCircle className="w-3 h-3 text-amber-600" />
            Complete Company Setup
          </span>
        );
    }
  };

  const brand = {
    title: 'PlaceTrack',
    subtitle: 'Recruiter',
    mobileTitle: 'PlaceTrack Recruiter',
    homePath: '/recruiter/dashboard',
    icon: Building2
  };

  const userCard = (
    <div className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-slate-800 text-white font-bold text-xs flex items-center justify-center flex-shrink-0">
          {company?.companyName ? company.companyName[0].toUpperCase() : user?.email ? user.email[0].toUpperCase() : 'R'}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-900 truncate">
            {company?.companyName || user?.recruiterProfile?.companyName || 'Corporate Partner'}
          </p>
          <p className="text-[11px] text-slate-500 truncate">
            {user?.displayName || user?.recruiterProfile?.fullName || user?.email}
          </p>
        </div>
      </div>
      <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between">
        {getVerificationBadge()}
      </div>
    </div>
  );

  return (
    <PortalLayout
      brand={brand}
      userCard={userCard}
      navItems={navItems}
      onLogout={handleLogout}
      logoutLabel="Sign Out"
      desktopTitle="Recruiter Portal"
      desktopSubtitle={company?.companyName || 'Corporate Placement Management'}
      userBadge={getVerificationBadge()}
      userInfoText={company?.companyName || user?.email}
      contentClassName="p-4 sm:p-6 lg:p-8 overflow-y-auto min-w-0"
    />
  );
};

export default RecruiterLayout;
