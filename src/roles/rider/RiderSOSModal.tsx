import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Crosshair,
  MapPin,
  Phone,
  Share2,
  ShieldAlert,
  Star,
  Wallet,
} from 'lucide-react';
import { haversineKm, roadDistanceKm, useAppState } from '../../context/AppStateContext';
import { HYDERABAD_AREAS, IMAGES } from '../../data/seedData';
import { nativeBridge } from '../../services/nativeBridge';
import { BottomSheet } from '../../components/mobile/BottomSheet';
import { Motorcycle3D } from '../../components/three/Motorcycle3D';
import { apiClient } from '../../services/apiClient';
import { openRazorpayCheckout, RazorpayPaymentResponse } from '../../services/razorpayCheckout';
import { formatOrgSerial } from '../../utils/serial';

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

const GooglePickupMap: React.FC<{ lat: number; lng: number; area: string }> = ({ lat, lng, area }) => {
  const coordinates = `${lat},${lng}`;
  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(coordinates)}&z=15&output=embed`;
  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coordinates)}`;
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      <iframe
        title={`SOS pickup location near ${area}`}
        src={embedUrl}
        className="h-full min-h-52 w-full border-0"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
      />
      <a
        href={directionsUrl}
        target="_blank"
        rel="noreferrer"
        className="block border-t border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--primary)]"
      >
        Open pickup in Google Maps
      </a>
    </div>
  );
};

