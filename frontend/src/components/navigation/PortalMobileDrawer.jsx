import React, { useEffect } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { X, LogOut } from 'lucide-react';

/**
 * Shared Responsive Mobile Navigation Drawer
 * Accessible slide-out navigation with backdrop, keyboard escape handling,
 * auto-close on navigation, and body scroll lock.
 */
const PortalMobileDrawer = ({
  isOpen = false,
  onClose = () => {},
  brand = { title: 'PlaceTrack', subtitle: '', homePath: '/', icon: null },
  userCard = null,
  navItems = [],
  onLogout = () => {},
  logoutLabel = 'Sign Out'
}) => {
  const BrandIcon = brand.icon;

  // Handle ESC key to close drawer
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Body scroll locking when drawer is open
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 lg:hidden flex"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile Navigation Menu"
    >
      {/* Semi-transparent Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity duration-300"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-out Drawer Panel */}
      <div className="relative flex flex-col w-72 max-w-[85vw] h-full bg-[#3268B2] text-white z-10 shadow-2xl border-r border-white/15 animate-in slide-in-from-left duration-300">
        {/* Header with Brand & Close Button */}
        <div className="h-16 px-4 flex items-center justify-between gap-2 border-b border-white/15 bg-[#3268B2]">
          <Link
            to={brand.homePath}
            onClick={onClose}
            className="flex-1 flex items-center gap-2 min-w-0 font-bold text-[15px] text-white tracking-tight outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-lg py-1 px-1 transition"
          >
            {BrandIcon && (
              <div className="p-1.5 bg-white text-[#1D4ED8] rounded-lg flex items-center justify-center flex-shrink-0 outline-none border-0">
                <BrandIcon className="w-5 h-5 text-[#1D4ED8]" />
              </div>
            )}
            <div className="flex items-center gap-1.5 min-w-0 leading-tight">
              <span className="font-extrabold tracking-tight text-white whitespace-nowrap">{brand.title}</span>
              {brand.subtitle && (
                <span className="text-[9px] font-bold uppercase tracking-normal text-white bg-white/15 px-1.5 py-0.5 rounded border border-white/25 leading-tight">
                  {brand.subtitle}
                </span>
              )}
            </div>
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="p-1.5 flex-shrink-0 text-white hover:bg-white/15 rounded-lg transition cursor-pointer outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        {/* User Card Slot */}
        {userCard && (
          <div className="px-4 py-3 border-b border-white/15 bg-[#3268B2]">
            {userCard}
          </div>
        )}

        {/* Navigation Items */}
        <nav
          className="flex-1 px-3 py-4 space-y-1 overflow-y-auto no-scrollbar"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          aria-label="Mobile Navigation Links"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) => `
                  group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs transition-all duration-150
                  outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80
                  ${isActive
                    ? 'bg-[#DBEAFE] text-[#1D4ED8] font-bold'
                    : 'text-white hover:bg-white/10 font-medium'
                  }
                `}
              >
                {({ isActive }) => (
                  <>
                    <Icon className={`w-4 h-4 flex-shrink-0 transition-colors ${isActive ? 'text-[#1D4ED8]' : 'text-white'}`} />
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer: Sign Out */}
        <div className="p-3 border-t border-white/15 bg-[#3268B2]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 rounded-xl transition cursor-pointer outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <LogOut className="w-4 h-4 text-white" />
            <span>{logoutLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default PortalMobileDrawer;
