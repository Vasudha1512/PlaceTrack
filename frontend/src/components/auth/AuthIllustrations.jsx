import React from 'react';

/**
 * Career & Placement Illustrations for Auth Split-Screen
 * Vector SVGs styled with the PlaceTrack palette (Navy #142B4A, Blue #2563EB, Teal #0D9488, Amber #F59E0B)
 * Purely decorative and conceptual — free of fictional personal records and invented metrics.
 */

export const StudentCareerIllustration = ({ className = 'w-full h-auto max-w-[360px]' }) => (
  <svg
    viewBox="0 0 420 320"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="Student Career Growth Illustration"
  >
    <defs>
      <linearGradient id="sc-glow" x1="210" y1="40" x2="210" y2="280" gradientUnits="userSpaceOnUse">
        <stop stopColor="#3B82F6" stopOpacity="0.25" />
        <stop offset="1" stopColor="#1D4ED8" stopOpacity="0.02" />
      </linearGradient>
      <linearGradient id="sc-path" x1="60" y1="240" x2="360" y2="80" gradientUnits="userSpaceOnUse">
        <stop stopColor="#0D9488" />
        <stop offset="0.5" stopColor="#2563EB" />
        <stop offset="1" stopColor="#60A5FA" />
      </linearGradient>
      <linearGradient id="sc-card1" x1="0" y1="0" x2="160" y2="100" gradientUnits="userSpaceOnUse">
        <stop stopColor="#1E3A8A" stopOpacity="0.9" />
        <stop offset="1" stopColor="#0F2449" stopOpacity="0.9" />
      </linearGradient>
      <linearGradient id="sc-cap" x1="160" y1="70" x2="260" y2="140" gradientUnits="userSpaceOnUse">
        <stop stopColor="#2563EB" />
        <stop offset="1" stopColor="#1D4ED8" />
      </linearGradient>
      <linearGradient id="sc-gold" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#FBBF24" />
        <stop offset="1" stopColor="#F59E0B" />
      </linearGradient>
      <filter id="sc-blur" x="140" y="20" width="140" height="140" filterUnits="userSpaceOnUse">
        <feGaussianBlur stdDeviation="20" />
      </filter>
    </defs>

    {/* Ambient Glow */}
    <circle cx="210" cy="150" r="120" fill="url(#sc-glow)" />
    <circle cx="210" cy="90" r="50" fill="#3B82F6" fillOpacity="0.3" filter="url(#sc-blur)" />

    {/* Curved Career Trajectory Line */}
    <path
      d="M 60 250 C 130 240, 170 190, 220 160 C 270 130, 310 90, 360 70"
      stroke="url(#sc-path)"
      strokeWidth="4"
      strokeLinecap="round"
      strokeDasharray="6 4"
    />

    {/* Step 1: Milestone Node */}
    <g transform="translate(90, 215)">
      <circle cx="16" cy="16" r="18" fill="#142B4A" stroke="#0D9488" strokeWidth="2.5" />
      <circle cx="16" cy="16" r="6" fill="#0D9488" />
      {/* Milestone label without percentages */}
      <rect x="-24" y="42" width="80" height="20" rx="10" fill="#0E2038" stroke="#1E3A8A" strokeWidth="1" />
      <text x="16" y="55" fill="#5EEAD4" fontSize="8.5" fontWeight="bold" textAnchor="middle" fontFamily="Inter, sans-serif">
        Academic Profile
      </text>
    </g>

    {/* Step 2: Milestone Node */}
    <g transform="translate(204, 144)">
      <circle cx="16" cy="16" r="16" fill="#142B4A" stroke="#2563EB" strokeWidth="2.5" />
      <circle cx="16" cy="16" r="5" fill="#38BDF8" />
    </g>

    {/* Step 3: Goal Milestone Node */}
    <g transform="translate(340, 52)">
      <circle cx="16" cy="16" r="22" fill="#1E3A8A" stroke="#60A5FA" strokeWidth="3" />
      <circle cx="16" cy="16" r="10" fill="#2563EB" />
      <path d="M 12 16 L 15 19 L 21 13" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </g>

    {/* Central Floating Graduation Cap */}
    <g transform="translate(150, 48)">
      {/* Mortarboard Diamond */}
      <polygon points="60,18 114,38 60,58 6,38" fill="url(#sc-cap)" stroke="#60A5FA" strokeWidth="1.5" />
      {/* Skull cap underneath */}
      <path d="M 32 48 L 32 68 C 32 78, 88 78, 88 68 L 88 48 Z" fill="#1E3A8A" stroke="#3B82F6" strokeWidth="1" />
      {/* Tassel */}
      <path d="M 60 38 Q 95 44 98 62" stroke="url(#sc-gold)" strokeWidth="2" strokeLinecap="round" fill="none" />
      <circle cx="98" cy="65" r="3" fill="#F59E0B" />
      <line x1="98" y1="68" x2="98" y2="76" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
      {/* Button on top */}
      <circle cx="60" cy="38" r="3.5" fill="#FBBF24" />
    </g>

    {/* Floating Left Card: Career Opportunities */}
    <g transform="translate(42, 115)">
      <rect width="134" height="66" rx="12" fill="url(#sc-card1)" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
      {/* Icon Badge */}
      <circle cx="26" cy="26" r="12" fill="#2563EB" />
      <path d="M 22 26 L 25 29 L 30 23" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <text x="46" y="24" fill="#FFFFFF" fontSize="10" fontWeight="bold" fontFamily="Inter, sans-serif">
        Career Pathway
      </text>
      <text x="46" y="36" fill="#93C5FD" fontSize="8" fontFamily="Inter, sans-serif">
        Campus Opportunities
      </text>
      {/* Decorative skeleton layout bars */}
      <rect x="14" y="47" width="64" height="6" rx="3" fill="#0B132B" />
      <rect x="82" y="47" width="38" height="6" rx="3" fill="#0D9488" />
    </g>

    {/* Floating Right Card: Placement Milestone */}
    <g transform="translate(248, 172)">
      <rect width="138" height="72" rx="12" fill="url(#sc-card1)" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
      <circle cx="28" cy="28" r="13" fill="#0D9488" />
      {/* Star / Award icon */}
      <path d="M 28 20 L 30 25 L 35 25 L 31 28 L 33 33 L 28 30 L 23 33 L 25 28 L 21 25 L 26 25 Z" fill="#FDE047" />
      <text x="48" y="25" fill="#FFFFFF" fontSize="10.5" fontWeight="bold" fontFamily="Inter, sans-serif">
        Placement Drive
      </text>
      <text x="48" y="37" fill="#A7F3D0" fontSize="8" fontFamily="Inter, sans-serif">
        Verified Selection
      </text>
      <rect x="14" y="52" width="110" height="12" rx="6" fill="#142B4A" />
      <text x="69" y="61" fill="#93C5FD" fontSize="7.5" fontWeight="600" textAnchor="middle" fontFamily="Inter, sans-serif">
        Institutional Governance
      </text>
    </g>

    {/* Subtle Sparkle Stars */}
    <g fill="#93C5FD">
      <path d="M 330 135 L 332 130 L 334 135 L 339 137 L 334 139 L 332 144 L 330 139 L 325 137 Z" opacity="0.8" />
      <path d="M 125 70 L 126 66 L 128 70 L 132 71 L 128 72 L 126 76 L 125 72 L 121 71 Z" opacity="0.6" />
      <path d="M 215 285 L 216 282 L 218 285 L 221 286 L 218 287 L 216 290 L 215 287 L 212 286 Z" opacity="0.7" />
    </g>
  </svg>
);

