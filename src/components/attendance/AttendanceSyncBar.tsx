import React, { useState, useEffect } from 'react';
import {
  AttendanceSyncService,
  type AttendanceSyncSnapshot
} from '../../services/attendanceSyncService.ts';
import type { AttendanceSyncStatus } from '../../types/index.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { isFirebaseActive } from '../../lib/firebase.ts';
import {
  Wifi,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  CloudUpload,
  ShieldCheck
} from 'lucide-react';

interface SyncStatusBadgeProps {
  status?: AttendanceSyncStatus;
  compact?: boolean;
  syncError?: string;
}

export const SyncStatusBadge: React.FC<SyncStatusBadgeProps> = ({
  status,
  compact = false,
  syncError
}) => {
  const effective: AttendanceSyncStatus = status || 'synced';

  if (effective === 'syncing') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded font-mono font-bold uppercase tracking-wider bg-blue-50 text-blue-800 border border-blue-200 ${
          compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[10px]'
        }`}
      >
        <RefreshCw className="w-3 h-3 animate-spin text-blue-600" />
        <span>Syncing</span>
      </span>
    );
  }

  if (effective === 'pending') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded font-mono font-bold uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200 ${
          compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[10px]'
        }`}
        title="Saved locally. Will automatically sync to Firebase when internet returns."
      >
        <Clock className="w-3 h-3 text-amber-600" />
        <span>Pending</span>
      </span>
    );
  }

  if (effective === 'failed') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded font-mono font-bold uppercase tracking-wider bg-rose-50 text-rose-800 border border-rose-200 ${
          compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[10px]'
        }`}
        title={syncError || 'Sync failed. Retry when ready.'}
      >
        <AlertTriangle className="w-3 h-3 text-rose-600" />
        <span>Failed</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded font-mono font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200 ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[10px]'
      }`}
    >
      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
      <span>Synced</span>
    </span>
  );
};

interface AttendanceSyncBarProps {
  modeLabel?: 'online_gps' | 'offline_manual';
  onSyncComplete?: (syncedCount: number, failedCount: number) => void;
  onSwitchToManual?: () => void;
}

