import React, { useState } from 'react';
import {
  Bell,
  Download,
  Globe,
  Headphones,
  LogOut,
  MapPin,
  Send,
  ShieldCheck,
  Smartphone,
  User,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { HYDERABAD_AREAS } from '../../data/seedData';
import { LanguageCode } from '../../types/bikesos';
import { nativeBridge } from '../../services/nativeBridge';
import { ThemeSwitcherControl } from '../../components/mobile/ThemeSwitcherControl';
import { formatOrgSerial } from '../../utils/serial';

export const RiderProfile: React.FC = () => {
  const {
    riderProfile,
    updateRiderProfile,
    setRiderArea,
    language,
    setLanguage,
    sosRequests,
    refunds,
    supportTickets,
    addSupportMessage,
    createSupportTicket,
    logout,
    pushEnabled,
    setPushEnabled,
  } = useAppState();

  const [replyText, setReplyText] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newTicketMessage, setNewTicketMessage] = useState('');
  const [supportError, setSupportError] = useState<string | null>(null);
  const [supportSending, setSupportSending] = useState(false);
  const [ticketCreating, setTicketCreating] = useState(false);
  const [privacyNotice, setPrivacyNotice] = useState<string | null>(null);
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  const mySOS = sosRequests.filter((s) => s.riderId === riderProfile.id);
  const myRefunds = refunds.filter((r) => r.riderId === riderProfile.id);
  const activeTicket = supportTickets[0];

  const handleSendSupportReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const message = replyText.trim();
    if (!message || !activeTicket || supportSending) return;
    setSupportSending(true);
    setSupportError(null);
    try {
      await addSupportMessage(activeTicket.id, 'rider', message);
      setReplyText('');
    } catch (error) {
      setSupportError(error instanceof Error ? error.message : 'Unable to send your message.');
    } finally {
      setSupportSending(false);
    }
  };

  const handleCreateSupportTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const subject = newSubject.trim();
    const message = newTicketMessage.trim();
    if (!subject || !message || ticketCreating) return;
    setTicketCreating(true);
    setSupportError(null);
    try {
      await createSupportTicket(subject, message);
      setNewSubject('');
      setNewTicketMessage('');
    } catch (error) {
      setSupportError(error instanceof Error ? error.message : 'Unable to create your support ticket.');
    } finally {
      setTicketCreating(false);
    }
  };

  const handleExportData = () => {
    const payload = JSON.stringify({ riderProfile, mySOS, myRefunds }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bikesos_rider_data_export.json';
    a.click();
    URL.revokeObjectURL(url);
    setPrivacyNotice('Your BIKE SOS personal data archive has been downloaded.');
  };

  const handlePushToggle = async () => {
    const next = !pushEnabled;
    setPushEnabled(next);
    if (next) {
      const res = await nativeBridge.registerPushNotifications();
      setPushStatus(
        res.status === 'granted'
          ? 'Push notifications active for SOS dispatch & reminders.'
          : 'Push preference saved (native push activates in packaged Android APK).'
      );
    } else {
      setPushStatus('Push alerts muted.');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4">
      {/* Account, Theme, Permissions, Language */}
      <div className="space-y-4">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)]/10 border border-[var(--primary)]/25 text-[var(--primary)]">
                <User className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)] truncate">
                  {riderProfile.name}
                </h3>
                <p className="text-xs font-mono-num text-[var(--text-secondary)] truncate">
                  {riderProfile.phone} · Hyderabad
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 py-2 text-xs font-semibold text-[var(--danger)] min-h-[42px] shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>

          <div className="pt-2 border-t border-[var(--border)] space-y-2">
            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              Appearance Theme
            </label>
            <ThemeSwitcherControl />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-[var(--border)]">
            <div>
              <label className="block text-[var(--text-secondary)] font-medium mb-1">
                <MapPin className="inline w-3.5 h-3.5 mr-1" /> Default Locality
              </label>
              <select
                value={riderProfile.area}
                onChange={(e) => setRiderArea(e.target.value)}
                className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
              >
                {HYDERABAD_AREAS.map((a) => (
                  <option key={a.name} value={a.name}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[var(--text-secondary)] font-medium mb-1">
                <Globe className="inline w-3.5 h-3.5 mr-1" /> App Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
              >
                <option value="en">English</option>
                <option value="te">తెలుగు (Telugu)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </div>
          </div>

          <div className="text-xs">
            <label className="block text-[var(--text-secondary)] font-medium mb-1">
              Emergency Trusted Contact
            </label>
            <input
              type="text"
              value={riderProfile.trustedContact}
              onChange={(e) => updateRiderProfile({ trustedContact: e.target.value })}
              className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3">
            <div className="flex items-center gap-2.5 text-xs">
              <Bell className="w-4 h-4 text-[var(--primary)]" />
              <div>
                <div className="font-semibold text-[var(--text-primary)]">SOS &amp; Service Push Alerts</div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Capacitor PushNotifications ({nativeBridge.platformName()})
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handlePushToggle}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold min-h-[36px] ${
                pushEnabled
                  ? 'bg-[var(--success)] text-white'
                  : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-secondary)]'
              }`}
            >
              {pushEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          {pushStatus && (
            <div className="text-[11px] text-[var(--success)] font-medium">{pushStatus}</div>
          )}
        </div>

        {/* SOS & Refund History */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-3">
          <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
            SOS Incidents &amp; ₹50 Refund History ({mySOS.length})
          </h4>
          {mySOS.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">No SOS incidents logged yet.</p>
          ) : (
            <div className="space-y-2">
              {mySOS.map((s, idx) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 text-xs space-y-2"
                >
                  <div className="flex justify-between gap-2">
                    <div>
                      <div className="font-bold text-[var(--text-primary)] font-mono-num">
                        {formatOrgSerial('SOS', idx + 1, s.code)} · {s.area}
                      </div>
                      <div className="text-[var(--text-secondary)]">{s.issueSummary}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-semibold text-[var(--text-primary)] uppercase">
                        {s.status.replace(/_/g, ' ')}
                      </div>
                      {s.refundStatus !== 'none' && (
                        <div className="font-semibold text-[var(--success)]">
                          ₹50 Refund: {s.refundStatus}
                        </div>
                      )}
                    </div>
                  </div>
                  {s.timeline.length > 0 && (
                    <div className="border-t border-[var(--border)] pt-2 space-y-1">
                      {s.timeline.map((event, index) => (
                        <div key={`${s.id}-${index}`} className="flex gap-2 text-[11px]">
                          <span className="shrink-0 font-mono-num text-[var(--text-secondary)]">{event.time}</span>
                          <span className="font-medium text-[var(--text-primary)]">{event.label}</span>
                          {event.detail && <span className="text-[var(--text-secondary)]">· {event.detail}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Privacy & Data Controls */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
            <ShieldCheck className="w-4 h-4 text-[var(--success)]" /> Privacy &amp; Android Permissions
          </div>
          <p className="text-[var(--text-secondary)]">
            Phone number and vehicle registration are masked on marketplace cards. Location is accessed only during active SOS or nearby searches.
          </p>
          <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
            <Smartphone className="w-3.5 h-3.5 text-[var(--primary)]" />
            <span>Runtime: {nativeBridge.isNative() ? 'Capacitor Android APK' : 'Mobile Web Preview (Capacitor Ready)'}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] min-h-[40px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export My Data (JSON)</span>
            </button>
            <button
              type="button"
              onClick={() => setPrivacyNotice('Account deletion request logged for review.')}
              className="rounded-xl border border-[var(--danger)]/35 px-3.5 py-2 text-xs font-semibold text-[var(--danger)] min-h-[40px]"
            >
              Request Deletion
            </button>
          </div>
          {privacyNotice && (
            <div className="rounded-xl bg-[var(--success)]/12 border border-[var(--success)]/35 p-2.5 text-[var(--success)] font-medium">
              {privacyNotice}
            </div>
          )}
        </div>
      </div>

      {/* Support Chat & Tickets */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm flex flex-col justify-between space-y-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Headphones className="w-4 h-4 text-[var(--primary)]" />
              <h4 className="font-display text-base font-bold text-[var(--text-primary)]">
                Hyderabad Support Desk
              </h4>
            </div>
            <span className="font-mono-num text-xs font-semibold text-[var(--success)]">
              {activeTicket ? `Ticket ${formatOrgSerial('TKT', 1, activeTicket.displayId)}` : 'No open ticket'}
            </span>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3.5 space-y-2.5 max-h-72 overflow-y-auto">
            {activeTicket?.messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-2xl px-3.5 py-2.5 text-xs max-w-[85%] ${
                  m.sender === 'rider'
                    ? 'ml-auto bg-[var(--primary)] text-white'
                    : 'bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border)]'
                }`}
              >
                <p>{m.text}</p>
                <div className="text-[10px] opacity-75 mt-1 text-right font-mono-num">{m.time}</div>
              </div>
            ))}
          </div>

          <form onSubmit={handleSendSupportReply} className="flex gap-2">
            <input
              type="text"
              value={replyText}
              disabled={!activeTicket || supportSending}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Message support team..."
              className="flex-1 h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 text-xs text-[var(--text-primary)]"
            />
            <button
              type="submit"
              disabled={!activeTicket || supportSending || !replyText.trim()}
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-white min-h-[44px] disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{supportSending ? 'Sending...' : 'Send'}</span>
            </button>
          </form>
          {supportError && (
            <p className="text-xs text-[var(--danger)]" role="alert">
              {supportError}
            </p>
          )}
        </div>

        <div className="border-t border-[var(--border)] pt-4 space-y-2">
          <div className="text-xs font-semibold text-[var(--text-primary)]">
            Open a New Support Ticket
          </div>
          <form onSubmit={handleCreateSupportTicket} className="space-y-2">
            <input
              type="text"
              required
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="e.g. Refund status for SOS-9041..."
              className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 text-xs text-[var(--text-primary)]"
            />
            <textarea
              required
              value={newTicketMessage}
              onChange={(e) => setNewTicketMessage(e.target.value)}
              placeholder="Describe how our support team can help..."
              rows={3}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]"
            />
            <button
              type="submit"
              disabled={ticketCreating || !newSubject.trim() || !newTicketMessage.trim()}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 text-xs font-semibold text-[var(--text-primary)] min-h-[44px] disabled:opacity-50"
            >
              {ticketCreating ? 'Creating...' : 'Create'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
