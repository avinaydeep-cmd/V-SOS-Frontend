import React, { useState } from 'react';
import {
  Bell,
  CheckCheck,
  FlaskConical,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sun,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { useTheme } from '../../context/ThemeContext';
import { OfflineBanner } from '../mobile/SkeletonAndStates';
import { ThemeSwitcherControl } from '../mobile/ThemeSwitcherControl';

export interface DesktopNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number | string;
}

export interface DesktopNavGroup {
  label: string;
  items: DesktopNavItem[];
}

interface DesktopSidebarShellProps {
  portalName: string;
  title: string;
  subtitle?: string;
  navGroups: DesktopNavGroup[];
  activeId: string;
  onSelect: (id: string) => void;
  sidebarContext?: React.ReactNode;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export const DesktopSidebarShell: React.FC<DesktopSidebarShellProps> = ({
  portalName,
  title,
  subtitle,
  navGroups,
  activeId,
  onSelect,
  sidebarContext,
  headerActions,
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

  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const roleNotifications = notifications.filter(
    (n) => n.targetRole === 'all' || !authUser || n.targetRole === authUser.role
  );
  const unreadCount = roleNotifications.filter((n) => !n.read).length;

  const triggerRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    await refreshFromServer();
    setTimeout(() => setRefreshing(false), 380);
  };

  const userInitials = (authUser?.name || 'BS')
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const roleDisplay =
    authUser?.role === 'admin'
      ? 'Super Admin'
      : authUser?.role === 'manager'
        ? 'Showroom Manager'
        : authUser?.role === 'supervisor'
          ? 'Bay Supervisor'
          : authUser?.role === 'garage'
            ? 'Garage Partner'
            : 'Partner';

  const handleSelectNav = (id: string) => {
    onSelect(id);
    setMobileDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderSidebarContent = (isCompact: boolean) => (
    <div className="flex h-full flex-col bg-[var(--surface)] border-r border-[var(--border)] select-none">
      {/* Brand Header */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-[var(--border)] ${
          isCompact ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#D92732] to-[#A91F29] text-white shadow-sm">
            <span className="font-display text-xs font-bold tracking-tight">SOS</span>
          </div>
          {!isCompact && (
            <div className="min-w-0">
              <div className="font-display text-sm font-bold tracking-tight text-[var(--text-primary)] truncate">
                BIKE SOS
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--primary)] truncate">
                {portalName}
              </div>
            </div>
          )}
        </div>
        {mobileDrawerOpen && (
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Optional Branch / Context Card */}
      {sidebarContext && !isCompact && (
        <div className="px-3 pt-3 pb-1 border-b border-[var(--border)]/60">{sidebarContext}</div>
      )}

      {/* Scrollable Navigation Groups */}
      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            {!isCompact && (
              <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                {group.label}
              </div>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeId === item.id;
              const hasBadge = item.badge !== undefined && item.badge !== 0 && item.badge !== '0';
              return (
                <button
                  key={item.id}
                  type="button"
                  title={isCompact ? item.label : undefined}
                  onClick={() => handleSelectNav(item.id)}
                  className={`group relative w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-all ${
                    isCompact ? 'justify-center px-2' : ''
                  } ${
                    active
                      ? 'bg-[var(--primary)]/10 text-[var(--primary)] font-semibold shadow-[inset_3px_0_0_var(--primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active
                        ? 'text-[var(--primary)] stroke-[2.25]'
                        : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                    }`}
                  />
                  {!isCompact && <span className="flex-1 truncate">{item.label}</span>}
                  {hasBadge && !isCompact && (
                    <span
                      className={`ml-auto inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-bold font-mono-num ${
                        active
                          ? 'bg-[var(--primary)] text-white'
                          : 'bg-[var(--primary)]/15 text-[var(--primary)]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {hasBadge && isCompact && (
                    <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--primary)]" />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Account & Sign Out Footer */}
      <div className="shrink-0 border-t border-[var(--border)] p-3 space-y-2.5 bg-[var(--surface-secondary)]/40">
        {!isCompact && (
          <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--primary)]/12 font-display text-xs font-bold text-[var(--primary)]">
              {userInitials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {authUser?.name || 'BIKE SOS Partner'}
              </div>
              <div className="text-[10px] text-[var(--text-secondary)] truncate">{roleDisplay}</div>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => void logout()}
          title={isCompact ? 'Sign Out' : undefined}
          className={`w-full flex items-center gap-2 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger)]/8 px-3 py-2 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger)]/15 transition-colors ${
            isCompact ? 'justify-center px-0' : 'justify-center'
          }`}
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          {!isCompact && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--background)] text-[var(--text-primary)] transition-colors duration-200">
      {/* Persistent Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen z-30 transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-64 xl:w-72'
        }`}
      >
        {renderSidebarContent(collapsed)}
      </aside>

      {/* Responsive Tablet/Small-Window Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {renderSidebarContent(false)}
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Utility Bar */}
        <header className="sticky top-0 z-20 h-16 bg-[var(--surface)]/95 backdrop-blur-md border-b border-[var(--border)] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-primary)]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>

            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-[var(--text-primary)] truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-[11px] text-[var(--text-secondary)] truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerActions && <div className="hidden sm:flex items-center gap-2">{headerActions}</div>}

            <div
              className={`hidden md:flex items-center gap-1.5 rounded-xl border px-2.5 h-9 text-[11px] font-semibold ${
                isOnline
                  ? 'border-[var(--success)]/30 bg-[var(--success)]/10 text-[var(--success)]'
                  : 'border-[var(--warning)]/35 bg-[var(--warning)]/12 text-[var(--warning)]'
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{isOnline ? 'Live' : 'Offline'}</span>
            </div>

            {demoMode && (
              <button
                type="button"
                onClick={() => setDemoModalOpen(true)}
                className="flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--primary)]/50 transition-colors"
              >
                <FlaskConical className="w-3.5 h-3.5 text-[var(--primary)]" />
                <span className="hidden sm:inline">Switch Role</span>
              </button>
            )}

            <button
              type="button"
              onClick={triggerRefresh}
              aria-label="Sync data"
              title="Refresh data from server"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[var(--primary)]' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle theme"
              title="Toggle light/dark theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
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
              title="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--primary)]/40 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--primary)] px-1 text-[10px] font-bold text-white font-mono-num">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Offline / Network Error Banner */}
        {(!isOnline || syncError) && (
          <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 pt-4">
            <OfflineBanner
              offline={!isOnline}
              message={
                !isOnline
                  ? 'Offline Mode · Cached records displayed. Live dispatch updates require network connectivity.'
                  : syncError || undefined
              }
              onRetry={triggerRefresh}
            />
          </div>
        )}

        {/* Main Workspace */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>

      {/* Desktop Right-Side Slide-Over Notifications Drawer */}
      {notifOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setNotifOpen(false)}
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-md h-full bg-[var(--surface)] border-l border-[var(--border)] shadow-2xl flex flex-col">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border)]">
              <div>
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Notifications
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {unreadCount} unread alerts for {authUser?.role || 'account'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {roleNotifications.length > 0 && unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary)]/10"
                  >
                    <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Close notifications"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {roleNotifications.length === 0 ? (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-8 text-center text-sm text-[var(--text-secondary)]">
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
          </div>
        </div>
      )}

      {/* Desktop Demo Account Switcher Modal */}
      {demoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setDemoModalOpen(false)}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-lg rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[var(--border)]">
              <div>
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Demo Mode Controls
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Server-verified role switching for preview &amp; testing
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                aria-label="Close modal"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-5 space-y-4">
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
                        setDemoModalOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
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
                    setDemoModalOpen(false);
                  }}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] text-xs font-semibold text-[var(--text-primary)]"
                >
                  <RotateCcw className="w-4 h-4" /> Reset Seed Data
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDemoModalOpen(false);
                    logout();
                  }}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-xs font-semibold text-[var(--danger)]"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