export const RecruiterTalentIllustration = ({ className = 'w-full h-auto max-w-[360px]' }) => (
  <svg
    viewBox="0 0 420 320"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="Corporate Recruitment Pipeline Illustration"
  >
    <defs>
      <linearGradient id="rc-glow" x1="210" y1="40" x2="210" y2="280" gradientUnits="userSpaceOnUse">
        <stop stopColor="#0D9488" stopOpacity="0.2" />
        <stop offset="1" stopColor="#2563EB" stopOpacity="0.04" />
      </linearGradient>
      <linearGradient id="rc-card" x1="0" y1="0" x2="180" y2="120" gradientUnits="userSpaceOnUse">
        <stop stopColor="#132B4F" stopOpacity="0.95" />
        <stop offset="1" stopColor="#0B1B36" stopOpacity="0.95" />
      </linearGradient>
      <linearGradient id="rc-accent" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#2563EB" />
        <stop offset="1" stopColor="#0D9488" />
      </linearGradient>
      <filter id="rc-blur" x="130" y="30" width="160" height="160" filterUnits="userSpaceOnUse">
        <feGaussianBlur stdDeviation="22" />
      </filter>
    </defs>

    {/* Ambient Glows */}
    <circle cx="210" cy="150" r="120" fill="url(#rc-glow)" />
    <circle cx="210" cy="110" r="50" fill="#0D9488" fillOpacity="0.25" filter="url(#rc-blur)" />

    {/* Central Corporate Talent Hub Platform */}
    <g transform="translate(130, 60)">
      {/* Hexagonal / Diamond Platform */}
      <polygon points="80,15 150,55 80,95 10,55" fill="#142B4A" stroke="#2563EB" strokeWidth="2" />
      <polygon points="80,25 138,58 80,90 22,58" fill="#1E3A8A" fillOpacity="0.4" />

      {/* Central Hub Icon (Building & Briefcase) */}
      <circle cx="80" cy="55" r="24" fill="url(#rc-accent)" />
      <path
        d="M 72 49 L 88 49 C 90 49, 91 50, 91 52 L 91 63 C 91 65, 90 66, 88 66 L 72 66 C 70 66, 69 65, 69 63 L 69 52 C 69 50, 70 49, 72 49 Z"
        fill="#FFFFFF"
      />
      <path d="M 76 49 L 76 46 C 76 44.5, 77.5 43, 79 43 L 81 43 C 82.5 43, 84 44.5, 84 46 L 84 49" stroke="#FFFFFF" strokeWidth="1.8" />
      <line x1="69" y1="56" x2="91" y2="56" stroke="#2563EB" strokeWidth="1.5" />
    </g>

    {/* Connecting Pipeline Beams */}
    <path d="M 120 180 Q 150 145 200 135" stroke="#38BDF8" strokeWidth="2" strokeDasharray="5 3" />
    <path d="M 300 185 Q 270 145 220 135" stroke="#34D399" strokeWidth="2" strokeDasharray="5 3" />

    {/* Top Left: Candidate Stream Card */}
    <g transform="translate(36, 68)">
      <rect width="138" height="66" rx="12" fill="url(#rc-card)" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
      {/* Avatar Icon */}
      <circle cx="26" cy="26" r="12" fill="#2563EB" />
      <circle cx="26" cy="23" r="5" fill="#FFFFFF" />
      <path d="M 19 32 C 19 29, 23 28, 26 28 C 29 28, 33 29, 33 32" stroke="#FFFFFF" strokeWidth="1.5" />
      <text x="46" y="24" fill="#FFFFFF" fontSize="10" fontWeight="bold" fontFamily="Inter, sans-serif">
        Candidate Stream
      </text>
      <text x="46" y="36" fill="#93C5FD" fontSize="8" fontFamily="Inter, sans-serif">
        Engineering & Science
      </text>
      {/* Conceptual Status Pills */}
      <rect x="14" y="47" width="54" height="12" rx="6" fill="#065F46" />
      <text x="41" y="56" fill="#6EE7B7" fontSize="7.5" fontWeight="bold" textAnchor="middle" fontFamily="Inter, sans-serif">
        Screening
      </text>
      <rect x="72" y="47" width="50" height="12" rx="6" fill="#1E3A8A" />
      <text x="97" y="56" fill="#93C5FD" fontSize="7.5" fontWeight="600" textAnchor="middle" fontFamily="Inter, sans-serif">
        Full Stack
      </text>
    </g>

    {/* Bottom Left: Scheduled Campus Drives */}
    <g transform="translate(48, 175)">
      <rect width="138" height="74" rx="12" fill="url(#rc-card)" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
      <circle cx="28" cy="28" r="12" fill="#0D9488" />
      <path d="M 23 28 L 27 32 L 34 24" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <text x="48" y="24" fill="#FFFFFF" fontSize="10.5" fontWeight="bold" fontFamily="Inter, sans-serif">
        Campus Drives
      </text>
      <text x="48" y="36" fill="#99F6E4" fontSize="8" fontFamily="Inter, sans-serif">
        Placement Pipeline
      </text>
      {/* Decorative active status bar */}
      <rect x="14" y="48" width="110" height="16" rx="8" fill="#0A1628" />
      <circle cx="24" cy="56" r="3.5" fill="#10B981" />
      <text x="34" y="59" fill="#E2E8F0" fontSize="8" fontWeight="600" fontFamily="Inter, sans-serif">
        Drive Workflow Active
      </text>
    </g>

    {/* Right Candidate Card: Verified Skills */}
    <g transform="translate(244, 155)">
      <rect width="140" height="78" rx="12" fill="url(#rc-card)" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
      <circle cx="28" cy="28" r="12" fill="#4F46E5" />
      <circle cx="28" cy="25" r="5" fill="#FFFFFF" />
      <path d="M 21 34 C 21 31, 25 30, 28 30 C 31 30, 35 31, 35 34" stroke="#FFFFFF" strokeWidth="1.5" />
      <text x="48" y="25" fill="#FFFFFF" fontSize="10.5" fontWeight="bold" fontFamily="Inter, sans-serif">
        Talent Roster
      </text>
      <text x="48" y="37" fill="#C7D2FE" fontSize="8" fontFamily="Inter, sans-serif">
        Verified Profiles
      </text>
      {/* Decorative discipline badges */}
      <g transform="translate(14, 50)">
        <rect width="36" height="16" rx="8" fill="#1E293B" />
        <text x="18" y="61" fill="#38BDF8" fontSize="7.5" fontWeight="bold" textAnchor="middle" fontFamily="Inter, sans-serif">Software</text>

        <rect x="40" width="32" height="16" rx="8" fill="#1E293B" />
        <text x="56" y="61" fill="#34D399" fontSize="7.5" fontWeight="bold" textAnchor="middle" fontFamily="Inter, sans-serif">Cloud</text>

        <rect x="76" width="48" height="16" rx="8" fill="#1E293B" />
        <text x="100" y="61" fill="#FBBF24" fontSize="7.5" fontWeight="bold" textAnchor="middle" fontFamily="Inter, sans-serif">Analytics</text>
      </g>
    </g>

    {/* Subtle Sparkle Stars */}
    <g fill="#5EEAD4">
      <path d="M 335 85 L 337 80 L 339 85 L 344 87 L 339 89 L 337 94 L 335 89 L 330 87 Z" opacity="0.8" />
      <path d="M 195 240 L 196 236 L 198 240 L 202 241 L 198 242 L 196 246 L 195 242 L 191 241 Z" opacity="0.6" />
    </g>
  </svg>
);

