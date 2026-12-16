import React from 'react';
import type { Notice } from '../../types/index.ts';
import { formatIndianDate, isNoticeExpired } from '../../utils/formatters.ts';
import { FileText, Download, Pin, ExternalLink, Calendar, AlertCircle } from 'lucide-react';

interface NoticeCardProps {
  notice: Notice;
  showAdminControls?: boolean;
  onEdit?: (notice: Notice) => void;
  onDelete?: (id: string) => void;
}

export const NoticeCard: React.FC<NoticeCardProps> = ({
  notice,
  showAdminControls = false,
  onEdit,
  onDelete
}) => {
  const isExpired = isNoticeExpired(notice.expiryDate);

  // Category styling
  const getCategoryClass = (category: string) => {
    switch (category) {
      case 'Examination':
        return 'text-red-700 bg-red-50 border-red-200';
      case 'Academic':
        return 'text-blue-700 bg-blue-50 border-blue-200';
      case 'Tender':
        return 'text-amber-800 bg-amber-50 border-amber-200';
      case 'Student Welfare':
        return 'text-emerald-700 bg-emerald-50 border-emerald-200';
      default:
        return 'text-slate-700 bg-slate-50 border-slate-200';
    }
  };

  return (
    <article className={`p-5 rounded-xl border bg-white transition-all shadow-xs hover:shadow-sm ${
      notice.isPinned ? 'border-amber-400/80 bg-amber-50/20' : 'border-slate-200'
    }`}>
      {/* Header row: category, date, pinned status, draft badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border uppercase tracking-wider ${getCategoryClass(notice.category)}`}>
            {notice.category}
          </span>

          {notice.isPinned && (
            <span className="flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-100/60 px-2 py-0.5 rounded">
              <Pin className="w-3 h-3 rotate-45" />
              <span>Pinned</span>
            </span>
          )}

          {notice.status === 'draft' && (
            <span className="text-[11px] font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded">
              Draft (Unpublished)
            </span>
          )}

          {isExpired && (
            <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              <span>Expired</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          <time dateTime={notice.publishDate}>{formatIndianDate(notice.publishDate)}</time>
        </div>
      </div>

      {/* Title */}
      <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-2 leading-snug">
        {notice.title}
      </h3>

      {/* Description */}
      <p className="text-sm text-slate-600 mb-4 whitespace-pre-line leading-relaxed">
        {notice.description}
      </p>

      {/* Footer / Attachments */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs">
        <div className="text-slate-400">
          <span>Ref: {notice.createdBy || 'College Administration'}</span>
          {notice.expiryDate && (
            <span className="ml-2">· Valid till: {formatIndianDate(notice.expiryDate)}</span>
          )}
        </div>

        {notice.documentUrl ? (
          <a
            href={notice.documentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 font-medium text-blue-900 hover:text-blue-700 hover:underline bg-blue-50/80 px-3 py-1.5 rounded-lg border border-blue-200/60 transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-blue-800" />
            <span>{notice.attachmentName || 'View Document'}</span>
            <ExternalLink className="w-3 h-3 ml-0.5 opacity-70" />
          </a>
        ) : notice.attachmentName ? (
          <div className="flex items-center gap-1.5 text-slate-600 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
            <FileText className="w-3.5 h-3.5 text-slate-500" />
            <span>{notice.attachmentName}</span>
          </div>
        ) : null}

        {/* Admin Controls */}
        {showAdminControls && (
          <div className="flex items-center gap-2 ml-auto">
            {onEdit && (
              <button
                onClick={() => onEdit(notice)}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-blue-900 hover:bg-slate-100 rounded border border-slate-200 transition-colors"
              >
                Edit
              </button>
            )}
            {onDelete && (
              <button
                onClick={() => onDelete(notice.id)}
                className="px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 rounded border border-red-200 transition-colors"
              >
                Delete
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
