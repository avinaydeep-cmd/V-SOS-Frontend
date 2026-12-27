import React, { useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  FlaskConical,
  LogOut,
  Moon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { useTheme } from '../../context/ThemeContext';
import { nativeBridge } from '../../services/nativeBridge';
import { BottomSheet } from './BottomSheet';
import { OfflineBanner } from './SkeletonAndStates';
import { ThemeSwitcherControl } from './ThemeSwitcherControl';

export interface MobileNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number | string;
}

interface MobileAppShellProps {
  title: string;
  subtitle?: string;
  navItems: MobileNavItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  hideHeader?: boolean;
  children: React.ReactNode;
}

export const MobileAppShell: React.FC<MobileAppShellProps> = ({
  title,
  subtitle,
  navItems,
  activeTab,
  onTabChange,
  hideHeader = false,
  children,
}) => {
  const {
    authUser,
    demoMode,
    demoAccounts,
    loginWithDemoAccount,
    logout,
    resetDemoState,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    isOnline,
    syncError,
    refreshFromServer,
  } = useAppState();
  const { resolvedTheme, setThemeMode } = useTheme();

  const [notifOpen, setNotifOpen] = useState(false);
  const [demoSheetOpen, setDemoSheetOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const touchStartY = useRef<number | null>(null);

  const roleNotifications = notifications.filter(
    (n) => n.targetRole === 'all' || !authUser || n.targetRole === authUser.role
  );
  const unreadCount = roleNotifications.filter((n) => !n.read).length;

  const triggerRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    nativeBridge.triggerHaptic('tap');
    await refreshFromServer();
    setTimeout(() => setRefreshing(false), 380);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (window.scrollY <= 4) {
      touchStartY.current = e.touches[0].clientY;
    } else {
      touchStartY.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const dy = e.touches[0].clientY - touchStartY.current;
    if (dy > 0 && window.scrollY <= 4) {
      setPullDistance(Math.min(72, dy * 0.45));
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance >= 52) {
      triggerRefresh();
    }
    setPullDistance(0);
    touchStartY.current = null;
  };

  return (
    <div
      className="min-h-screen w-full bg-[var(--surface-secondary)]/45 sm:py-0 text-[var(--text-primary)] transition-colors duration-200"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div className="min-h-screen mx-auto w-full max-w-lg flex flex-col bg-[var(--background)] sm:border-x sm:border-[var(--border)] sm:shadow-sm">
      {/* Compact Sticky Android Header */}
      {!hideHeader && (
        <header className="sticky top-0 z-30 pt-safe bg-[var(--surface)]/95 backdrop-blur-md border-b border-[var(--border)]">
          <div className="h-14 px-3.5 sm:px-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-white shadow-sm">
                <span className="font-display text-xs font-bold tracking-tight">SOS</span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
                    {title}
                  </span>
                </div>
                {subtitle && (
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {demoMode && (
                <button
                  type="button"
                  onClick={() => setDemoSheetOpen(true)}
                  className="flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--primary)]/50 transition-colors"
                  title="Demo Mode Account Switcher"
                >
                  <FlaskConical className="w-3.5 h-3.5 text-[var(--primary)]" />
                  <span className="hidden xs:inline sm:inline">Demo</span>
                </button>
              )}

              <button
                type="button"
                onClick={triggerRefresh}
                aria-label="Sync data"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[var(--primary)]' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark')}
                aria-label="Toggle theme"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="w-4 h-4 text-[var(--warning)]" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-primary)]"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--primary)] px-1 text-[10px] font-bold text-white font-mono-num">
                    {unreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Pull-to-refresh visual indicator */}
      {(pullDistance > 10 || refreshing) && (
        <div
          className="flex items-center justify-center gap-2 overflow-hidden text-xs font-medium text-[var(--text-secondary)] transition-all"
          style={{ height: refreshing ? 36 : pullDistance * 0.6 }}
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[var(--primary)] ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Refreshing live ecosystem...' : 'Pull to sync'}</span>
        </div>
      )}

      {/* Offline / Network Error Banner */}
      {(!isOnline || syncError) && (
        <div className="w-full px-3.5 pt-3">
          <OfflineBanner
            offline={!isOnline}
            message={
              !isOnline
                ? 'Offline Mode · Cached vehicle and booking records available. Emergency GPS SOS requires network.'
                : syncError || undefined
            }
            onRetry={triggerRefresh}
          />
        </div>
      )}

      {/* Main Content View */}
      <main className="flex-1 w-full pb-24">{children}</main>

      {/* Native Android Bottom Navigation Bar (5 Tabs) */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none"
      >
        <div
          className="pointer-events-auto mx-auto max-w-lg pb-safe bg-[var(--surface)]/95 backdrop-blur-md border-t sm:border-x border-[var(--border)] shadow-[0_-4px_20px_rgba(0,0,0,0.06)] grid h-16"
          style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  nativeBridge.triggerHaptic('tap');
                  onTabChange(item.id);
                }}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
                  active ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-[var(--primary)]" />
                )}
                <div className="relative">
                  <Icon className={`w-5 h-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                  {item.badge !== undefined && item.badge !== 0 && (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--primary)] px-1 text-[9px] font-bold text-white font-mono-num">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className={`text-[11px] leading-none ${active ? 'font-semibold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Notifications Bottom Sheet */}
      <BottomSheet
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Notifications"
        subtitle={`${unreadCount} unread alerts for ${authUser?.role || 'account'}`}
      >
        <div className="space-y-3">
          {roleNotifications.length > 0 && unreadCount > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)] min-h-[36px] px-2"
              >
                <CheckCheck className="w-4 h-4" /> Mark all read
              </button>
            </div>
          )}
          {roleNotifications.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-6 text-center text-sm text-[var(--text-secondary)]">
              No notifications right now.
            </div>
          ) : (
            roleNotifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => markNotificationRead(n.id)}
                className={`w-full text-left rounded-2xl border p-3.5 transition-colors ${
                  n.read
                    ? 'border-[var(--border)] bg-[var(--surface-secondary)]/50'
                    : 'border-[var(--primary)]/35 bg-[var(--primary)]/5'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-semibold text-[var(--text-primary)]">{n.title}</div>
                  {!n.read && (
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--primary)]" />
                  )}
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{n.message}</p>
                <div className="mt-2 text-[10px] font-mono-num text-[var(--text-secondary)]">
                  {n.timestamp}
                </div>
              </button>
            ))
          )}
        </div>
      </BottomSheet>

      {/* Controlled Demo Mode Account Switcher & Appearance Sheet */}
      <BottomSheet
        open={demoSheetOpen}
        onClose={() => setDemoSheetOpen(false)}
        title="Demo Mode Controls"
        subtitle="Server-verified role switching for preview & testing"
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--warning)]/35 bg-[var(--warning)]/10 p-3 text-xs text-[var(--text-primary)] flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--warning)] shrink-0 mt-0.5" />
            <span>
              Authenticated as <strong>{authUser?.name}</strong> ({authUser?.role}). Switching signs into the corresponding verified backend session.
            </span>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Switch Verified Account
            </div>
            {demoAccounts.map((acc) => {
              const isCurrent = authUser?.id === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={async () => {
                    await loginWithDemoAccount(acc.id);
                    setDemoSheetOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left min-h-[54px] transition-colors ${
                    isCurrent
                      ? 'border-[var(--primary)] bg-[var(--primary)]/8'
                      : 'border-[var(--border)] bg-[var(--surface-secondary)] hover:border-[var(--primary)]/40'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {acc.name}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] truncate">
                      {acc.roleLabel} · {acc.phone}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      isCurrent
                        ? 'bg-[var(--primary)] text-white'
                        : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {isCurrent ? 'Active' : 'Switch'}
                  </span>
                </button>
              );
            })}
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
              App Theme
            </div>
            <ThemeSwitcherControl />
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={() => {
                resetDemoState();
                setDemoSheetOpen(false);
              }}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-xs font-semibold text-[var(--text-primary)]"
            >
              <RotateCcw className="w-4 h-4" /> Reset Seed Data
            </button>
            <button
              type="button"
              onClick={() => {
                setDemoSheetOpen(false);
                logout();
              }}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-xs font-semibold text-[var(--danger)]"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        </div>
      </BottomSheet>
      </div>
    </div>
  );
};