export const AttendanceSyncBar: React.FC<AttendanceSyncBarProps> = ({
  modeLabel,
  onSyncComplete,
  onSwitchToManual
}) => {
  const [snapshot, setSnapshot] = useState<AttendanceSyncSnapshot>(() =>
    AttendanceSyncService.getSnapshot()
  );
  const [expanded, setExpanded] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  useEffect(() => {
    AttendanceSyncService.startAutoSync();
    return AttendanceSyncService.subscribe((next) => {
      setSnapshot(next);
    });
  }, []);

  // Automatically expand queue panel if any item fails so teacher immediately sees Retry controls
  useEffect(() => {
    if (snapshot.summary.failedCount > 0) {
      setExpanded(true);
    }
  }, [snapshot.summary.failedCount]);

  const handleSyncNow = async () => {
    const res = await AttendanceSyncService.syncAllPending({ includeFailed: true });
    if (onSyncComplete) {
      onSyncComplete(res.synced, res.failed);
    }
  };

  const handleRetryOne = async (queueId: string) => {
    setRetryingId(queueId);
    try {
      const res = await AttendanceSyncService.retryItem(queueId);
      if (onSyncComplete) {
        onSyncComplete(res.status === 'synced' ? 1 : 0, res.status === 'failed' ? 1 : 0);
      }
    } finally {
      setRetryingId(null);
    }
  };

  const { isOnline, isSyncing, queue, summary, lastSyncCompletedAt } = snapshot;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
      <div className="p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
        {/* Left: Connectivity & Mode Indicator */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold text-[11px] border ${
              isOnline
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-amber-50 text-amber-950 border-amber-300'
            }`}
          >
            {isOnline ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-amber-700" />
            )}
            <span>
              {!isOnline
                ? 'Offline Mode · Saving Locally'
                : 'Online · Attendance Sync Ready'}
            </span>
          </span>

          {modeLabel === 'offline_manual' && (
            <span className="text-[11px] text-slate-600">
              {isOnline
                ? 'Manual registers save locally first and sync automatically to Firebase.'
                : 'Mark Present/Absent without internet. Saved registers will auto-sync when connection returns.'}
            </span>
          )}

          {modeLabel === 'online_gps' && !isOnline && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-amber-900">
              <span>Live GPS sessions require internet for student verification.</span>
              {onSwitchToManual && (
                <button
                  type="button"
                  onClick={onSwitchToManual}
                  className="font-bold underline text-[#0B192C] hover:text-amber-800"
                >
                  Switch to Offline Manual Attendance
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: Lifecycle Status Counters & Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
            <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
              Pending: {summary.pendingCount}
            </span>
            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-semibold">
              Syncing: {summary.syncingCount}
            </span>
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
              Synced: {summary.syncedCount}
            </span>
            <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 font-semibold">
              Failed: {summary.failedCount}
            </span>
          </div>

          {summary.totalQueueCount > 0 && (
            <>
              <button
                type="button"
                onClick={handleSyncNow}
                disabled={!isOnline || isSyncing}
                className="px-3 py-1.5 bg-[#0B192C] hover:bg-slate-800 disabled:bg-slate-300 text-white font-semibold text-[11px] rounded-lg transition-colors inline-flex items-center gap-1.5"
              >
                <CloudUpload className={`w-3.5 h-3.5 text-amber-400 ${isSyncing ? 'animate-pulse' : ''}`} />
                <span>
                  {isSyncing
                    ? 'Syncing...'
                    : summary.failedCount > 0
                    ? 'Retry All Failed'
                    : 'Sync Now'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                aria-expanded={expanded}
                className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] rounded-lg transition-colors inline-flex items-center gap-1"
              >
                <span>Queue ({queue.length})</span>
                {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </>
          )}

          {summary.totalQueueCount === 0 && lastSyncCompletedAt && (
            <span className="text-[10px] font-mono text-slate-400">
              Last synced {new Date(lastSyncCompletedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
        </div>
      </div>

      {/* Expandable Pending / Failed Queue Details with Individual Retry */}
      {expanded && queue.length > 0 && (
        <div className="border-t border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-slate-600">
            <span className="font-bold text-slate-800">
              Attendance Sync Queue ({queue.length} {queue.length === 1 ? 'register' : 'registers'})
            </span>
            <span className="text-slate-500">
              Saved durably on this device (survives refresh &amp; restart) · Duplicate-safe
            </span>
          </div>

          <div className="divide-y divide-slate-200 bg-white rounded-xl border border-slate-200 overflow-hidden">
            {queue.map((item) => (
              <div
                key={item.id}
                className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{item.label}</span>
                    <SyncStatusBadge status={item.status} compact syncError={item.lastError} />
                    <span className="text-[10px] font-mono text-slate-400 uppercase">
                      {item.method === 'automatic_gps' ? 'GPS Register' : 'Offline Manual'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 font-mono">{item.sublabel}</p>
                  {item.lastError && (
                    <p className="text-[11px] text-rose-700 leading-snug pt-0.5">
                      {item.lastError}
                      {item.retryCount > 0 ? ` (Attempts: ${item.retryCount})` : ''}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRetryOne(item.id)}
                    disabled={!isOnline || item.status === 'syncing' || retryingId === item.id}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 font-semibold text-[11px] rounded-lg border border-slate-300 transition-colors inline-flex items-center gap-1"
                  >
                    <RotateCcw
                      className={`w-3 h-3 ${
                        item.status === 'syncing' || retryingId === item.id ? 'animate-spin' : ''
                      }`}
                    />
                    <span>{item.status === 'failed' ? 'Retry' : 'Sync'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
