import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { LogOut } from 'lucide-react';

/**
 * Shared Desktop Navigation Sidebar
 * Fixed left navigation with Medium Blue (#3268B2) surface, crisp white (#FFFFFF) ink,
 * light-blue (#DBEAFE) rounded active navigation with #1D4ED8 accents, accessible focus states,
 * and hidden scrollbars while maintaining full scrollability.
 */
const PortalSidebar = ({
  brand = { title: 'PlaceTrack', subtitle: '', homePath: '/', icon: null },
  userCard = null,
  navItems = [],
  onLogout = () => {},
  logoutLabel = 'Sign Out'
}) => {
  const BrandIcon = brand.icon;

  return (
    <aside
      className="hidden lg:flex lg:flex-col w-64 h-screen sticky top-0 left-0 flex-shrink-0 z-30 border-r border-white/15 select-none bg-[#3268B2] text-white"
      aria-label="Sidebar Navigation"
    >
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/15 bg-[#3268B2] flex-shrink-0">
        <Link
          to={brand.homePath}
          className="flex items-center gap-2 min-w-0 font-bold text-lg text-white tracking-tight outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-lg py-1 px-1 transition"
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
      </div>

      {/* User Information Card */}
      {userCard && (
        <div className="px-4 py-3 border-b border-white/15 bg-[#3268B2] flex-shrink-0">
          {userCard}
        </div>
      )}

      {/* Navigation Items - Scrollable without visible scrollbar */}
      <nav
        className="flex-1 px-3 py-4 space-y-1 overflow-y-auto no-scrollbar"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        aria-label="Portal Navigation Links"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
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

      {/* Footer Controls: Sign Out */}
      <div className="p-3 border-t border-white/15 bg-[#3268B2] flex-shrink-0">
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15 rounded-xl transition cursor-pointer outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          <LogOut className="w-4 h-4 text-white" />
          <span>{logoutLabel}</span>
        </button>
      </div>
    </aside>
  );
};

export default PortalSidebar;
