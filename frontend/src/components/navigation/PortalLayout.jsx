import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import PortalSidebar from './PortalSidebar';
import PortalMobileDrawer from './PortalMobileDrawer';
import PortalHeader from './PortalHeader';

/**
 * Shared Unified Portal Layout Foundation
 * Combines fixed desktop sidebar, responsive mobile drawer, contextual header,
 * and scrollable main content viewport.
 */
const PortalLayout = ({
  brand = { title: 'PlaceTrack', subtitle: '', homePath: '/', icon: null },
  userCard = null,
  navItems = [],
  onLogout = () => {},
  logoutLabel = 'Sign Out',
  desktopTitle = 'Portal',
  desktopSubtitle = 'PlaceTrack Campus Recruitment System',
  userBadge = null,
  userInfoText = '',
  showDesktopHeader = true,
  contentClassName = 'p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto',
  children = null
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans text-slate-800 transition-colors">
      {/* Shared Desktop Sidebar (>= lg) */}
      <PortalSidebar
        brand={brand}
        userCard={userCard}
        navItems={navItems}
        onLogout={onLogout}
        logoutLabel={logoutLabel}
      />

      {/* Shared Responsive Mobile Drawer (< lg) */}
      <PortalMobileDrawer
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        brand={brand}
        userCard={userCard}
        navItems={navItems}
        onLogout={onLogout}
        logoutLabel={logoutLabel}
      />

      {/* Main Viewport Container */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Contextual & Mobile Header */}
        <PortalHeader
          brand={brand}
          desktopTitle={desktopTitle}
          desktopSubtitle={desktopSubtitle}
          userBadge={userBadge}
          userInfoText={userInfoText}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onLogout={onLogout}
          showDesktopHeader={showDesktopHeader}
        />

        {/* Scrollable Main Content Viewport */}
        <main className={`flex-1 overflow-y-auto ${contentClassName}`}>
          {children || <Outlet />}
        </main>
      </div>
    </div>
  );
};

export default PortalLayout;