function createSosIdempotencyKey(): string {
  const identifier =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  return `sos-${identifier}`;
}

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
    updateRiderLocation,
    outlets,
    sosRequests,
    activeRiderSOS,
    createSOSRequest,
    rejectSOSRequest,
    cancelSOSRequest,
    rateSOSRequest,
    retrySOSDispatch,
    requestRefund,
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
  const [cancelBusy, setCancelBusy] = useState(false);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [sharedToast, setSharedToast] = useState(false);
  const [sosQuote, setSosQuote] = useState<{
    riderSosFeeInr: number;
    roadDistanceKm: number;
    garageBaseFeeInr: number;
    extraKmBilled: number;
    extraKmFeeInr: number;
    totalGarageFeeInr: number;
    estimatedEtaMinutes: number;
  } | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [startingNewSos, setStartingNewSos] = useState(false);
  const [retryingDispatch, setRetryingDispatch] = useState(false);
  const [requestingRefund, setRequestingRefund] = useState(false);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const gpsRequestedForOpen = useRef(false);
  const paymentAttemptKey = useRef<string | null>(null);
  const paymentSuccess = useRef<RazorpayPaymentResponse | null>(null);
  const previousSosStatus = useRef<{ id: string; status: string } | null>(null);

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];
  const latestRiderRequest = sosRequests.find((s) => s.riderId === riderProfile.id);
  const cancelledRefundPending =
    latestRiderRequest?.status === 'cancelled' &&
    latestRiderRequest.bikeSosFeePaid &&
    !latestRiderRequest.hasAssignment &&
    latestRiderRequest.refundStatus !== 'refunded';
  const latestRiderSOS =
    activeRiderSOS ||
    (!startingNewSos && (latestRiderRequest?.status !== 'cancelled' || cancelledRefundPending)
      ? latestRiderRequest
      : undefined);

  useEffect(() => {
    if (activeRiderSOS) setStartingNewSos(false);
  }, [activeRiderSOS?.id]);

  useEffect(() => {
    if (!latestRiderSOS) {
      previousSosStatus.current = null;
      return;
    }
    const previous = previousSosStatus.current;
    if (previous?.id === latestRiderSOS.id && previous.status !== latestRiderSOS.status) {
      if (latestRiderSOS.status === 'accepted') setSuccessToast('A garage accepted your SOS request.');
      if (latestRiderSOS.status === 'failed_no_garage') {
        setSuccessToast('No garage accepted yet. Retry with your existing payment or request a refund.');
      }
      if (latestRiderSOS.status === 'repair_completed') {
        setSuccessToast('Roadside assistance is complete. You can start another SOS when needed.');
      }
      if (latestRiderSOS.status === 'cancelled' && latestRiderSOS.refundEligibility) {
        setSuccessToast('SOS cancelled before garage acceptance. Your paid fee can be submitted for refund review.');
      }
    }
    previousSosStatus.current = { id: latestRiderSOS.id, status: latestRiderSOS.status };
  }, [latestRiderSOS?.id, latestRiderSOS?.status]);

  const handleStartAnotherSOS = () => {
    setStartingNewSos(true);
    setIssue(initialIssue);
    setPaymentError(null);
    paymentAttemptKey.current = null;
    paymentSuccess.current = null;
  };

  const assignedGarage = latestRiderSOS?.currentGarageId
    ? outlets.find((o) => o.id === latestRiderSOS.currentGarageId)
    : undefined;

  const nearestSosGarage = useMemo(
    () =>
      outlets
        .filter((outlet) => outlet.type === 'garage' && outlet.sosEnabled && outlet.verificationStatus === 'approved')
        .map((outlet) => ({
          outlet,
          roadDistance: roadDistanceKm(haversineKm(riderProfile.lat, riderProfile.lng, outlet.lat, outlet.lng)),
        }))
        .sort((a, b) => a.roadDistance - b.roadDistance)[0],
    [outlets, riderProfile.lat, riderProfile.lng]
  );
  const sosFeeLabel = demoMode
    ? '₹50'
    : sosQuote
      ? `₹${sosQuote.riderSosFeeInr}`
      : quoteLoading
        ? 'Loading quote'
        : 'Quote unavailable';
  const feePaymentStatus =
    latestRiderSOS?.refundStatus === 'refunded' || latestRiderSOS?.sosFeePayment?.status === 'REFUNDED'
      ? 'Refunded'
      : latestRiderSOS?.sosFeePayment?.status === 'CAPTURED' || latestRiderSOS?.bikeSosFeePaid
        ? 'Paid'
        : 'Payment pending';

  useEffect(() => {
    if (!successToast) return;
    const timer = window.setTimeout(() => setSuccessToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [successToast]);

  useEffect(() => {
    if (!open || demoMode) return;
    setSosQuote(null);
    if (!nearestSosGarage) {
      setQuoteLoading(false);
      setQuoteError(null);
      return;
    }
    let active = true;
    setQuoteLoading(true);
    setQuoteError(null);
    setSosQuote(null);
    apiClient
      .getSosQuote(nearestSosGarage.roadDistance)
      .then(({ quote }) => {
        if (active) setSosQuote(quote);
      })
      .catch((error: unknown) => {
        if (active) setQuoteError(error instanceof Error ? error.message : 'Unable to load SOS pricing.');
      })
      .finally(() => {
        if (active) setQuoteLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, demoMode, nearestSosGarage]);

  const handleConfirmSOS = async () => {
    if (paymentBusy) return;
    setPaymentBusy(true);
    setPaymentError(null);
    try {
      const issueSummary = issue.trim() || 'Roadside mechanical breakdown';
      if (demoMode) {
        const result = await createSOSRequest(issueSummary, paymentMethod);
        setSuccessToast(
          result.status === 'FAILED_NO_GARAGE'
            ? 'No garage is available yet. Retry this SOS or request a refund; no second payment is needed.'
            : 'SOS request sent to nearby garages.'
        );
        setStartingNewSos(false);
        return;
      }

      if (!sosQuote) throw new Error('Wait for the server SOS fee quote before continuing.');
      const idempotencyKey = paymentAttemptKey.current || createSosIdempotencyKey();
      paymentAttemptKey.current = idempotencyKey;
      const { payment, razorpayOrder } = await apiClient.createPaymentOrder({
        purpose: 'SOS_FEE',
        referenceId: idempotencyKey,
        idempotencyKey: `sos-fee-${idempotencyKey}`,
      });

      if (payment.purpose !== 'SOS_FEE' || payment.referenceId !== idempotencyKey) {
        throw new Error('The payment response does not match this SOS request.');
      }

      if (payment.status !== 'CAPTURED') {
        let response = paymentSuccess.current;
        if (!response) {
          if (!razorpayOrder) throw new Error('Razorpay did not return checkout details.');
          if (
            razorpayOrder.orderId !== payment.razorpayOrderId ||
            razorpayOrder.amountPaise !== payment.amountInr * 100 ||
            razorpayOrder.currency !== payment.currency
          ) {
            throw new Error('Razorpay checkout details do not match the stored payment.');
          }
          if (payment.amountInr !== sosQuote.riderSosFeeInr) {
            const latestQuote = await apiClient.getSosQuote(nearestSosGarage?.roadDistance || 5);
            setSosQuote(latestQuote.quote);
            paymentAttemptKey.current = null;
            throw new Error('The SOS fee changed. Review the updated quote before paying.');
          }
          response = await openRazorpayCheckout({
            key: razorpayOrder.keyId,
            amount: razorpayOrder.amountPaise,
            currency: razorpayOrder.currency,
            orderId: razorpayOrder.orderId,
            name: 'BIKE SOS',
            customerName: riderProfile.name,
            phone: riderProfile.phone,
            referenceId: idempotencyKey,
          });
          if (response.razorpay_order_id !== razorpayOrder.orderId) {
            throw new Error('The payment response does not match the Razorpay order.');
          }
          paymentSuccess.current = response;
        }

        const verification = await apiClient.verifyPayment({
          paymentId: payment.id,
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        });
        if (verification.payment.status !== 'CAPTURED') {
          throw new Error('Razorpay has not confirmed the SOS payment.');
        }
      }

      const result = await createSOSRequest(issueSummary, paymentMethod, {
        paymentId: payment.id,
        idempotencyKey,
      });
      setSuccessToast(
        result.status === 'FAILED_NO_GARAGE'
          ? 'Payment verified. No garage is available yet; retry this SOS or request a refund without paying again.'
          : 'Payment verified. Your SOS request has been sent to nearby garages.'
      );
      setStartingNewSos(false);
      paymentAttemptKey.current = null;
      paymentSuccess.current = null;
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : 'Unable to complete SOS payment.');
    } finally {
      setPaymentBusy(false);
    }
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
    const area = nearest?.area.name || riderProfile.area;
    try {
      await updateRiderLocation({
        area,
        lat: res.lat!,
        lng: res.lng!,
        accuracy: res.accuracy || 12,
      });
    } catch (error) {
      setGpsStatusMsg(error instanceof Error ? `GPS was acquired but could not be saved: ${error.message}` : 'GPS was acquired but could not be saved.');
      return;
    }
    setGpsStatusMsg(`GPS confirmed (±${res.accuracy || 12}m) near ${nearest?.area.name || riderProfile.area}.`);
  };

  useEffect(() => {
    if (!open) {
      gpsRequestedForOpen.current = false;
      return;
    }
    if (demoMode || gpsRequestedForOpen.current) return;
    gpsRequestedForOpen.current = true;
    void handleAcquireGPS();
  }, [open, demoMode]);

  const handleRetrySOS = async (sosId: string) => {
    setRetryingDispatch(true);
    setOperationError(null);
    try {
      const result = await retrySOSDispatch(sosId);
      setSuccessToast(
        result.status === 'OFFERED'
          ? `Retry sent to ${result.garageName || 'a nearby garage'}. Your existing SOS fee is still paid.`
          : 'No garage is online yet. Your fee remains paid; retry later or request a refund.'
      );
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'Unable to retry this SOS.');
    } finally {
      setRetryingDispatch(false);
    }
  };

  const handleRequestSosRefund = async (sosId: string) => {
    setRequestingRefund(true);
    setOperationError(null);
    try {
      await requestRefund(sosId);
      setSuccessToast('Refund request submitted for review.');
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'Unable to submit the refund request.');
    } finally {
      setRequestingRefund(false);
    }
  };

  const handleCancelSOS = async () => {
    if (!latestRiderSOS) return;
    setCancelBusy(true);
    setOperationError(null);
    try {
      await cancelSOSRequest(latestRiderSOS.id, cancelReason || 'Rider cancelled request');
      setShowCancelPrompt(false);
      setSuccessToast(
        latestRiderSOS.bikeSosFeePaid
          ? 'SOS cancelled before garage acceptance. Your paid SOS fee is eligible for refund review.'
          : 'SOS request cancelled.'
      );
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'Unable to cancel this SOS.');
    } finally {
      setCancelBusy(false);
    }
  };

  const handleRateSOS = async () => {
    if (!latestRiderSOS) return;
    setRatingBusy(true);
    setOperationError(null);
    try {
      await rateSOSRequest(latestRiderSOS.id, ratingVal, reviewText || 'Prompt roadside rescue.');
      setSuccessToast('Thank you. Your rating has been submitted.');
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'Unable to submit your rating.');
    } finally {
      setRatingBusy(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      title={latestRiderSOS ? `Emergency Dispatch · ${formatOrgSerial('SOS', 1, latestRiderSOS.code)}` : 'Confirm Roadside SOS'}
      subtitle={
        selectedVehicle
          ? `${selectedVehicle.brand} ${selectedVehicle.model} · ${selectedVehicle.regNumber}`
          : 'Add a two-wheeler in Fleet before dispatching SOS'
      }
    >
      <div className="space-y-4">
        {successToast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed left-1/2 top-20 z-[10000] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-xl border border-[var(--success)]/35 bg-[var(--surface)] px-4 py-3 text-sm font-semibold text-[var(--success)] shadow-xl"
          >
            {successToast}
          </div>
        )}

        {latestRiderSOS && (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">SOS payment details</p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Razorpay · {latestRiderSOS.sosFeePayment?.orderId || latestRiderSOS.code}
                </p>
                {latestRiderSOS.sosFeePayment?.paymentId && (
                  <p className="mt-1 break-all font-mono-num text-[10px] text-[var(--text-secondary)]">
                    Payment ID: {latestRiderSOS.sosFeePayment.paymentId}
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <p className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
                  ₹{latestRiderSOS.sosFeePayment?.amountInr || latestRiderSOS.bikeSosFee}
                </p>
                <p className={`mt-1 text-[11px] font-bold ${feePaymentStatus === 'Paid' ? 'text-[var(--success)]' : 'text-[var(--warning)]'}`}>
                  {feePaymentStatus}
                </p>
              </div>
            </div>
          </div>
        )}

        {operationError && (
          <p role="alert" className="rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]">
            {operationError}
          </p>
        )}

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
                    {riderProfile.gpsAccuracy > 0
                      ? `±${riderProfile.gpsAccuracy}m · Locked`
                      : 'Manual location · accuracy unavailable'}
                  </div>
                </div>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{riderProfile.address}</p>
              <GooglePickupMap lat={riderProfile.lat} lng={riderProfile.lng} area={riderProfile.area} />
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
                  {demoMode ? 'Demo Payment Simulation' : 'Backend pricing quote'}
                </span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">BIKE SOS Dispatch &amp; Tracking Fee</span>
                  <span className="font-mono-num font-bold text-[var(--text-primary)]">{sosFeeLabel}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">Garage Visit (paid directly to garage)</span>
                  <span className="font-mono-num text-[var(--text-primary)]">
                    {sosQuote
                      ? `₹${sosQuote.garageBaseFeeInr} + ₹${sosQuote.extraKmFeeInr} extra · ₹${sosQuote.totalGarageFeeInr} total`
                      : demoMode
                        ? '₹250 base + distance charge'
                        : quoteLoading
                          ? 'Loading quote...'
                          : 'Unavailable'}
                  </span>
                </div>
                {sosQuote && (
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Estimate for {sosQuote.roadDistanceKm} km · approximately {sosQuote.estimatedEtaMinutes} min.
                    Final route may differ based on the dispatched garage.
                  </p>
                )}
                {!demoMode && quoteError && (
                  <p className="text-[11px] text-[var(--danger)]" role="alert">
                    Unable to load the server quote: {quoteError}
                  </p>
                )}
                {!demoMode && !nearestSosGarage && (
                  <p className="text-[11px] text-[var(--warning)]">
                    No verified SOS-enabled garage is currently available for a distance estimate.
                  </p>
                )}
                <p className="text-[11px] text-[var(--text-secondary)] pt-1.5 border-t border-[var(--border)]">
                  Eligible fees are recorded for refund processing if no garage accepts or the mechanic cannot service your bike on-site.
                </p>
              </div>

              {demoMode ? (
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
                      <span>Demo {m} Payment</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs text-[var(--text-secondary)]">
                  Pay securely with UPI, card, or other available methods. SOS dispatch starts only after the backend verifies payment.
                </p>
              )}
              {paymentError && (
                <p className="text-xs text-[var(--danger)]" role="alert">{paymentError}</p>
              )}
            </div>

            {!selectedVehicle && (
              <div className="rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]">
                Please add at least one bike or scooter in the History → Vehicles tab before triggering SOS.
              </div>
            )}

            <button
              type="button"
              disabled={
                !selectedVehicle ||
                paymentBusy ||
                locatingGps ||
                (!demoMode && (!sosQuote || quoteLoading || Boolean(quoteError)))
              }
              onClick={() => void handleConfirmSOS()}
              className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#D92732] to-[#A91F29] text-sm font-bold text-white shadow-lg disabled:opacity-50"
            >
              {paymentBusy
                ? 'Processing secure payment...'
                : demoMode
                  ? `Confirm & Send SOS Now (${sosFeeLabel})`
                  : `Pay ${sosFeeLabel} & Send SOS`}
            </button>
          </>
        )}

        {/* STEP 2 & 3: OFFERED / 60-SECOND COUNTDOWN */}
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
                    Attempt #{latestRiderSOS.attemptNumber}
                  </span>
                  <span className="font-mono-num text-lg font-bold text-[var(--primary)]">
                    {latestRiderSOS.countdownSeconds}s
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Offering to {assignedGarage?.name || latestRiderSOS.currentGarageName || 'nearby garage'}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {assignedGarage?.area || latestRiderSOS.currentGarageArea || latestRiderSOS.area} · {latestRiderSOS.garageDistanceKm} km away · ETA {latestRiderSOS.etaMinutes} min
                </p>
                <div className="w-full h-2 rounded-full bg-[var(--surface)] overflow-hidden border border-[var(--border)]">
                  <div
                    className="h-full bg-[var(--primary)] transition-all duration-1000"
                    style={{ width: `${(latestRiderSOS.countdownSeconds / 60) * 100}%` }}
                  />
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Auto-cascades to the next nearest online garage if unanswered within 60s.
                </p>
              </div>
            </div>

            <GooglePickupMap lat={latestRiderSOS.lat} lng={latestRiderSOS.lng} area={latestRiderSOS.area} />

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
                    disabled={cancelBusy}
                    onClick={() => void handleCancelSOS()}
                    className="rounded-xl bg-[var(--danger)] px-4 text-xs font-semibold text-white min-h-[44px] disabled:opacity-50"
                  >
                    {cancelBusy ? 'Cancelling...' : 'Confirm'}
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
                    {assignedGarage?.name || latestRiderSOS.currentGarageName || 'Assigned garage'}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {assignedGarage?.area || latestRiderSOS.currentGarageArea || latestRiderSOS.area} · Mechanic: <span className="text-[var(--text-primary)] font-semibold">{latestRiderSOS.assignedMechanicName || 'Assigned mechanic'}</span> ·{' '}
                    {latestRiderSOS.garageDistanceKm} km · ETA{' '}
                    <span className="font-mono-num text-[var(--text-primary)] font-semibold">
                      {latestRiderSOS.etaMinutes} min
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(assignedGarage?.phone || latestRiderSOS.currentGaragePhone) && (
                    <a
                      href={`tel:${assignedGarage?.phone || latestRiderSOS.currentGaragePhone}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] min-h-[42px]"
                    >
                      <Phone className="w-3.5 h-3.5 text-[var(--success)]" />
                      <span>Call Garage</span>
                    </a>
                  )}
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

              <GooglePickupMap lat={latestRiderSOS.lat} lng={latestRiderSOS.lng} area={latestRiderSOS.area} />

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
                  SOS request saved in your history · Assisted by {assignedGarage?.name}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 space-y-2.5 text-xs">
              <div className="font-semibold text-[var(--text-primary)] pb-1.5 border-b border-[var(--border)]">
                Separate Payment Summary
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">
                  BIKE SOS Platform Fee{latestRiderSOS.paymentMethod ? ` (${latestRiderSOS.paymentMethod})` : ''}
                </span>
                <span className="font-mono-num font-bold text-[var(--success)]">
                  ₹{latestRiderSOS.bikeSosFee} · Settled
                </span>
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
                  disabled={ratingBusy}
                  onClick={() => void handleRateSOS()}
                  className="w-full h-11 rounded-xl bg-[var(--success)] text-xs font-bold text-white disabled:opacity-50"
                >
                  {ratingBusy ? 'Submitting...' : 'Submit Rating &amp; Close'}
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--success)]/35 bg-[var(--success)]/10 p-3 text-xs font-medium text-[var(--success)]">
                Thank you! Rated {latestRiderSOS.rating}/5 stars. Saved in Vehicle Service History.
              </div>
            )}
            <button
              type="button"
              onClick={handleStartAnotherSOS}
              className="w-full h-11 rounded-xl bg-[var(--primary)] text-xs font-bold text-white"
            >
              Start Another SOS
            </button>
          </div>
        )}

        {/* STEP 7: FAILED / UNABLE TO SERVICE -> ₹50 REFUND TRACKER */}
        {latestRiderSOS &&
          ['failed_no_garage', 'unable_to_service', 'cancelled'].includes(latestRiderSOS.status) && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--danger)]/45 bg-[var(--danger)]/10 p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[var(--danger)] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                    {latestRiderSOS.status === 'failed_no_garage'
                      ? 'No Garage Available Right Now'
                      : latestRiderSOS.status === 'unable_to_service'
                        ? 'Mechanic Unable to Service On-Site'
                        : 'SOS Cancelled Before Garage Acceptance'}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {latestRiderSOS.status === 'cancelled'
                      ? 'You cancelled before a garage accepted. Your captured SOS fee can be submitted for refund review.'
                      : latestRiderSOS.refundReason}
                  </p>
                </div>
              </div>

              {latestRiderSOS.status !== 'unable_to_service' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">Current pickup location</p>
                    {latestRiderSOS.status === 'failed_no_garage' && (
                      <button
                        type="button"
                        disabled={locatingGps}
                        onClick={() => void handleAcquireGPS()}
                        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[11px] font-semibold text-[var(--primary)] disabled:opacity-50"
                      >
                        {locatingGps ? 'Locating...' : 'Refresh GPS'}
                      </button>
                    )}
                  </div>
                  {latestRiderSOS.status === 'failed_no_garage' && gpsStatusMsg && (
                    <p className="text-[11px] text-[var(--text-secondary)]">{gpsStatusMsg}</p>
                  )}
                  <GooglePickupMap lat={riderProfile.lat} lng={riderProfile.lng} area={riderProfile.area} />
                </div>
              )}

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    BIKE SOS Fee Refund Tracker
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
                  {latestRiderSOS.status === 'cancelled'
                    ? 'A cancellation before garage acceptance is eligible for refund review. The captured fee remains paid until approved and processed.'
                    : 'Eligible BIKE SOS fees are recorded for refund processing if the job is unserviceable. Direct garage charges are handled separately.'}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {latestRiderSOS.status === 'failed_no_garage' &&
                  !['initiated', 'processing', 'refunded'].includes(latestRiderSOS.refundStatus) && (
                  <button
                    type="button"
                    disabled={retryingDispatch || requestingRefund}
                    onClick={() => void handleRetrySOS(latestRiderSOS.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-xs font-semibold text-white min-h-[44px] disabled:opacity-50"
                  >
                    {retryingDispatch ? 'Retrying...' : 'Retry with Existing Payment'}
                  </button>
                )}
                {latestRiderSOS.refundStatus === 'none' &&
                  latestRiderSOS.bikeSosFeePaid &&
                  (latestRiderSOS.status !== 'cancelled' ||
                    (!latestRiderSOS.hasAssignment &&
                      (!latestRiderSOS.refundEligibility ||
                        latestRiderSOS.refundEligibility === 'ELIGIBLE_RIDER_CANCELLED_PRE_ACCEPTANCE'))) && (
                  <button
                    type="button"
                    disabled={requestingRefund || retryingDispatch}
                    onClick={() => void handleRequestSosRefund(latestRiderSOS.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] min-h-[44px] disabled:opacity-50"
                  >
                    {requestingRefund ? 'Submitting...' : 'Request SOS Fee Refund'}
                  </button>
                )}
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
                {latestRiderSOS.refundStatus === 'refunded' && (
                  <button
                    type="button"
                    onClick={handleStartAnotherSOS}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-xs font-semibold text-white min-h-[44px]"
                  >
                    Start Another SOS
                  </button>
                )}
              </div>
            </div>
          )}
      </div>
    </BottomSheet>
  );
};
