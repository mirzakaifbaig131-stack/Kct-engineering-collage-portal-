import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, ArrowRight } from 'lucide-react';
import { useCollegeData } from '../../context/CollegeDataContext.tsx';

export const NoticeTicker: React.FC = () => {
  const { siteSettings, notices } = useCollegeData();

  // Find latest pinned or latest published notice
  const latestNotice = notices.find((n) => n.status === 'published');
  const message = siteSettings.tickerAnnouncement || latestNotice?.title || 'Welcome to K.C.T. Engineering College, Kalaburagi.';

  return (
    <div className="bg-amber-500/10 border-b border-amber-200/60 text-slate-800 py-2.5 px-4 sm:px-8">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3 overflow-hidden">
          <span className="shrink-0 flex items-center gap-1.5 font-bold uppercase tracking-wider text-amber-900 bg-amber-200/80 px-2 py-0.5 rounded text-[10px]">
            <Bell className="w-3 h-3 text-amber-800" />
            <span>Announcement</span>
          </span>
          <p className="truncate text-slate-800 font-medium">
            {message}
          </p>
        </div>

        <Link
          to="/notices"
          className="shrink-0 flex items-center gap-1 font-semibold text-blue-900 hover:text-blue-700 hover:underline transition-colors whitespace-nowrap text-xs"
        >
          <span>View All Notices</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
};
