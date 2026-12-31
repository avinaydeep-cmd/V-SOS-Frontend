import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bike,
  Bell,
  ChevronRight,
  Clock3,
  Download,
  Globe,
  Headphones,
  LogOut,
  MapPin,
  ReceiptText,
  Settings,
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
import { PaginationBar, usePagination } from '../../components/common/DataTableControls';
import { RiderVehiclesAndHistory } from './RiderVehiclesAndHistory';

export const RiderProfile: React.FC<{ onBookService?: () => void }> = ({ onBookService }) => {
  const {
    riderProfile,
    vehicles,
    history,
    updateRiderProfile,
    saveRiderAccount,
    requestRiderPhoneChangeOtp,
    confirmRiderPhoneChange,
    setRiderArea,
    language,
    setLanguage,
    sosRequests,
    refunds,
    requestRefund,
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
  const [refundSearch, setRefundSearch] = useState('');
  const [refundStatusFilter, setRefundStatusFilter] = useState('all');
  const [requestingRefundId, setRequestingRefundId] = useState<string | null>(null);
  const [refundRequestError, setRefundRequestError] = useState<string | null>(null);
  const [accountName, setAccountName] = useState(riderProfile.name);
  const [accountEmail, setAccountEmail] = useState(riderProfile.email);
  const [accountAddress, setAccountAddress] = useState(riderProfile.address);
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountFeedback, setAccountFeedback] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState('');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneRequestBusy, setPhoneRequestBusy] = useState(false);
  const [phoneChangeError, setPhoneChangeError] = useState<string | null>(null);
  const [phoneChangeHint, setPhoneChangeHint] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<
    'overview' | 'account' | 'vehicles' | 'history' | 'refunds' | 'support' | 'settings'
  >('overview');
  const [historySubviewOpen, setHistorySubviewOpen] = useState(false);

  useEffect(() => {
    setAccountName(riderProfile.name);
    setAccountEmail(riderProfile.email);
    setAccountAddress(riderProfile.address);
  }, [riderProfile.name, riderProfile.email, riderProfile.address]);

  const myRefunds = refunds.filter((r) => r.riderId === riderProfile.id);
  const mySOS = sosRequests.filter((s) => s.riderId === riderProfile.id);
  const filteredMyRefunds = useMemo(() => {
    const query = refundSearch.trim().toLowerCase();
    return myRefunds.filter((refund) => {
      if (refundStatusFilter === 'eligible' && refund.status !== 'none') return false;
      if (refundStatusFilter === 'requested' && !refund.requestedAt) return false;
      if (
        refundStatusFilter === 'resolved' &&
        (!refund.requestedAt || (refund.status !== 'refunded' && refund.status !== 'rejected'))
      ) return false;
      if (
        refundStatusFilter !== 'all' &&
        !['eligible', 'requested', 'resolved'].includes(refundStatusFilter) &&
        refund.status !== refundStatusFilter
      ) {
        return false;
      }
      if (!query) return true;
      return [
        refund.code,
        refund.sosCode,
        refund.reason,
        refund.eligibility,
        refund.status,
        refund.reviewNote,
      ]
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  }, [myRefunds, refundSearch, refundStatusFilter]);
  const refundPager = usePagination(filteredMyRefunds, 5, [refundSearch, refundStatusFilter]);
  const requestedRefundsCount = myRefunds.filter((refund) => Boolean(refund.requestedAt)).length;
  const pendingRefundsCount = myRefunds.filter((refund) => refund.status === 'initiated').length;
  const resolvedRefundsCount = myRefunds.filter(
    (refund) => refund.requestedAt && (refund.status === 'refunded' || refund.status === 'rejected')
  ).length;
  const activeTicket = supportTickets[0];
  const profileSections = [
    {
      id: 'account' as const,
      label: 'Personal information',
      detail: 'Name, phone number, email and address',
      icon: User,
    },
    {
      id: 'vehicles' as const,
      label: 'My vehicles',
      detail: `${vehicles.length} saved`,
      icon: Bike,
    },
    {
      id: 'history' as const,
      label: 'My rides & service history',
      detail: `${mySOS.length} SOS requests · ${history.length} service records`,
      icon: Clock3,
    },
    {
      id: 'refunds' as const,
      label: 'Refund requests',
      detail: `${requestedRefundsCount} requested · ${resolvedRefundsCount} resolved`,
      icon: ReceiptText,
    },
    {
      id: 'support' as const,
      label: 'Help & support',
      detail: activeTicket ? `Ticket ${activeTicket.displayId}` : 'Support tickets and help',
      icon: Headphones,
    },
    {
      id: 'settings' as const,
      label: 'Settings',
      detail: 'Theme, locality, language and alerts',
      icon: Settings,
    },
  ];

  const handleRefundRequest = async (sosRequestId: string) => {
    setRequestingRefundId(sosRequestId);
    setRefundRequestError(null);
    try {
      await requestRefund(sosRequestId);
    } catch (error) {
      setRefundRequestError(error instanceof Error ? error.message : 'Unable to submit the refund request.');
    } finally {
      setRequestingRefundId(null);
    }
  };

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

  const handleSaveAccount = async (event: React.FormEvent) => {
    event.preventDefault();
    setAccountSaving(true);
    setAccountFeedback(null);
    try {
      await saveRiderAccount({ name: accountName, email: accountEmail, address: accountAddress });
      setAccountFeedback('Profile details saved.');
    } catch (error) {
      setAccountFeedback(error instanceof Error ? error.message : 'Unable to save profile details.');
    } finally {
      setAccountSaving(false);
    }
  };

  const handleRequestPhoneOtp = async () => {
    setPhoneRequestBusy(true);
    setPhoneChangeError(null);
    setPhoneChangeHint(null);
    try {
      const result = await requestRiderPhoneChangeOtp('+91', phoneDraft);
      if (!result.sent && !result.devOtpHint) {
        throw new Error('The verification code could not be delivered. Try again shortly.');
      }
      setPhoneOtpSent(true);
      setPhoneChangeHint(
        `Verification code sent to ${result.maskedPhone}.${result.devOtpHint ? ` Dev code: ${result.devOtpHint}` : ''}`
      );
    } catch (error) {
      setPhoneChangeError(error instanceof Error ? error.message : 'Unable to send a verification code.');
    } finally {
      setPhoneRequestBusy(false);
    }
  };

  const handleConfirmPhoneChange = async () => {
    setPhoneRequestBusy(true);
    setPhoneChangeError(null);
    try {
      await confirmRiderPhoneChange('+91', phoneDraft, phoneOtp);
      setPhoneDraft('');
      setPhoneOtp('');
      setPhoneOtpSent(false);
      setPhoneChangeHint('Phone number updated and verified.');
    } catch (error) {
      setPhoneChangeError(error instanceof Error ? error.message : 'Unable to verify this phone number.');
    } finally {
      setPhoneRequestBusy(false);
    }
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
    <div className="space-y-4">
      {activeSection === 'overview' ? (
        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">Profile</h2>
          <button
            type="button"
            onClick={() => setActiveSection('account')}
            className="flex min-h-[92px] w-full items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left shadow-sm"
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[var(--primary)]/45 bg-[var(--surface-secondary)] text-[var(--primary)]">
              <User className="h-7 w-7" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-display text-base font-bold text-[var(--text-primary)]">
                {riderProfile.name || 'Rider'}
              </span>
              <span className="mt-1 block truncate text-sm text-[var(--text-secondary)]">
                {riderProfile.phone}
              </span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" />
          </button>
          <nav
            aria-label="Profile sections"
            className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 shadow-sm"
          >
            {profileSections.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setHistorySubviewOpen(false);
                    setActiveSection(item.id);
                  }}
                  className="flex min-h-[76px] w-full items-center gap-4 border-b border-[var(--border)] py-3 text-left last:border-b-0"
                >
                  <Icon className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-[var(--text-primary)]">{item.label}</span>
                    <span className="mt-1 block truncate text-xs text-[var(--text-secondary)]">{item.detail}</span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" />
                </button>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={() => void logout()}
            className="min-h-[44px] w-full rounded-xl border border-[var(--danger)]/30 text-sm font-semibold text-[var(--danger)]"
          >
            Sign Out
          </button>
        </div>
      ) : (activeSection !== 'history' || !historySubviewOpen) ? (
        <div className="flex min-h-[44px] items-center gap-3">
          <button
            type="button"
            aria-label="Back to profile"
            onClick={() => {
              setHistorySubviewOpen(false);
              setActiveSection('overview');
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--primary)]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
            {profileSections.find((section) => section.id === activeSection)?.label}
          </h2>
        </div>
      ) : null}

      {(activeSection === 'vehicles' || activeSection === 'history') && (
        <RiderVehiclesAndHistory
          key={activeSection}
          initialTab={activeSection === 'vehicles' ? 'vehicles' : 'history-menu'}
          onBookService={onBookService || (() => {})}
          onSubpageChange={setHistorySubviewOpen}
        />
      )}

      {/* Account, Theme, Permissions, Language */}
      {(activeSection === 'account' || activeSection === 'settings') && (
      <div className="space-y-4">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4">
          {activeSection === 'account' && (
          <>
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

          <form onSubmit={(event) => void handleSaveAccount(event)} className="space-y-3 border-t border-[var(--border)] pt-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs text-[var(--text-secondary)]">
                Full name
                <input
                  type="text"
                  autoComplete="name"
                  value={accountName}
                  onChange={(event) => setAccountName(event.target.value)}
                  minLength={2}
                  maxLength={80}
                  required
                  className="mt-1 h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                />
              </label>
              <label className="text-xs text-[var(--text-secondary)]">
                Email
                <input
                  type="email"
                  autoComplete="email"
                  value={accountEmail}
                  onChange={(event) => setAccountEmail(event.target.value)}
                  maxLength={254}
                  className="mt-1 h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-[var(--text-primary)]"
                />
              </label>
            </div>
            <label className="block text-xs text-[var(--text-secondary)]">
              Default address
              <textarea
                value={accountAddress}
                onChange={(event) => setAccountAddress(event.target.value)}
                minLength={4}
                maxLength={240}
                rows={2}
                required
                className="mt-1 w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 text-[var(--text-primary)]"
              />
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={accountSaving}
                className="min-h-[40px] rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-white disabled:opacity-50"
              >
                {accountSaving ? 'Saving…' : 'Save profile'}
              </button>
              {accountFeedback && <span role="status" className="text-[11px] text-[var(--text-secondary)]">{accountFeedback}</span>}
            </div>
          </form>

          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <label className="block text-xs font-semibold text-[var(--text-primary)]">
              Change phone number (verification required)
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="flex min-w-0 flex-1">
                <span className="inline-flex h-11 items-center rounded-l-xl border border-r-0 border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-secondary)]">+91</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  value={phoneDraft}
                  onChange={(event) => setPhoneDraft(event.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="New 10-digit mobile number"
                  aria-label="New phone number"
                  className="h-11 min-w-0 flex-1 rounded-r-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]"
                />
              </div>
              <button
                type="button"
                disabled={phoneRequestBusy || phoneDraft.length !== 10}
                onClick={() => void handleRequestPhoneOtp()}
                className="min-h-[42px] rounded-xl border border-[var(--border)] px-3 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50"
              >
                {phoneRequestBusy ? 'Please wait…' : 'Send verification code'}
              </button>
            </div>
            {phoneOtpSent && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={phoneOtp}
                  onChange={(event) => setPhoneOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-digit code"
                  aria-label="Phone verification code"
                  className="h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  disabled={phoneRequestBusy || phoneOtp.length !== 6}
                  onClick={() => void handleConfirmPhoneChange()}
                  className="min-h-[42px] rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-white disabled:opacity-50"
                >
                  Verify &amp; update
                </button>
              </div>
            )}
            {phoneChangeError && <p role="alert" className="text-[11px] text-[var(--danger)]">{phoneChangeError}</p>}
            {phoneChangeHint && <p role="status" className="text-[11px] text-[var(--text-secondary)]">{phoneChangeHint}</p>}
          </div>
          </>
          )}

          {activeSection === 'settings' && (
          <>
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
          </>
          )}
        </div>
      </div>
      )}

      {activeSection === 'refunds' && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
                SOS Refund Requests
              </h4>
              <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                Refund requests are available only for eligible SOS failures.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: 'Eligible', value: myRefunds.filter((refund) => refund.status === 'none').length },
              { label: 'Requested', value: requestedRefundsCount },
              { label: 'Awaiting Review', value: pendingRefundsCount },
              { label: 'Resolved', value: resolvedRefundsCount },
            ].map((metric) => (
              <div key={metric.label} className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  {metric.label}
                </div>
                <div className="mt-1 font-mono-num text-lg font-bold text-[var(--text-primary)]">{metric.value}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="search"
              value={refundSearch}
              onChange={(event) => setRefundSearch(event.target.value)}
              placeholder="Search refund, SOS, reason, or note"
              aria-label="Search refund history"
              className="h-10 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]"
            />
            <select
              aria-label="Filter refund history"
              value={refundStatusFilter}
              onChange={(event) => setRefundStatusFilter(event.target.value)}
              className="h-10 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]"
            >
              <option value="all">All refunds</option>
              <option value="eligible">Eligible / not requested</option>
              <option value="requested">Requested by me</option>
              <option value="initiated">Awaiting review</option>
              <option value="processing">Processing</option>
              <option value="resolved">Resolved</option>
              <option value="failed">Provider failed</option>
            </select>
          </div>

          {refundRequestError && (
            <div role="alert" className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]">
              {refundRequestError}
            </div>
          )}

          {refundPager.pagedItems.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--text-secondary)]">
              No refund eligibility or request records match this filter.
            </p>
          ) : (
            <div className="space-y-2">
              {refundPager.pagedItems.map((refund) => (
                <div key={refund.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-mono-num font-bold text-[var(--primary)]">
                        {refund.code || 'Eligible SOS'} · {refund.sosCode || formatOrgSerial('SOS', 1, refund.sosRequestId)}
                      </div>
                      <div className="mt-1 font-semibold text-[var(--text-primary)]">{refund.reason}</div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{refund.eligibility}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono-num font-bold text-[var(--text-primary)]">₹{refund.amount}</div>
                      <div className="mt-1 font-semibold uppercase text-[var(--text-secondary)]">
                        {refund.status === 'none' ? 'eligible · not requested' : refund.status}
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 border-t border-[var(--border)] pt-2 text-[11px] text-[var(--text-secondary)]">
                    {refund.requestedAt ? (
                      <div>Requested {new Date(refund.requestedAt).toLocaleString()}</div>
                    ) : (
                      <div>No refund request submitted yet.</div>
                    )}
                    {refund.requestNote && <div>Your note: {refund.requestNote}</div>}
                    {refund.reviewedAt && (
                      <div>
                        Reviewed {new Date(refund.reviewedAt).toLocaleString()}
                        {refund.reviewerName ? ` by ${refund.reviewerName}` : ''}
                      </div>
                    )}
                    {refund.reviewNote && <div>Superadmin note: {refund.reviewNote}</div>}
                    {refund.failureReason && <div className="text-[var(--danger)]">Payment provider: {refund.failureReason}</div>}
                  </div>
                  {refund.status === 'none' && (
                    <button
                      type="button"
                      disabled={requestingRefundId === refund.sosRequestId}
                      onClick={() => void handleRefundRequest(refund.sosRequestId)}
                      className="mt-2 min-h-[40px] rounded-xl bg-[var(--primary)] px-4 py-2 font-semibold text-white disabled:opacity-50"
                    >
                      {requestingRefundId === refund.sosRequestId ? 'Submitting…' : 'Request SOS fee refund'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <PaginationBar
            page={refundPager.page}
            pageSize={refundPager.pageSize}
            totalItems={refundPager.totalItems}
            onPageChange={refundPager.setPage}
            onPageSizeChange={refundPager.setPageSize}
          />
        </div>
      )}

      {activeSection === 'settings' && (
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
      )}

      {/* Support Chat & Tickets */}
      {activeSection === 'support' && (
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
      )}
    </div>
  );
};
