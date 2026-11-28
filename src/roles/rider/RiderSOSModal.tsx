import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Crosshair,
  MapPin,
  Phone,
  RefreshCw,
  Share2,
  ShieldAlert,
  Star,
  Wallet,
} from 'lucide-react';
import { haversineKm, useAppState } from '../../context/AppStateContext';
import { HYDERABAD_AREAS, IMAGES } from '../../data/seedData';
import { nativeBridge } from '../../services/nativeBridge';
import { BottomSheet } from '../../components/mobile/BottomSheet';
import { HyderabadMap } from '../../components/maps/HyderabadMap';
import { Motorcycle3D } from '../../components/three/Motorcycle3D';

interface RiderSOSModalProps {
  open: boolean;
  onClose: () => void;
  initialIssue?: string;
}

const QUICK_ISSUES = [
  'Bike stopped suddenly',
  'Rear tyre punctured',
  'Battery dead / not cranking',
  'Chain snapped / came off',
  'Engine overheating',
];

export const RiderSOSModal: React.FC<RiderSOSModalProps> = ({
  open,
  onClose,
  initialIssue = 'Bike stopped suddenly',
}) => {
  const {
    demoMode,
    vehicles,
    selectedVehicleId,
    riderProfile,
    setRiderArea,
    updateRiderProfile,
    outlets,
    sosRequests,
    activeRiderSOS,
    createSOSRequest,
    rejectSOSRequest,
    cancelSOSRequest,
    rateSOSRequest,
    retrySOSDispatch,
    setActiveRole,
  } = useAppState();

  const [issue, setIssue] = useState(initialIssue);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Card'>('UPI');
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);
  const [ratingVal, setRatingVal] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [sharedToast, setSharedToast] = useState(false);

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];
  const latestRiderSOS =
    activeRiderSOS || sosRequests.find((s) => s.riderId === riderProfile.id && s.status !== 'cancelled');

  const assignedGarage = latestRiderSOS?.currentGarageId
    ? outlets.find((o) => o.id === latestRiderSOS.currentGarageId)
    : undefined;

  const handleConfirmSOS = () => {
    createSOSRequest(issue.trim() || 'Roadside mechanical breakdown', paymentMethod);
  };

  const handleAcquireGPS = async () => {
    setLocatingGps(true);
    setGpsStatusMsg(null);
    const res = await nativeBridge.requestLocation();
    setLocatingGps(false);
    if (!res.ok) {
      setGpsStatusMsg(res.error || 'Location unavailable. Select your Hyderabad locality manually.');
      return;
    }
    const nearest = HYDERABAD_AREAS.map((a) => ({
      area: a,
      dist: haversineKm(res.lat!, res.lng!, a.lat, a.lng),
    })).sort((a, b) => a.dist - b.dist)[0];
    if (nearest) setRiderArea(nearest.area.name);
    updateRiderProfile({ gpsAccuracy: res.accuracy || 12 });
    setGpsStatusMsg(`GPS confirmed (±${res.accuracy || 12}m) near ${nearest?.area.name || riderProfile.area}.`);
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      title={latestRiderSOS ? `Emergency Dispatch · ${latestRiderSOS.id}` : 'Confirm Roadside SOS'}
      subtitle={
        selectedVehicle
          ? `${selectedVehicle.brand} ${selectedVehicle.model} · ${selectedVehicle.regNumber}`
          : 'Add a two-wheeler in Fleet before dispatching SOS'
      }
    >
      <div className="space-y-4">
        {/* STEP 1: CONFIRMATION SCREEN */}
        {!latestRiderSOS && (
          <>
            <div className="rounded-2xl border border-[var(--warning)]/40 bg-[var(--warning)]/10 p-3.5 text-xs">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-[var(--warning)] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    Roadside Mechanical Assistance Only
                  </p>
                  <p className="text-[var(--text-secondary)] mt-0.5">
                    For road accidents or medical emergencies, call{' '}
                    <span className="font-mono-num text-[var(--text-primary)] font-semibold">112 / 108 Ambulance</span>.
                  </p>
                </div>
              </div>
            </div>

            {/* GPS Location Check */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <MapPin className="w-4 h-4 text-[var(--primary)]" />
                  <span>Pickup Location</span>
                </div>
                <button
                  type="button"
                  disabled={locatingGps}
                  onClick={handleAcquireGPS}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--primary)] min-h-[34px]"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{locatingGps ? 'Locating...' : 'Refresh GPS'}</span>
                </button>
              </div>

              {gpsStatusMsg && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text-primary)]">
                  {gpsStatusMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    Hyderabad Locality
                  </label>
                  <select
                    value={riderProfile.area}
                    onChange={(e) => setRiderArea(e.target.value)}
                    className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text-primary)]"
                  >
                    {HYDERABAD_AREAS.map((a) => (
                      <option key={a.name} value={a.name}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    GPS Accuracy
                  </label>
                  <div className="h-11 flex items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-mono-num font-semibold text-[var(--success)]">
                    ±{riderProfile.gpsAccuracy}m · Locked
                  </div>
                </div>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{riderProfile.address}</p>
            </div>

            {/* Issue Chips */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[var(--text-primary)]">
                What happened to your bike?
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_ISSUES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setIssue(q)}
                    className={`rounded-xl px-3 py-2 text-xs font-medium min-h-[38px] transition-colors ${
                      issue === q
                        ? 'bg-[var(--primary)] text-white'
                        : 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border)]'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={issue}
                onChange={(e) => setIssue(e.target.value)}
                placeholder="Describe breakdown symptoms..."
                className="w-full h-12 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
              />
            </div>

            {/* Transparent Fee Breakdown */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Transparent SOS Pricing
                </span>
                <span className="text-[11px] font-semibold text-[var(--success)]">
                  {demoMode ? 'Demo Payment Simulation' : 'Pre-Verified Pricing'}
                </span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">BIKE SOS Dispatch &amp; Tracking Fee</span>
                  <span className="font-mono-num font-bold text-[var(--text-primary)]">₹50</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">Garage Visit (paid directly to garage)</span>
                  <span className="font-mono-num text-[var(--text-primary)]">₹250 (first 5 km) + ₹10/km</span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] pt-1.5 border-t border-[var(--border)]">
                  The ₹50 BIKE SOS fee is automatically refunded if no garage accepts or if the mechanic cannot service your bike on-site.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                {(['UPI', 'Card'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold min-h-[44px] ${
                      paymentMethod === m
                        ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Pay ₹50 via {m}</span>
                  </button>
                ))}
              </div>
            </div>

            {!selectedVehicle && (
              <div className="rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]">
                Please add at least one bike or scooter in the History → Vehicles tab before triggering SOS.
              </div>
            )}

            <button
              type="button"
              disabled={!selectedVehicle}
              onClick={handleConfirmSOS}
              className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#D92732] to-[#A91F29] text-sm font-bold text-white shadow-lg disabled:opacity-50"
            >
              Confirm &amp; Send SOS Now (₹50)
            </button>
          </>
        )}

        {/* STEP 2 & 3: OFFERED / 30-SEC COUNTDOWN */}
        {latestRiderSOS && latestRiderSOS.status === 'offered' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center rounded-2xl border border-[var(--primary)]/40 bg-[var(--surface-secondary)] p-4">
              <div className="sm:col-span-5">
                <Motorcycle3D
                  category={selectedVehicle?.category || 'sport'}
                  accentColor="#D92732"
                  emergencyPulse
                  interactive={false}
                  className="w-full h-36"
                  fallbackImage={selectedVehicle?.imageUrl || IMAGES.sport}
                />
              </div>
              <div className="sm:col-span-7 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--primary)]">
                    Attempt #{latestRiderSOS.attemptNumber} of {latestRiderSOS.eligibleGarageIds.length}
                  </span>
                  <span className="font-mono-num text-lg font-bold text-[var(--primary)]">
                    {latestRiderSOS.countdownSeconds}s
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Offering to {assignedGarage?.name}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {assignedGarage?.area} · {latestRiderSOS.garageDistanceKm} km away · ETA {latestRiderSOS.etaMinutes} min
                </p>
                <div className="w-full h-2 rounded-full bg-[var(--surface)] overflow-hidden border border-[var(--border)]">
                  <div
                    className="h-full bg-[var(--primary)] transition-all duration-1000"
                    style={{ width: `${(latestRiderSOS.countdownSeconds / 30) * 100}%` }}
                  />
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Auto-cascades to the next nearest SOS-enabled garage if unanswered within 30s.
                </p>
              </div>
            </div>

            <HyderabadMap
              activeSOS={latestRiderSOS}
              outlets={outlets.filter((o) => o.type === 'garage')}
              className="h-52"
            />

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3.5 space-y-2.5">
              <div className="flex flex-wrap gap-2">
                {demoMode && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        setActiveRole('garage');
                      }}
                      className="rounded-xl bg-[var(--success)] px-3.5 py-2 text-xs font-semibold text-white min-h-[40px]"
                    >
                      Open Garage Account to Respond
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        assignedGarage &&
                        rejectSOSRequest(latestRiderSOS.id, assignedGarage.id, 'Simulated garage decline')
                      }
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] min-h-[40px]"
                    >
                      Skip to Next Garage
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setShowCancelPrompt((v) => !v)}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] min-h-[40px]"
                >
                  Cancel SOS
                </button>
              </div>

              {showCancelPrompt && (
                <div className="flex gap-2 pt-2">
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Reason (e.g. Bike restarted)"
                    className="flex-1 h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      cancelSOSRequest(latestRiderSOS.id, cancelReason || 'Rider cancelled request');
                      setShowCancelPrompt(false);
                    }}
                    className="rounded-xl bg-[var(--danger)] px-4 text-xs font-semibold text-white min-h-[44px]"
                  >
                    Confirm
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 4 & 5: ACCEPTED / EN ROUTE / ARRIVED / INSPECTING / TOWING */}
        {latestRiderSOS &&
          ['accepted', 'en_route', 'arrived', 'inspecting', 'repair_possible', 'towing_required'].includes(
            latestRiderSOS.status
          ) && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--success)]/45 bg-[var(--surface-secondary)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[var(--success)] uppercase tracking-wider">
                    {latestRiderSOS.status.replace(/_/g, ' ')}
                  </div>
                  <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                    {assignedGarage?.name}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Mechanic: <span className="text-[var(--text-primary)] font-semibold">{latestRiderSOS.assignedMechanicName}</span> ·{' '}
                    {latestRiderSOS.garageDistanceKm} km · ETA{' '}
                    <span className="font-mono-num text-[var(--text-primary)] font-semibold">
                      {latestRiderSOS.etaMinutes} min
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`tel:${assignedGarage?.phone}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] min-h-[42px]"
                  >
                    <Phone className="w-3.5 h-3.5 text-[var(--success)]" />
                    <span>Call Mechanic</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setSharedToast(true);
                      window.setTimeout(() => setSharedToast(false), 3000);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] min-h-[42px]"
                  >
                    <Share2 className="w-3.5 h-3.5 text-[var(--primary)]" />
                    <span>Share Live Location</span>
                  </button>
                </div>
              </div>

              {sharedToast && (
                <div className="rounded-xl bg-[var(--success)]/12 border border-[var(--success)]/35 px-3.5 py-2.5 text-xs text-[var(--success)] font-medium">
                  Live tracking link shared with trusted contact: {riderProfile.trustedContact}
                </div>
              )}

              <HyderabadMap
                activeSOS={latestRiderSOS}
                outlets={outlets.filter((o) => o.type === 'garage')}
                className="h-56"
              />

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Live Assistance Timeline
                  </span>
                  {demoMode && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        setActiveRole('garage');
                      }}
                      className="text-xs font-semibold text-[var(--primary)] hover:underline"
                    >
                      Update in Garage App →
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  {latestRiderSOS.timeline.map((ev, i) => (
                    <div key={i} className="flex items-start gap-3 text-xs">
                      <span className="font-mono-num text-[11px] text-[var(--text-secondary)] shrink-0 mt-0.5">
                        {ev.time}
                      </span>
                      <div>
                        <div className="font-semibold text-[var(--text-primary)]">{ev.label}</div>
                        <div className="text-[var(--text-secondary)]">{ev.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        {/* STEP 6: REPAIR COMPLETED */}
        {latestRiderSOS && latestRiderSOS.status === 'repair_completed' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--success)]/45 bg-[var(--success)]/10 p-4 flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-[var(--success)] shrink-0" />
              <div>
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Roadside Assistance Completed
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Vehicle history updated · Assisted by {assignedGarage?.name}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 space-y-2.5 text-xs">
              <div className="font-semibold text-[var(--text-primary)] pb-1.5 border-b border-[var(--border)]">
                Separate Payment Summary
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">
                  BIKE SOS Platform Fee ({latestRiderSOS.paymentMethod || 'UPI'})
                </span>
                <span className="font-mono-num font-bold text-[var(--success)]">₹50 · Settled</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">
                  Garage Visit ({latestRiderSOS.garageDistanceKm} km · ₹250 + ₹{latestRiderSOS.extraKmFee} extra)
                </span>
                <span className="font-mono-num font-bold text-[var(--text-primary)]">
                  ₹{latestRiderSOS.totalGarageFee}
                </span>
              </div>
              <div className="pt-2 border-t border-[var(--border)] text-[11px] text-[var(--text-secondary)]">
                Pay ₹{latestRiderSOS.totalGarageFee} + replaced spares directly to {assignedGarage?.name}.
              </div>
            </div>

            {!latestRiderSOS.rating ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 space-y-3">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  Rate Mechanic &amp; Garage
                </div>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRatingVal(n)}
                      className={`h-11 w-11 flex items-center justify-center rounded-xl border ${
                        ratingVal >= n
                          ? 'border-[var(--warning)] bg-[var(--warning)]/15 text-[var(--warning)]'
                          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <Star className="w-4 h-4 fill-current" />
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Share feedback on arrival time & repair quality..."
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  onClick={() =>
                    rateSOSRequest(latestRiderSOS.id, ratingVal, reviewText || 'Prompt roadside rescue.')
                  }
                  className="w-full h-11 rounded-xl bg-[var(--success)] text-xs font-bold text-white"
                >
                  Submit Rating &amp; Close
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--success)]/35 bg-[var(--success)]/10 p-3 text-xs font-medium text-[var(--success)]">
                Thank you! Rated {latestRiderSOS.rating}/5 stars. Saved in Vehicle Service History.
              </div>
            )}
          </div>
        )}

        {/* STEP 7: FAILED / UNABLE TO SERVICE -> ₹50 REFUND TRACKER */}
        {latestRiderSOS &&
          ['failed_no_garage', 'unable_to_service'].includes(latestRiderSOS.status) && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--danger)]/45 bg-[var(--danger)]/10 p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[var(--danger)] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                    {latestRiderSOS.status === 'failed_no_garage'
                      ? 'No Garage Available Right Now'
                      : 'Mechanic Unable to Service On-Site'}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">{latestRiderSOS.refundReason}</p>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    ₹50 BIKE SOS Fee Refund Tracker
                  </span>
                  <span className="font-mono-num text-xs font-bold text-[var(--success)] uppercase">
                    {latestRiderSOS.refundStatus.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                  {(['initiated', 'processing', 'refunded'] as const).map((stepName) => {
                    const active =
                      latestRiderSOS.refundStatus === stepName ||
                      (latestRiderSOS.refundStatus === 'processing' && stepName === 'initiated') ||
                      latestRiderSOS.refundStatus === 'refunded';
                    return (
                      <div
                        key={stepName}
                        className={`rounded-xl border py-2.5 capitalize ${
                          active
                            ? 'border-[var(--success)] bg-[var(--success)]/12 text-[var(--success)] font-bold'
                            : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {stepName}
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Only the ₹50 BIKE SOS fee is covered by automatic refund. Direct garage service charges are not charged if unserviced.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => retrySOSDispatch(latestRiderSOS.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-xs font-semibold text-white min-h-[44px]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry SOS Dispatch</span>
                </button>
                {demoMode && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      setActiveRole('admin');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] min-h-[44px]"
                  >
                    <Clock className="w-3.5 h-3.5 text-[var(--warning)]" />
                    <span>View Refund in Admin Queue</span>
                  </button>
                )}
              </div>
            </div>
          )}
      </div>
    </BottomSheet>
  );
};
