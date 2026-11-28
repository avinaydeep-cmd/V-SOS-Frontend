import React from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';

export const OfflineBanner: React.FC<{
  offline?: boolean;
  message?: string;
  onRetry: () => void;
}> = ({ offline = true, message, onRetry }) => (
  <div
    role="alert"
    className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--warning)]/15 border border-[var(--warning)]/35 px-4 py-2.5 text-xs text-[var(--text-primary)]"
  >
    <div className="flex items-center gap-2 min-w-0">
      <WifiOff className="w-4 h-4 text-[var(--warning)] shrink-0" />
      <span className="truncate font-medium">
        {message ||
          (offline
            ? 'Offline mode — showing last synced BIKE SOS data.'
            : 'Sync warning — please retry.')}
      </span>
    </div>
    <button
      type="button"
      onClick={onRetry}
      className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] px-2.5 py-1.5 font-semibold text-[var(--text-primary)] shrink-0 min-h-[36px]"
    >
      <RefreshCw className="w-3.5 h-3.5" />
      <span>Retry</span>
    </button>
  </div>
);

export const MobileSkeletonScreen: React.FC = () => (
  <div className="min-h-screen bg-[var(--background)] p-4 space-y-4 max-w-2xl mx-auto animate-pulse">
    <div className="flex items-center justify-between pt-2">
      <div className="space-y-2">
        <div className="h-3 w-28 rounded bg-[var(--surface-secondary)]" />
        <div className="h-5 w-44 rounded bg-[var(--surface-secondary)]" />
      </div>
      <div className="h-11 w-11 rounded-full bg-[var(--surface-secondary)]" />
    </div>
    <div className="h-48 rounded-3xl bg-[var(--surface)] border border-[var(--border)]" />
    <div className="h-56 rounded-3xl bg-[var(--surface)] border border-[var(--border)]" />
    <div className="grid grid-cols-4 gap-3">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-20 rounded-2xl bg-[var(--surface)] border border-[var(--border)]" />
      ))}
    </div>
  </div>
);
