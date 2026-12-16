import React from 'react';

interface CampusIllustrationProps {
  className?: string;
  variant?: 'campus' | 'library' | 'lab' | 'auditorium' | 'banner';
}

export const CampusIllustration: React.FC<CampusIllustrationProps> = ({
  className = 'w-full h-full',
  variant = 'campus'
}) => {
  if (variant === 'library') {
    return (
      <div className={`relative bg-gradient-to-br from-slate-900 via-sky-950 to-slate-900 overflow-hidden flex items-center justify-center ${className}`}>
        {/* Book Stacks & Academic Architecture Graphics */}
        <svg className="w-full h-full opacity-30 absolute inset-0" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" fill="none">
          <rect x="50" y="80" width="80" height="280" stroke="#C5A059" strokeWidth="2" strokeDasharray="6 4" />
          <rect x="150" y="80" width="80" height="280" stroke="#C5A059" strokeWidth="2" strokeDasharray="6 4" />
          <rect x="250" y="80" width="80" height="280" stroke="#C5A059" strokeWidth="2" strokeDasharray="6 4" />
          <line x1="30" y1="360" x2="570" y2="360" stroke="#94A3B8" strokeWidth="3" />
          {/* Books in rows */}
          <path d="M60 120 H120 M60 160 H120 M60 200 H120 M60 240 H120 M60 280 H120" stroke="#E2E8F0" strokeWidth="4" />
          <path d="M160 120 H220 M160 160 H220 M160 200 H220 M160 240 H220 M160 280 H220" stroke="#E2E8F0" strokeWidth="4" />
          <path d="M260 120 H320 M260 160 H320 M260 200 H320 M260 240 H320 M260 280 H320" stroke="#E2E8F0" strokeWidth="4" />
        </svg>
        <div className="relative z-10 text-center px-4">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-slate-800/80 border border-amber-400/40 flex items-center justify-center text-amber-300">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          </div>
          <span className="text-xs uppercase tracking-widest text-amber-200 font-semibold">Central Academic Library</span>
        </div>
      </div>
    );
  }

  if (variant === 'lab') {
    return (
      <div className={`relative bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 overflow-hidden flex items-center justify-center ${className}`}>
        <svg className="w-full h-full opacity-25 absolute inset-0" viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" fill="none">
          {/* Circuit traces and oscilloscope waves */}
          <path d="M40 200 H150 L180 120 L210 280 L240 160 L270 240 L300 200 H560" stroke="#38BDF8" strokeWidth="3" />
          <circle cx="150" cy="200" r="4" fill="#38BDF8" />
          <circle cx="300" cy="200" r="4" fill="#38BDF8" />
          <rect x="360" y="100" width="160" height="120" rx="8" stroke="#818CF8" strokeWidth="2" strokeDasharray="4 4" />
          <line x1="390" y1="140" x2="490" y2="140" stroke="#818CF8" strokeWidth="2" />
          <line x1="390" y1="170" x2="460" y2="170" stroke="#818CF8" strokeWidth="2" />
        </svg>
        <div className="relative z-10 text-center px-4">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-slate-800/80 border border-sky-400/40 flex items-center justify-center text-sky-300">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <span className="text-xs uppercase tracking-widest text-sky-200 font-semibold">Technical Laboratories</span>
        </div>
      </div>
    );
  }

  // Default: Campus Front Architecture
  return (
    <div className={`relative bg-gradient-to-b from-[#0B192C] via-[#0F2440] to-[#1E3E62] overflow-hidden flex items-end justify-center ${className}`}>
      {/* Sun / Sky backdrop */}
      <div className="absolute top-8 right-16 w-32 h-32 rounded-full bg-gradient-to-tr from-amber-500/10 to-amber-200/20 blur-xl pointer-events-none" />

      {/* College Institutional Facade SVG Vector */}
      <svg className="w-full h-full max-h-[460px] opacity-40" viewBox="0 0 1000 500" preserveAspectRatio="xMidYMax meet" fill="none">
        {/* Sky grid subtle */}
        <line x1="0" y1="460" x2="1000" y2="460" stroke="#D4AF37" strokeWidth="3" />
        
        {/* Central Pediment Portico (Academic building) */}
        <polygon points="500,120 380,200 620,200" fill="#1E3E62" stroke="#C5A059" strokeWidth="2" />
        <rect x="400" y="200" width="200" height="260" fill="#0B192C" stroke="#C5A059" strokeWidth="2" />
        
        {/* Columns / Pillars */}
        <rect x="420" y="210" width="16" height="240" fill="#1E3E62" stroke="#C5A059" strokeWidth="1" />
        <rect x="460" y="210" width="16" height="240" fill="#1E3E62" stroke="#C5A059" strokeWidth="1" />
        <rect x="524" y="210" width="16" height="240" fill="#1E3E62" stroke="#C5A059" strokeWidth="1" />
        <rect x="564" y="210" width="16" height="240" fill="#1E3E62" stroke="#C5A059" strokeWidth="1" />

        {/* Arch Doorway */}
        <path d="M480 450 V370 C480 355 520 355 520 370 V450 Z" fill="#D4AF37" opacity="0.3" stroke="#C5A059" strokeWidth="1.5" />

        {/* Left Academic Wing */}
        <rect x="140" y="240" width="240" height="220" fill="#0E2138" stroke="#64748B" strokeWidth="1.5" />
        {/* Windows left */}
        <rect x="170" y="270" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />
        <rect x="220" y="270" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />
        <rect x="270" y="270" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />
        <rect x="320" y="270" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />
        <rect x="170" y="340" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />
        <rect x="220" y="340" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />
        <rect x="270" y="340" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />
        <rect x="320" y="340" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />

        {/* Right Academic Wing */}
        <rect x="620" y="240" width="240" height="220" fill="#0E2138" stroke="#64748B" strokeWidth="1.5" />
        {/* Windows right */}
        <rect x="650" y="270" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />
        <rect x="700" y="270" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />
        <rect x="750" y="270" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />
        <rect x="800" y="270" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />
        <rect x="650" y="340" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />
        <rect x="700" y="340" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />
        <rect x="750" y="340" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />
        <rect x="800" y="340" width="30" height="40" fill="#38BDF8" opacity="0.2" stroke="#94A3B8" />

        {/* Institutional Inscription Text */}
        <text x="500" y="185" textAnchor="middle" fill="#D4AF37" fontSize="12" fontWeight="700" letterSpacing="4">
          K.C.T. ENGINEERING COLLEGE
        </text>
      </svg>
    </div>
  );
};
