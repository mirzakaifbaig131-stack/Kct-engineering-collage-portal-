import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';

export const OfflineIndicator: React.FC = () => {
  const { isAdmin } = useAuth();
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2.5 rounded-xl bg-[#0B192C] border border-amber-400/50 px-3.5 py-2 text-xs font-medium text-white shadow-xl"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      {isAdmin ? (
        <>
          <span>Offline Mode — Manual attendance saves locally &amp; syncs later.</span>
          <Link
            to="/attendance/manual"
            className="text-amber-300 hover:text-amber-200 underline font-bold whitespace-nowrap"
          >
            Open Roll Call
          </Link>
        </>
      ) : (
        <span>Offline Mode — Viewing cached college records (read-only).</span>
      )}
    </div>
  );
};
