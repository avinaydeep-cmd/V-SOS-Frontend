import React, { useState } from 'react';
import {
  Bell,
  Building2,
  ClipboardCheck,
  Globe,
  RotateCcw,
  ShieldCheck,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { LanguageCode, UserRole } from '../types/bikesos';

const ROLES: { id: UserRole; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'rider', label: 'Rider', icon: User },
  { id: 'garage', label: 'Garage', icon: Wrench },
  { id: 'manager', label: 'Manager', icon: Building2 },
  { id: 'supervisor', label: 'Supervisor', icon: ClipboardCheck },
  { id: 'admin', label: 'Super Admin', icon: ShieldCheck },
];

export const GlobalRoleBar: React.FC = () => {
  const {
    activeRole,
    setActiveRole,
    language,
    setLanguage,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    resetDemoState,
  } = useAppState();
  const [notifOpen, setNotifOpen] = useState(false);

  const roleNotifications = notifications.filter(
    (n) => n.targetRole === activeRole || n.targetRole === 'all' || activeRole === 'admin'
  );
  const unreadCount = roleNotifications.filter((n) => !n.read).length;

  return (
    <header className="sticky top-0 z-50 border-b border-[#303640] bg-[#101216]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-3 py-2.5 sm:px-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveRole('welcome')}
          className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E53935] rounded-lg px-1"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#E53935] text-xs font-bold text-white">
            SOS
          </span>
          <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#F5F5F5]">
            BIKE SOS
          </span>
        </button>

        {/* Zone 2: Interactive Role Switcher Segmented Control */}
        <nav
          aria-label="Role Switcher"
          className="flex items-center gap-1 overflow-x-auto rounded-xl bg-[#171A20] p-1 border border-[#303640]"
        >
          {ROLES.map((r) => {
            const Icon = r.icon;
            const active = activeRole === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setActiveRole(r.id)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#E53935] text-white shadow-sm'
                    : 'text-[#A5A9B0] hover:text-[#F5F5F5] hover:bg-[#1D222A]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{r.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language, Notifications & Reset */}
        <div className="flex items-center gap-2 shrink-0">
          {activeRole === 'rider' && (
            <div className="hidden sm:flex items-center gap-1 rounded-lg border border-[#303640] bg-[#171A20] px-2 py-1">
              <Globe className="w-3.5 h-3.5 text-[#A5A9B0]" />
              <select
                aria-label="Language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="bg-transparent text-xs text-[#F5F5F5] focus:outline-none cursor-pointer"
              >
                <option value="en" className="bg-[#171A20]">English</option>
                <option value="te" className="bg-[#171A20]">తెలుగు</option>
                <option value="hi" className="bg-[#171A20]">हिन्दी</option>
              </select>
            </div>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#303640] bg-[#171A20] text-[#F5F5F5] hover:border-[#A5A9B0] transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E53935] px-1 text-[10px] font-semibold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-[#303640] bg-[#171A20] shadow-2xl z-50 overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#303640] px-4 py-3">
                  <span className="font-display text-sm font-semibold text-[#F5F5F5]">
                    Notifications ({unreadCount} unread)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-xs text-[#FF654F] hover:underline whitespace-nowrap"
                    >
                      Mark all read
                    </button>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[#A5A9B0] hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-[#303640]/60">
                  {roleNotifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#A5A9B0]">
                      No notifications for this role yet.
                    </div>
                  ) : (
                    roleNotifications.slice(0, 12).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className={`w-full text-left px-4 py-3 transition-colors hover:bg-[#1D222A] ${
                          n.read ? 'opacity-65' : 'bg-[#1D222A]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span className="text-xs font-semibold text-[#F5F5F5] truncate">
                            {n.title}
                          </span>
                          <span className="text-[11px] text-[#A5A9B0] shrink-0">{n.timestamp}</span>
                        </div>
                        <p className="text-xs text-[#A5A9B0] leading-relaxed">{n.message}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={resetDemoState}
            title="Reset Prototype Demo Data"
            className="hidden md:flex items-center gap-1.5 rounded-lg border border-[#303640] bg-[#171A20] px-2.5 py-2 text-xs text-[#A5A9B0] hover:text-[#F5F5F5] hover:border-[#A5A9B0] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </header>
  );
};
