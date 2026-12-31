import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Phone,
  Search,
  Star,
  LocateFixed,
  Wrench,
} from 'lucide-react';
import {
  haversineKm,
  roadDistanceKm,
  useAppState,
} from '../../context/AppStateContext';
import { COMMON_SPARE_PARTS, IMAGES, SERVICE_TYPES, TIME_SLOTS } from '../../data/seedData';
import { ServiceOutlet } from '../../types/bikesos';
import { BottomSheet } from '../../components/mobile/BottomSheet';
import { PaginationBar, usePagination } from '../../components/common/DataTableControls';
import { buildSerialLookup, formatOrgSerial } from '../../utils/serial';
import { apiClient } from '../../services/apiClient';
import { nativeBridge } from '../../services/nativeBridge';
import { HYDERABAD_AREAS } from '../../data/seedData';

const getTomorrowDate = () => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(
    tomorrow.getDate()
  ).padStart(2, '0')}`;
};

const getTodayDate = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate()
  ).padStart(2, '0')}`;
};

export const RiderServiceModule: React.FC = () => {
  const {
    vehicles,
    selectedVehicleId,
    riderProfile,
    outlets,
    bookings,
    demoMode,
    createBooking,
    respondToAdditionalWork,
    rateBooking,
    createComplaint,
    updateRiderLocation,
  } = useAppState();

  const vehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];

  const [tab, setTab] = useState<'discover' | 'bookings'>('discover');
  const [outletFilter, setOutletFilter] = useState<'all' | 'showroom' | 'garage' | 'brand_match'>('all');
  const radiusKm = 20;
  const [searchQuery, setSearchQuery] = useState('');
  const [onlySpares, setOnlySpares] = useState(false);
  const [locationBusy, setLocationBusy] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);

  const [selectedOutlet, setSelectedOutlet] = useState<ServiceOutlet | null>(null);
  const [bookingStep, setBookingStep] = useState<'detail' | 'book' | 'confirmed'>('detail');
  const [serviceType, setServiceType] = useState(SERVICE_TYPES[0]);
  const [serviceId, setServiceId] = useState('');
  const [problemDesc, setProblemDesc] = useState('');
  const [date, setDate] = useState(getTomorrowDate);
  const [timeSlot, setTimeSlot] = useState('');
  const [selectedParts, setSelectedParts] = useState<string[]>([]);
  const [lastCreatedBookingId, setLastCreatedBookingId] = useState<string | null>(null);
  const [slotCapacities, setSlotCapacities] = useState<
    Array<{ slotLabel: string; maxCapacity: number; bookedCount: number }> | null
  >(null);
  const [defaultSlotCapacity, setDefaultSlotCapacity] = useState<number | null>(null);
  const [slotAvailabilityMessage, setSlotAvailabilityMessage] = useState<string | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  const [complaintOutlet, setComplaintOutlet] = useState<{ id: string; name: string } | null>(null);
  const [complaintType, setComplaintType] = useState<'Poor service' | 'Incorrect charges' | 'Spare parts issue'>('Poor service');
  const [complaintText, setComplaintText] = useState('');

  useEffect(() => {
    if (!selectedOutlet || bookingStep !== 'book' || demoMode || !serviceId) return;
    let active = true;
    const outletType = selectedOutlet.type === 'showroom' ? 'SHOWROOM' : 'GARAGE';
    setSlotsLoading(true);
    setSlotsError(null);
    setSlotCapacities(null);
    setDefaultSlotCapacity(null);
    setSlotAvailabilityMessage(null);
    apiClient
      .getBookingSlotsV1(selectedOutlet.id, outletType, date, serviceId)
      .then((response) => {
        if (!active) return;
        setSlotCapacities(response.slots);
        setDefaultSlotCapacity(response.defaultCapacity);
        setSlotAvailabilityMessage(response.availabilityMessage);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setSlotsError(error instanceof Error ? error.message : 'Unable to load slot availability.');
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedOutlet, bookingStep, date, serviceId, demoMode]);

  const filteredOutlets = useMemo(() => {
    return outlets
      .filter((o) => o.verificationStatus === 'approved')
      .map((o) => {
        const straight = haversineKm(riderProfile.lat, riderProfile.lng, o.lat, o.lng);
        const road = roadDistanceKm(straight);
        const isBrandMatch = Boolean(
          vehicle && (o.brand === vehicle.brand || o.supportedBrands.includes(vehicle.brand))
        );
        const priorityScore =
          vehicle && o.type === 'showroom' && o.brand === vehicle.brand ? 0 : 1;
        return { outlet: o, straight, road, isBrandMatch, priorityScore };
      })
      .filter(({ outlet, road, isBrandMatch }) => {
        const straight = haversineKm(riderProfile.lat, riderProfile.lng, outlet.lat, outlet.lng);
        const isOnline = outlet.type === 'garage'
          ? outlet.sosEnabled && !outlet.temporaryPause
          : outlet.isOpenNow;
        if (straight > radiusKm || !isOnline) return false;
        if (outletFilter === 'showroom' && outlet.type !== 'showroom') return false;
        if (outletFilter === 'garage' && outlet.type !== 'garage') return false;
        if (outletFilter === 'brand_match' && (!isBrandMatch || outlet.type !== 'showroom')) return false;
        if (onlySpares && outlet.sparesInventory.length === 0) return false;
        if (
          searchQuery.trim() &&
          !`${outlet.name} ${outlet.area} ${outlet.brand || ''}`
            .toLowerCase()
            .includes(searchQuery.toLowerCase())
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (outletFilter === 'all' && a.priorityScore !== b.priorityScore) {
          return a.priorityScore - b.priorityScore;
        }
        return a.straight - b.straight;
      });
  }, [
    outlets,
    riderProfile,
    vehicle,
    radiusKm,
    outletFilter,
    onlySpares,
    searchQuery,
  ]);

  const riderBookings = useMemo(
    () => bookings.filter((b) => b.riderId === riderProfile.id),
    [bookings, riderProfile.id]
  );
  const bookingSerials = useMemo(
    () => buildSerialLookup(bookings, 'BK', (item) => item.code),
    [bookings]
  );
  const outletsPager = usePagination(filteredOutlets, 6, [
    outletFilter,
    onlySpares,
    searchQuery,
  ]);
  const bookingsPager = usePagination(riderBookings, 6, [riderProfile.id]);
  const selectedService = selectedOutlet?.serviceCatalog?.find((service) => service.id === serviceId);
  const demoPartsTotal = selectedParts.reduce((sum, partName) => {
    const part = COMMON_SPARE_PARTS.find((item) => item.name === partName);
    return sum + (part?.price || 300);
  }, 0);
  const estimatedBookingCost = demoMode
    ? (serviceType === 'General Service' ? 650 : 350) + demoPartsTotal
    : selectedService?.basePriceInr;

  const openBookingFor = (o: ServiceOutlet) => {
    setSelectedOutlet(o);
    setBookingStep('detail');
    const initialService = o.serviceCatalog?.[0];
    setServiceId(initialService?.id || '');
    setServiceType(initialService?.name || (demoMode ? SERVICE_TYPES[0] : ''));
    setTimeSlot('');
    setSelectedParts([]);
    setProblemDesc('');
    setBookingError(null);
  };

  const findNearbyWithDeviceLocation = async () => {
    setLocationBusy(true);
    setLocationMessage(null);
    try {
      const location = await nativeBridge.requestLocation();
      if (!location.ok || location.lat === undefined || location.lng === undefined) {
        throw new Error(location.error || 'Unable to access device location.');
      }
      const nearestArea = [...HYDERABAD_AREAS]
        .map((area) => ({
          area,
          distance: haversineKm(location.lat!, location.lng!, area.lat, area.lng),
        }))
        .sort((a, b) => a.distance - b.distance)[0]?.area.name || riderProfile.area;
      await updateRiderLocation({
        area: nearestArea,
        lat: location.lat,
        lng: location.lng,
        accuracy: location.accuracy || 15,
      });
      setLocationMessage(`Showing online outlets within ${radiusKm} km of your current location.`);
    } catch (error) {
      setLocationMessage(error instanceof Error ? error.message : 'Unable to update your location.');
    } finally {
      setLocationBusy(false);
    }
  };

  const togglePart = (part: string) => {
    setSelectedParts((prev) =>
      prev.includes(part) ? prev.filter((p) => p !== part) : [...prev, part]
    );
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOutlet || !timeSlot || slotsLoading || slotsError || bookingSubmitting) return;
    if (!demoMode && !selectedService) {
      setBookingError('Choose an active service offered by this outlet.');
      return;
    }
    setBookingSubmitting(true);
    setBookingError(null);
    const baseLabour = demoMode
      ? serviceType === 'General Service' ? 650 : 350
      : selectedService?.basePriceInr || 0;
    const partsTotal = demoMode ? demoPartsTotal : 0;
    try {
      const bookingId = await createBooking({
        outletId: selectedOutlet.id,
        serviceId: demoMode ? undefined : selectedService?.id,
        serviceType,
        problemDescription:
          problemDesc ||
          (vehicle ? `${serviceType} requested for ${vehicle.brand} ${vehicle.model}` : `${serviceType} requested`),
        date,
        timeSlot,
        sparesRequested: selectedParts,
        estimatedCost: baseLabour + partsTotal,
      });
      setLastCreatedBookingId(bookingId);
      setBookingStep('confirmed');
    } catch (error) {
      setBookingError(error instanceof Error ? error.message : 'Unable to create booking.');
    } finally {
      setBookingSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Workshop Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
        <div className="h-28 sm:h-36 w-full overflow-hidden">
          <img
            src={IMAGES.workshopHero}
            alt="Authorized motorcycle service bay"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
        </div>
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
          <div className="text-white">
            <div className="text-[11px] font-semibold opacity-90">
              {vehicle ? `${vehicle.brand} Priority` : 'All Two-Wheelers'} · ₹0 BIKE SOS Commission
            </div>
            <h2 className="font-display text-lg font-bold">Showroom &amp; Garage Service</h2>
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-sm">
        <button
          type="button"
          onClick={() => setTab('discover')}
          className={`flex-1 rounded-xl py-2.5 text-xs font-semibold min-h-[42px] transition-colors ${
            tab === 'discover' ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)]'
          }`}
        >
          Find Showroom / Garage
        </button>
        <button
          type="button"
          onClick={() => setTab('bookings')}
          className={`flex-1 rounded-xl py-2.5 text-xs font-semibold min-h-[42px] transition-colors ${
            tab === 'bookings' ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)]'
          }`}
        >
          My Bookings ({riderBookings.length})
        </button>
      </div>

      {tab === 'discover' && (
        <>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search showroom, garage, or Hyderabad locality..."
                className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] pl-10 pr-3 text-xs text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--text-secondary)]">
                Online garages and open showrooms within <strong className="text-[var(--text-primary)]">20 km</strong>
                {' '}of {riderProfile.area}
              </p>
              <button
                type="button"
                onClick={() => void findNearbyWithDeviceLocation()}
                disabled={locationBusy}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary)]/10 px-3 text-xs font-semibold text-[var(--primary)] disabled:opacity-50"
              >
                <LocateFixed className="h-4 w-4" />
                {locationBusy ? 'Finding location…' : 'Use current location'}
              </button>
            </div>
            {locationMessage && (
              <p role="status" className="text-[11px] text-[var(--text-secondary)]">{locationMessage}</p>
            )}

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {[
                { id: 'all', label: 'All Outlets' },
                { id: 'brand_match', label: vehicle ? `${vehicle.brand} Authorised` : 'Brand Authorised' },
                { id: 'showroom', label: 'Showrooms' },
                { id: 'garage', label: 'Local Garages' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOutletFilter(f.id as typeof outletFilter)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap min-h-[38px] transition-colors ${
                    outletFilter === f.id
                      ? 'bg-[var(--primary)] text-white'
                      : 'bg-[var(--surface-secondary)] text-[var(--text-secondary)] border border-[var(--border)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-[var(--border)] space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setOnlySpares((v) => !v)}
                  className={`rounded-xl border px-3 py-1.5 font-medium min-h-[36px] ${
                    onlySpares
                      ? 'border-[var(--warning)] bg-[var(--warning)]/12 text-[var(--warning)]'
                      : 'border-[var(--border)] text-[var(--text-secondary)]'
                  }`}
                >
                  Spares Listed
                </button>
              </div>
            </div>
          </div>

          {filteredOutlets.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center space-y-2">
              <p className="font-display text-base font-bold text-[var(--text-primary)]">
                No outlets found within {radiusKm} km
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Try another outlet type or clear active filters.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4">
                {outletsPager.pagedItems.map(({ outlet, straight, road }) => (
                <div
                  key={outlet.id}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                        {outlet.type === 'showroom' ? (
                          <Building2 className="w-4 h-4 text-[var(--warning)]" />
                        ) : (
                          <Wrench className="w-4 h-4 text-[var(--success)]" />
                        )}
                        <span className="font-medium">
                          {outlet.type === 'showroom'
                            ? `${outlet.brand} Authorised Showroom`
                            : 'Independent Garage'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{outlet.area}</span>
                      </div>
                      <span className="flex items-center gap-1 text-xs font-mono-num font-bold text-[var(--warning)] shrink-0">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        {outlet.rating.toFixed(1)}
                      </span>
                    </div>

                    <h3 className="font-display text-base font-bold text-[var(--text-primary)] mb-1">
                      {outlet.name}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] mb-3">{outlet.address}</p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)] mb-3 font-mono-num">
                      <span className="text-[var(--text-primary)] font-semibold">Road: {road} km</span>
                      <span aria-hidden="true">·</span>
                      <span>Direct: {straight} km</span>
                      {outlet.sosEnabled && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--success)] font-semibold">SOS ready</span>
                        </>
                      )}
                      {outlet.isCallOnly && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--warning)] font-semibold">Call-Only</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border)]">
                    <span className="text-[11px] text-[var(--text-secondary)] truncate">
                      {outlet.isOpenNow ? 'Open now · ' : 'Closed · '}
                      {outlet.operatingHours}
                    </span>
                    {outlet.isCallOnly ? (
                      <a
                        href={`tel:${outlet.phone}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--warning)]/50 bg-[var(--warning)]/12 px-4 py-2 text-xs font-semibold text-[var(--warning)] shrink-0 min-h-[42px]"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Call Outlet</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openBookingFor(outlet)}
                        className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white shrink-0 min-h-[42px]"
                      >
                        Book &amp; Check Spares
                      </button>
                    )}
                  </div>
                </div>
              ))}
              </div>
              <PaginationBar
                compact
                page={outletsPager.page}
                pageSize={outletsPager.pageSize}
                totalItems={outletsPager.totalItems}
                onPageChange={outletsPager.setPage}
                onPageSizeChange={outletsPager.setPageSize}
              />
            </div>
          )}
        </>
      )}

      {tab === 'bookings' && (
        <div className="space-y-3">
          {riderBookings.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-xs text-[var(--text-secondary)]">
              No service bookings yet. Discover a nearby showroom or garage to book.
            </div>
          ) : (
            bookingsPager.pagedItems.map((bk, idx) => (
              <div
                key={bk.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                      <span className="font-mono-num text-[var(--text-primary)] font-bold">
                        {bookingSerials.get(bk.id) ||
                          formatOrgSerial('BK', (bookingsPager.page - 1) * bookingsPager.pageSize + idx + 1, bk.code)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {bk.date} at {bk.timeSlot}
                      </span>
                    </div>
                    <h4 className="font-display text-base font-bold text-[var(--text-primary)] mt-0.5">
                      {bk.outletName}
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {bk.vehicleLabel} · {bk.serviceType}
                    </p>
                  </div>
                  <span className="font-mono-num text-xs font-bold uppercase text-[var(--success)]">
                    {bk.status.replace(/_/g, ' ')}
                  </span>
                </div>

                {bk.sparesRequested.length > 0 && (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 space-y-1.5">
                    <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      Spare Parts Availability (Outlet Response)
                    </div>
                    {bk.sparesRequested.map((sp, i) => (
                      <div key={i} className="flex items-center justify-between text-xs">
                        <span className="text-[var(--text-primary)]">{sp.partName}</span>
                        <span
                          className={`font-semibold ${
                            sp.response === 'in_stock'
                              ? 'text-[var(--success)]'
                              : sp.response === 'ordered'
                              ? 'text-[var(--warning)]'
                              : sp.response === 'not_available'
                              ? 'text-[var(--danger)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {sp.response === 'in_stock'
                            ? sp.price === undefined
                              ? 'In Stock · Price pending'
                              : `In Stock (₹${sp.price})`
                            : sp.response === 'ordered'
                            ? `Ordered · ${
                                sp.expectedDate
                                  ? new Date(`${sp.expectedDate}T00:00:00`).toLocaleDateString()
                                  : 'ETA pending'
                              }`
                            : sp.response === 'not_available'
                            ? 'Not Available'
                            : 'Awaiting Reply'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {bk.additionalWork && bk.additionalWork.approved === null && (
                  <div className="rounded-xl border border-[var(--warning)]/50 bg-[var(--warning)]/12 p-3 space-y-2">
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      Additional Work Approval (+₹{bk.additionalWork.cost})
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">{bk.additionalWork.description}</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => respondToAdditionalWork(bk.id, true)}
                        className="rounded-xl bg-[var(--success)] px-3.5 py-2 text-xs font-semibold text-white min-h-[40px]"
                      >
                        Approve +₹{bk.additionalWork.cost}
                      </button>
                      <button
                        type="button"
                        onClick={() => respondToAdditionalWork(bk.id, false)}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] min-h-[40px]"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)] text-xs">
                  <span className="font-mono-num text-[var(--text-secondary)]">
                    Pay Outlet Direct:{' '}
                    <strong className="text-[var(--text-primary)]">₹{bk.estimatedCost}</strong> (₹0 fee)
                  </span>
                  <div className="flex items-center gap-2">
                    {bk.status === 'completed' &&
                      (bk.rating ? (
                        <span className="text-[var(--success)] font-semibold">Your rating: {bk.rating}★</span>
                      ) : (
                        <div className="flex items-center gap-1" aria-label="Rate completed service">
                          {[1, 2, 3, 4, 5].map((score) => (
                            <button
                              key={score}
                              type="button"
                              onClick={() => rateBooking(bk.id, score)}
                              aria-label={`Rate ${score} out of 5`}
                              title={`Rate ${score} out of 5`}
                              className="rounded-lg px-1.5 py-1 text-[var(--warning)] hover:bg-[var(--warning)]/12"
                            >
                              <Star className="w-4 h-4 fill-current" />
                            </button>
                          ))}
                        </div>
                      ))}
                    <button
                      type="button"
                      onClick={() => setComplaintOutlet({ id: bk.outletId, name: bk.outletName })}
                      className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--danger)] underline"
                    >
                      Report / Free Rework
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
          <PaginationBar
            compact
            page={bookingsPager.page}
            pageSize={bookingsPager.pageSize}
            totalItems={bookingsPager.totalItems}
            onPageChange={bookingsPager.setPage}
            onPageSizeChange={bookingsPager.setPageSize}
          />
        </div>
      )}

      {/* Outlet Detail & Booking Bottom Sheet */}
      <BottomSheet
        open={Boolean(selectedOutlet)}
        onClose={() => setSelectedOutlet(null)}
        title={selectedOutlet?.name}
        subtitle={selectedOutlet ? `${selectedOutlet.area} · ${selectedOutlet.operatingHours}` : undefined}
        maxWidthClass="max-w-xl"
      >
        {selectedOutlet && (
          <div className="space-y-4">
            {bookingStep === 'detail' && (
              <>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3.5">
                    <div className="text-[var(--text-secondary)]">Rating</div>
                    <div className="font-mono-num text-base font-bold text-[var(--warning)] mt-0.5">
                      {selectedOutlet.rating.toFixed(1)} ★ ({selectedOutlet.reviewCount})
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3.5">
                    <div className="text-[var(--text-secondary)]">Slot Capacity</div>
                    <div className="font-mono-num text-base font-bold text-[var(--text-primary)] mt-0.5">
                      {selectedOutlet.capacityPerSlot} bikes / slot
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-[var(--text-primary)] mb-2">
                    Services Offered
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedOutlet.servicesOffered.map((s) => (
                      <span
                        key={s}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
                {!demoMode && !selectedOutlet.serviceCatalog?.length && (
                  <p className="text-xs text-[var(--warning)]" role="status">
                    This outlet has not published bookable services yet.
                  </p>
                )}

                <div className="flex gap-2 pt-2">
                  <a
                    href={`tel:${selectedOutlet.phone}`}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] py-3 text-xs font-semibold text-[var(--text-primary)] min-h-[46px]"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Call</span>
                  </a>
                  <button
                    type="button"
                    disabled={!demoMode && !selectedOutlet.serviceCatalog?.length}
                    onClick={() => setBookingStep('book')}
                    className="flex-[2] rounded-xl bg-[var(--primary)] py-3 text-xs font-bold text-white min-h-[46px] disabled:opacity-45"
                  >
                    Book Appointment &amp; Ask Spares
                  </button>
                </div>
              </>
            )}

            {bookingStep === 'book' && (
              <form onSubmit={handleConfirmBooking} className="space-y-4">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 text-xs">
                  Vehicle:{' '}
                  <strong className="text-[var(--text-primary)]">
                    {vehicle.brand} {vehicle.model} ({vehicle.regNumber})
                  </strong>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      Service Category
                    </label>
                    <select
                      value={demoMode ? serviceType : serviceId}
                      onChange={(e) => {
                        if (demoMode) {
                          setServiceType(e.target.value);
                        } else {
                          const service = selectedOutlet.serviceCatalog?.find((item) => item.id === e.target.value);
                          setServiceId(e.target.value);
                          setServiceType(service?.name || '');
                          setTimeSlot('');
                        }
                      }}
                      className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]"
                    >
                      {demoMode
                        ? SERVICE_TYPES.map((service) => (
                            <option key={service} value={service}>
                              {service}
                            </option>
                          ))
                        : (selectedOutlet.serviceCatalog || []).map((service) => (
                            <option key={service.id} value={service.id}>
                              {service.name} · ₹{service.basePriceInr} · {service.durationMins} min
                            </option>
                          ))}
                    </select>
                  </div>
                  {!demoMode && selectedService && (
                    <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                      Outlet estimate: ₹{selectedService.basePriceInr} · {selectedService.durationMins} minutes.
                      Requested spare-part prices are confirmed by the outlet.
                    </p>
                  )}
                  {!demoMode && !selectedOutlet.serviceCatalog?.length && (
                    <p className="mt-1 text-[11px] text-[var(--danger)]" role="alert">
                      This outlet has not published bookable services yet.
                    </p>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      <Calendar className="inline w-3.5 h-3.5 mr-1" /> Preferred Date
                    </label>
                    <input
                      type="date"
                      value={date}
                      min={getTodayDate()}
                      onChange={(e) => {
                        setDate(e.target.value);
                        setTimeSlot('');
                        setBookingError(null);
                      }}
                      className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    <Clock className="inline w-3.5 h-3.5 mr-1" /> Time Slot (Full slots blocked)
                  </label>
                  {slotsLoading && (
                    <p className="mb-2 text-xs text-[var(--text-secondary)]" role="status">
                      Loading live availability...
                    </p>
                  )}
                  {slotsError && (
                    <p className="mb-2 text-xs text-[var(--danger)]" role="alert">
                      Unable to check availability: {slotsError}
                    </p>
                  )}
                  {!demoMode && !slotsLoading && !slotsError && slotCapacities?.length === 0 && (
                    <p className="mb-2 text-xs text-[var(--warning)]" role="status">
                      {slotAvailabilityMessage || 'No time slots are available for this date.'}
                    </p>
                  )}
                  <div className="grid grid-cols-3 gap-2">
                    {(demoMode
                      ? TIME_SLOTS.map((slotLabel) => ({
                          slotLabel,
                          maxCapacity: selectedOutlet.capacityPerSlot,
                          bookedCount: (selectedOutlet.bookedSlots[date] || []).filter((booked) => booked === slotLabel).length,
                        }))
                      : slotCapacities || []
                    ).map(({ slotLabel, maxCapacity, bookedCount }) => {
                      const capacity = maxCapacity ?? defaultSlotCapacity ?? 0;
                      const used = bookedCount;
                      const available = Math.max(0, capacity - used);
                      const isFull = available === 0;
                      return (
                        <button
                          key={slotLabel}
                          type="button"
                          disabled={isFull || slotsLoading || Boolean(slotsError)}
                          onClick={() => {
                            setTimeSlot(slotLabel);
                            setBookingError(null);
                          }}
                          className={`rounded-xl border py-2.5 px-2 text-xs font-mono-num min-h-[42px] transition-colors ${
                            isFull
                              ? 'border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]/45 cursor-not-allowed line-through'
                              : timeSlot === slotLabel
                              ? 'border-[var(--primary)] bg-[var(--primary)] text-white font-bold'
                              : 'border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-primary)]'
                          }`}
                        >
                          {slotLabel} {isFull ? 'Full' : `(${available})`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    Problem Description
                  </label>
                  <textarea
                    rows={2}
                    value={problemDesc}
                    onChange={(e) => setProblemDesc(e.target.value)}
                    placeholder="Describe noise, mileage drop, brake feel..."
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2.5 text-xs text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Ask Spare Parts Stock Ahead of Visit
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {COMMON_SPARE_PARTS.map((sp) => {
                      const checked = selectedParts.includes(sp.name);
                      return (
                        <button
                          key={sp.name}
                          type="button"
                          onClick={() => togglePart(sp.name)}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-[11px] min-h-[40px] ${
                            checked
                              ? 'border-[var(--success)] bg-[var(--success)]/12 text-[var(--text-primary)] font-semibold'
                              : 'border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <span className="truncate mr-1">{sp.name}</span>
                          <span className="font-mono-num shrink-0">
                            {demoMode ? `₹${sp.price}` : 'Ask'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!timeSlot || slotsLoading || Boolean(slotsError) || bookingSubmitting}
                  className="w-full h-12 rounded-xl bg-[var(--primary)] text-xs font-bold text-white disabled:opacity-45"
                >
                  {bookingSubmitting
                    ? 'Creating Booking…'
                    : timeSlot
                    ? `Confirm Booking (${timeSlot}) · Est. ₹${estimatedBookingCost ?? '--'}`
                    : 'Select an Available Time Slot'}
                </button>
                {bookingError && (
                  <p className="text-xs text-[var(--danger)]" role="alert">
                    {bookingError}
                  </p>
                )}
              </form>
            )}

            {bookingStep === 'confirmed' && (
              <div className="space-y-4 text-center py-4">
                <CheckCircle2 className="w-12 h-12 text-[var(--success)] mx-auto" />
                <div>
                  <h4 className="font-display text-lg font-bold text-[var(--text-primary)]">
                    Booking Sent to {selectedOutlet.name}
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    Booking Serial{' '}
                    <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {(lastCreatedBookingId && bookingSerials.get(lastCreatedBookingId)) ||
                        formatOrgSerial(
                          'BK',
                          bookings.length || 1,
                          bookings.find((b) => b.id === lastCreatedBookingId)?.code
                        )}
                    </span>{' '}
                    · {date} at {timeSlot}
                  </p>
                </div>
                <p className="text-xs text-[var(--text-secondary)] max-w-sm mx-auto">
                  The outlet will confirm spare parts stock before your visit. You pay the outlet directly after inspection.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOutlet(null);
                    setTab('bookings');
                  }}
                  className="rounded-xl bg-[var(--success)] px-6 py-3 text-xs font-bold text-white min-h-[44px]"
                >
                  View Booking Status
                </button>
              </div>
            )}
          </div>
        )}
      </BottomSheet>

      {/* Report Issue / Free Rework Bottom Sheet */}
      <BottomSheet
        open={Boolean(complaintOutlet)}
        onClose={() => setComplaintOutlet(null)}
        title="Report Problem · Free Rework Policy"
        subtitle={complaintOutlet?.name}
      >
        {complaintOutlet && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--text-secondary)]">
              Valid complaints trigger free rework or Super Admin quality escalation.
            </p>
            <select
              value={complaintType}
              onChange={(e) => setComplaintType(e.target.value as typeof complaintType)}
              className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]"
            >
              <option value="Poor service">Poor service (Request free rework)</option>
              <option value="Incorrect charges">Incorrect charges</option>
              <option value="Spare parts issue">Spare parts issue</option>
            </select>
            <textarea
              rows={3}
              value={complaintText}
              onChange={(e) => setComplaintText(e.target.value)}
              placeholder="Describe the issue..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2.5 text-xs text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={() => {
                createComplaint({
                  riderId: riderProfile.id,
                  riderName: riderProfile.name,
                  outletId: complaintOutlet.id,
                  outletName: complaintOutlet.name,
                  type: complaintType,
                  description: complaintText || 'Rider reported service quality issue.',
                });
                setComplaintText('');
                setComplaintOutlet(null);
              }}
              className="w-full h-12 rounded-xl bg-[var(--primary)] text-xs font-bold text-white"
            >
              Submit Complaint to BIKE SOS Admin
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
};
