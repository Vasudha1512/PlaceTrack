import React from 'react';
import { Menu, LogOut } from 'lucide-react';
import NotificationBell from './NotificationBell';

/**
 * Shared Portal Header
 * Provides both the compact mobile header with accessible hamburger button
 * and the desktop contextual topbar with user status.
 */
const PortalHeader = ({
  brand = { title: 'PlaceTrack', subtitle: '', homePath: '/', icon: null },
  desktopTitle = 'Portal',
  desktopSubtitle = 'PlaceTrack Campus Recruitment System',
  userBadge = null,
  userInfoText = '',
  onOpenMobileMenu = () => {},
  onLogout = null,
  showDesktopHeader = true
}) => {
  const BrandIcon = brand.icon;

  return (
    <>
      {/* Mobile Top Header Bar (< lg) */}
      <header className="lg:hidden h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between text-slate-800 flex-shrink-0 sticky top-0 z-20 transition-colors">
        {/* Left: Hamburger Button followed by Brand */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open Navigation Menu"
            className="p-1.5 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
            {BrandIcon && (
              <div className="p-1 bg-blue-600 text-white rounded-md flex items-center justify-center outline-none border-0">
                <BrandIcon className="w-4 h-4 text-white" />
              </div>
            )}
            <div className="flex items-center gap-1.5">
              {brand.mobileTitle ? (
                <span>{brand.mobileTitle}</span>
              ) : (
                <>
                  <span>{brand.title}</span>{' '}
                  {brand.subtitle && (
                    <span className="text-xs font-semibold text-blue-600">
                      {brand.subtitle}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Notifications & quick actions (user info) */}
        <div className="flex items-center gap-2">
          {userInfoText && (
            <span className="text-xs text-slate-500 truncate max-w-[130px] hidden sm:inline">
              {userInfoText}
            </span>
          )}
          <NotificationBell />
        </div>
      </header>

      {/* Desktop Contextual Topbar (>= lg) */}
      {showDesktopHeader && (
        <header className="hidden lg:flex h-16 bg-white border-b border-slate-200 px-8 items-center justify-between sticky top-0 z-20 transition-colors">
          <div>
            <h1 className="text-sm font-bold text-slate-800">{desktopTitle}</h1>
            {desktopSubtitle && (
              <p className="text-xs text-slate-500">{desktopSubtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-3.5">
            <NotificationBell />

            {userBadge && (
              <>
                <div className="h-5 w-px bg-slate-200" />
                <div>{userBadge}</div>
              </>
            )}

            {onLogout && (
              <>
                {userBadge && <div className="h-5 w-px bg-slate-200" />}
                <button
                  type="button"
                  onClick={onLogout}
                  className="text-xs font-medium text-slate-600 hover:text-rose-600 transition flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-slate-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              </>
            )}
          </div>
        </header>
      )}
    </>
  );
};

export default PortalHeader;