export const AdminGovernanceIllustration = ({ className = 'w-full h-auto max-w-[360px]' }) => (
  <svg
    viewBox="0 0 420 320"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="Institutional Placement Governance Illustration"
  >
    <defs>
      <linearGradient id="ag-glow" x1="210" y1="40" x2="210" y2="280" gradientUnits="userSpaceOnUse">
        <stop stopColor="#2563EB" stopOpacity="0.25" />
        <stop offset="1" stopColor="#0E2038" stopOpacity="0.03" />
      </linearGradient>
      <linearGradient id="ag-card" x1="0" y1="0" x2="160" y2="100" gradientUnits="userSpaceOnUse">
        <stop stopColor="#122746" stopOpacity="0.95" />
        <stop offset="1" stopColor="#0B172B" stopOpacity="0.95" />
      </linearGradient>
      <linearGradient id="ag-shield" x1="30" y1="20" x2="110" y2="120" gradientUnits="userSpaceOnUse">
        <stop stopColor="#2563EB" />
        <stop offset="1" stopColor="#1E3A8A" />
      </linearGradient>
      <linearGradient id="ag-gold" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#FBBF24" />
        <stop offset="1" stopColor="#F59E0B" />
      </linearGradient>
      <filter id="ag-blur" x="140" y="30" width="140" height="140" filterUnits="userSpaceOnUse">
        <feGaussianBlur stdDeviation="24" />
      </filter>
    </defs>

    {/* Ambient Glows */}
    <circle cx="210" cy="150" r="120" fill="url(#ag-glow)" />
    <circle cx="210" cy="100" r="50" fill="#3B82F6" fillOpacity="0.3" filter="url(#ag-blur)" />

    {/* Central Institutional Shield of Governance */}
    <g transform="translate(160, 48)">
      {/* Outer Shield Border */}
      <path
        d="M 50 10 L 88 24 C 88 64, 76 96, 50 110 C 24 96, 12 64, 12 24 Z"
        fill="url(#ag-shield)"
        stroke="#60A5FA"
        strokeWidth="2.5"
      />
      {/* Inner Inset Shield */}
      <path
        d="M 50 18 L 80 29 C 80 62, 70 88, 50 100 C 30 88, 20 62, 20 29 Z"
        fill="#0F213A"
        stroke="rgba(255,255,255,0.15)"
        strokeWidth="1"
      />
      {/* Institutional Columns / Building in Shield */}
      <g transform="translate(34, 40)" fill="#93C5FD">
        <rect x="0" y="24" width="32" height="4" rx="1" />
        <polygon points="16,0 32,10 0,10" />
        <rect x="4" y="10" width="3" height="14" />
        <rect x="11" y="10" width="3" height="14" />
        <rect x="18" y="10" width="3" height="14" />
        <rect x="25" y="10" width="3" height="14" />
      </g>
      {/* Security Check Badge */}
      <circle cx="76" cy="20" r="10" fill="url(#ag-gold)" />
      <path d="M 72 20 L 75 23 L 80 17" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </g>

    {/* Left Card: Corporate Directory */}
    <g transform="translate(40, 100)">
      <rect width="138" height="70" rx="12" fill="url(#ag-card)" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
      <circle cx="26" cy="26" r="12" fill="#0D9488" />
      {/* Building icon */}
      <path d="M 20 32 L 20 21 L 27 21 L 27 32" stroke="#FFFFFF" strokeWidth="1.5" />
      <rect x="23" y="24" width="1.5" height="2" fill="#FFFFFF" />
      <rect x="29" y="25" width="4" height="7" stroke="#FFFFFF" strokeWidth="1.2" />
      <text x="46" y="24" fill="#FFFFFF" fontSize="10.5" fontWeight="bold" fontFamily="Inter, sans-serif">
        Corporate Directory
      </text>
      <text x="46" y="36" fill="#99F6E4" fontSize="8" fontFamily="Inter, sans-serif">
        Institutional Partners
      </text>
      <rect x="14" y="48" width="110" height="14" rx="7" fill="#0A1628" />
      <text x="69" y="58" fill="#5EEAD4" fontSize="8" fontWeight="bold" textAnchor="middle" fontFamily="Inter, sans-serif">
        Governance & Approvals
      </text>
    </g>

    {/* Right Card: Placement Analytics with Decorative Histogram */}
    <g transform="translate(244, 150)">
      <rect width="140" height="76" rx="12" fill="url(#ag-card)" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
      {/* Decorative vector bar chart icon */}
      <g transform="translate(18, 16)">
        <circle cx="12" cy="12" r="12" fill="#1E3A8A" />
        <rect x="5" y="14" width="2.5" height="6" rx="1" fill="#60A5FA" />
        <rect x="9" y="10" width="2.5" height="10" rx="1" fill="#38BDF8" />
        <rect x="13" y="7" width="2.5" height="13" rx="1" fill="#34D399" />
        <rect x="17" y="12" width="2.5" height="8" rx="1" fill="#FBBF24" />
      </g>
      <text x="48" y="25" fill="#FFFFFF" fontSize="10.5" fontWeight="bold" fontFamily="Inter, sans-serif">
        Placement Analytics
      </text>
      <text x="48" y="37" fill="#BAE6FD" fontSize="8" fontFamily="Inter, sans-serif">
        Institutional Governance
      </text>
      {/* Exportable compliance pill */}
      <rect x="14" y="52" width="112" height="14" rx="7" fill="#0A1628" />
      <circle cx="23" cy="59" r="3" fill="#10B981" />
      <text x="32" y="62" fill="#E2E8F0" fontSize="7.5" fontWeight="600" fontFamily="Inter, sans-serif">
        Sanitized Reporting
      </text>
    </g>

    {/* Subtle Sparkle Stars */}
    <g fill="#93C5FD">
      <path d="M 120 70 L 122 65 L 124 70 L 129 72 L 124 74 L 122 79 L 120 74 L 115 72 Z" opacity="0.8" />
      <path d="M 330 115 L 331 111 L 333 115 L 337 116 L 333 117 L 331 121 L 330 117 L 326 116 Z" opacity="0.6" />
    </g>
  </svg>
);
