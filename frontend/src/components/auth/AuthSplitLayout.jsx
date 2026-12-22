import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

/**
 * Modern Split-Screen Authentication Layout
 * Left Panel: Clean illustration-focused branding with concise heading and tagline.
 * Right Panel: Accessible, centered SaaS form container with permanent Light Mode styling.
 */
const AuthSplitLayout = ({
  roleBadge = 'Student Portal',
  roleIcon: RoleIcon = ShieldCheck,
  heading = 'Build Your Career Future',
  tagline = 'Discover top campus placement drives, apply seamlessly, and launch your career journey.',
  illustration: Illustration = null,
  title = 'Sign In',
  subtitle = 'Enter your credentials to continue',
  serverError = '',
  maxWidth = 'max-w-md',
  children
}) => {
  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-white font-sans text-slate-800 antialiased">
      {/* ------------------------------------------------------------- */}
      {/* LEFT PANEL: Clean, Illustration-Focused Branding & Career Visual */}
      {/* ------------------------------------------------------------- */}
      <div className="w-full lg:w-[42%] xl:w-[40%] bg-gradient-to-b from-[#142B4A] via-[#10243E] to-[#0A1628] text-white flex flex-col justify-between p-5 sm:p-8 lg:p-12 relative overflow-hidden flex-shrink-0">
        {/* Subtle Decorative Ambient Lighting */}
        <div
          className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-blue-500/15 blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-teal-500/10 blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        {/* Top Bar: Brand Logo & Back-to-Home */}
        <div className="relative z-10 flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-2.5 sm:gap-3 group outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-xl p-1 -ml-1 transition"
          >
            <div className="p-2 sm:p-2.5 bg-blue-600 text-white rounded-xl shadow-lg shadow-blue-500/25 group-hover:scale-105 transition-transform duration-200 flex items-center justify-center">
              <RoleIcon className="w-4 h-4 sm:w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-lg sm:text-xl font-extrabold text-white tracking-tight">PlaceTrack</span>
                <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-blue-300 bg-blue-900/80 px-2 py-0.5 rounded-full border border-blue-500/30">
                  {roleBadge}
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-slate-400 font-medium">Campus Placement Management</p>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition py-1.5 px-2.5 sm:px-3 rounded-lg hover:bg-white/10"
            title="Return to public home page"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Back to home</span>
          </Link>
        </div>

        {/* Middle Section: Prominent Heading, Short Tagline & Hero Illustration */}
        <div className="relative z-10 my-3 sm:my-6 lg:my-auto flex flex-col items-center lg:items-start text-center lg:text-left">
          <h1 className="text-xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight leading-tight">
            {heading}
          </h1>
          <p className="mt-1.5 sm:mt-2.5 text-xs sm:text-sm text-blue-100/80 leading-relaxed max-w-sm">
            {tagline}
          </p>

          {/* High-Quality Career / Recruitment Illustration (compact on mobile, spacious on tablet/desktop) */}
          {Illustration && (
            <div className="w-full flex items-center justify-center my-2.5 sm:my-5 lg:my-8 transition-transform duration-300 hover:scale-[1.02]">
              <div className="w-full max-w-[190px] sm:max-w-[320px] lg:max-w-[390px] drop-shadow-xl">
                <Illustration className="w-full h-auto" />
              </div>
            </div>
          )}
        </div>

        {/* Bottom Footer: Minimalist Platform Verification (desktop column footer) */}
        <div className="relative z-10 pt-4 border-t border-white/10 hidden lg:flex items-center justify-between text-[11px] text-slate-400">
          <span>© {new Date().getFullYear()} PlaceTrack</span>
          <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Institutional Placement Platform
          </span>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* RIGHT PANEL: Crisp White Form Panel                           */}
      {/* ------------------------------------------------------------- */}
      <div className="w-full lg:w-[58%] xl:w-[60%] flex flex-col justify-center items-center p-5 sm:p-8 lg:p-12 xl:p-16 bg-white overflow-y-auto">
        <div className={`w-full ${maxWidth} mx-auto my-auto py-4`}>
          {/* Form Header */}
          <div className="mb-6">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1.5 text-xs sm:text-sm text-slate-500 font-medium">
                {subtitle}
              </p>
            )}
          </div>

          {/* Server Error Alert Banner */}
          {serverError && (
            <div
              className="mb-5 p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3 text-rose-800 text-xs shadow-xs animate-in fade-in duration-200"
              role="alert"
            >
              <div className="w-2 h-2 rounded-full bg-rose-500 mt-1 flex-shrink-0" />
              <div className="leading-relaxed flex-1 font-medium">{serverError}</div>
            </div>
          )}

          {/* Form Content */}
          {children}
        </div>
      </div>
    </div>
  );
};

export default AuthSplitLayout;
