import React, { useMemo, useState } from 'react';
import {
  BellRing,
  Bot,
  Building2,
  ChevronRight,
  Clock,
  Cog,
  Compass,
  Crosshair,
  Home,
  MapPin,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  User,
  Wrench,
} from 'lucide-react';
import { useAppState, haversineKm, roadDistanceKm } from '../../context/AppStateContext';
import { TRANSLATIONS } from '../../data/i18n';
import { HYDERABAD_AREAS, IMAGES } from '../../data/seedData';
import { nativeBridge } from '../../services/nativeBridge';
import { MobileAppShell, MobileNavItem } from '../../components/mobile/MobileAppShell';
import { BottomSheet } from '../../components/mobile/BottomSheet';
import { Motorcycle3D } from '../../components/three/Motorcycle3D';
import { SmartImage } from '../../components/common/SmartImage';
import { RiderSOSModal } from './RiderSOSModal';
import { RiderBikeDoctor } from './RiderBikeDoctor';
import { RiderServiceModule } from './RiderServiceModule';
import { RiderMarketplace } from './RiderMarketplace';
import { RiderVehiclesAndHistory } from './RiderVehiclesAndHistory';
import { RiderProfile } from './RiderProfile';

type RiderTab = 'home' | 'service' | 'history' | 'explore' | 'profile';

export const RiderApp: React.FC<{ onRegisterBackHandler?: (fn: () => boolean) => void }> = () => {
  const {
    language,
    riderProfile,
    setRiderArea,
    updateRiderLocation,
    vehicles,
    selectedVehicleId,
    setSelectedVehicleId,
    outlets,
    activeRiderSOS,
    history,
    sparesCatalog,
    addToSparesCart,
  } = useAppState();

  const t = TRANSLATIONS[language];
  const [activeTab, setActiveTab] = useState<RiderTab>('home');
  const [exploreMode, setExploreMode] = useState<'market' | 'doctor'>('market');
  const [marketInitialTab, setMarketInitialTab] = useState<'buy' | 'spares' | 'sell'>('buy');
  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [sosInitialIssue, setSosInitialIssue] = useState('Bike stopped suddenly');
  const [locationSheetOpen, setLocationSheetOpen] = useState(false);
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0];

  const nearbySOSGarages = useMemo(
    () =>
      outlets
        .filter((o) => o.type === 'garage' && o.verificationStatus === 'approved' && o.sosEnabled)
        .map((o) => ({
          outlet: o,
          dist: haversineKm(riderProfile.lat, riderProfile.lng, o.lat, o.lng),
        }))
        .sort((a, b) => a.dist - b.dist),
    [outlets, riderProfile.lat, riderProfile.lng]
  );

  const recommendedShowrooms = useMemo(
    () =>
      outlets
        .filter((o) => o.type === 'showroom' && o.verificationStatus === 'approved')
        .map((o) => ({
          outlet: o,
          road: roadDistanceKm(haversineKm(riderProfile.lat, riderProfile.lng, o.lat, o.lng)),
          brandMatch: o.brand === selectedVehicle?.brand,
        }))
        .sort((a, b) => Number(b.brandMatch) - Number(a.brandMatch) || a.road - b.road)
        .slice(0, 3),
    [outlets, riderProfile.lat, riderProfile.lng, selectedVehicle?.brand]
  );

  const triggerSOSWithIssue = (issue: string) => {
    setSosInitialIssue(issue);
    setSosModalOpen(true);
  };

  const handleRequestDeviceLocation = async () => {
    setLocatingGps(true);
    setGpsStatusMsg(null);
    const res = await nativeBridge.requestLocation();
    setLocatingGps(false);
    if (!res.ok) {
      setGpsStatusMsg(res.error || 'Unable to acquire device GPS. Pick a locality below.');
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
      setGpsStatusMsg(
        error instanceof Error ? `GPS was acquired but could not be saved: ${error.message}` : 'GPS was acquired but could not be saved.'
      );
      return;
    }
    setGpsStatusMsg(
      `Device GPS locked (±${res.accuracy || 12}m). Nearest zone: ${area}.`
    );
  };

  const navItems: MobileNavItem[] = [
    { id: 'home', label: t.navHome, icon: Home },
    { id: 'service', label: t.navService, icon: Wrench },
    { id: 'history', label: t.navHistory, icon: Clock },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'profile', label: t.navProfile, icon: User },
  ];

  const initials = riderProfile.name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <MobileAppShell
      title="BIKE SOS"
      subtitle={`${riderProfile.area}, Hyderabad`}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={(tab) => {
        setActiveTab(tab as RiderTab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
    >
      <div className="px-3.5 sm:px-5 py-4 space-y-5">
        {/* Active SOS Live Banner */}
        {activeRiderSOS && (
          <button
            type="button"
            onClick={() => setSosModalOpen(true)}
            className="w-full flex items-center justify-between gap-3 rounded-2xl border border-[var(--primary)]/40 bg-[var(--primary)]/10 px-4 py-3 text-left min-h-[52px]"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--primary)]">
                Live SOS Active · {activeRiderSOS.id}
              </div>
              <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                Status: {activeRiderSOS.status.replace(/_/g, ' ')} · Tap to track mechanic
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-[var(--primary)] shrink-0" />
          </button>
        )}

        {/* HOME TAB (Complete Section 5 Redesign) */}
        {activeTab === 'home' && (
          <div className="space-y-5">
            {/* Greeting + Avatar + Location Selector */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)]/10 border border-[var(--primary)]/25 font-display text-sm font-bold text-[var(--primary)]"
                >
                  {initials}
                </button>
                <div className="min-w-0">
                  <div className="text-xs text-[var(--text-secondary)] truncate">
                    {t.greeting},{' '}
                    <span className="font-semibold text-[var(--text-primary)]">{riderProfile.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLocationSheetOpen(true)}
                    className="mt-0.5 flex items-center gap-1.5 text-left min-h-[28px]"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                    <span className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
                      {riderProfile.area}, Hyderabad
                    </span>
                    <span className="text-[11px] font-semibold text-[var(--primary)] shrink-0">
                      Edit
                    </span>
                  </button>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">GPS</div>
                <div className="font-mono-num text-xs font-semibold text-[var(--success)]">
                  ±{riderProfile.gpsAccuracy}m
                </div>
              </div>
            </div>

            {/* HERO GRID: SOS Circle + Vehicle Showcase */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Dominant Circular Gradient SOS Hero */}
              <div className="lg:col-span-7 flex flex-col items-center justify-center text-center rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 shadow-sm">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] text-balance">
                  Need roadside help?
                </h1>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-sm mt-1 mb-6">
                  One tap. Help is on the way.
                </p>

                {/* Circular Gradient SOS Trigger */}
                <div className="relative flex items-center justify-center my-1">
                  <span className="absolute w-44 h-44 rounded-full bg-[var(--primary)]/18 animate-sos-ring pointer-events-none" />
                  <span className="absolute w-44 h-44 rounded-full bg-[var(--primary)]/12 animate-sos-ring-delayed pointer-events-none" />
                  <button
                    type="button"
                    onClick={() => {
                      nativeBridge.triggerHaptic('sos');
                      setSosModalOpen(true);
                    }}
                    className="relative z-10 flex h-36 w-36 flex-col items-center justify-center rounded-full bg-gradient-to-br from-[#D92732] to-[#A91F29] text-white shadow-[0_14px_34px_rgba(217,39,50,0.38)] hover:scale-[1.03] active:scale-[0.97] transition-transform border-4 border-white/25"
                  >
                    <span className="font-display text-4xl font-bold tracking-wider">
                      {t.sosButtonLabel}
                    </span>
                    <span className="text-[11px] font-medium opacity-95 mt-0.5">
                      {activeRiderSOS ? 'Track Rescue' : t.tapForHelp}
                    </span>
                  </button>
                </div>

                <p className="text-[11px] text-[var(--text-secondary)] mt-6 max-w-md font-mono-num">
                  {t.feeDisclaimer}
                </p>
              </div>

              {/* Selected Vehicle 3D Showcase + Switcher */}
              <div className="lg:col-span-5 flex flex-col justify-between rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-sm">
                {selectedVehicle ? (
                  <>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                          Active Vehicle
                        </div>
                        <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                          {selectedVehicle.brand} {selectedVehicle.model}
                        </h2>
                        <p className="text-xs font-mono-num text-[var(--text-secondary)]">
                          {selectedVehicle.regNumber} · {selectedVehicle.odometer.toLocaleString('en-IN')} km
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('history')}
                        className="min-h-[36px] px-2.5 rounded-xl bg-[var(--surface-secondary)] text-xs font-semibold text-[var(--primary)] whitespace-nowrap"
                      >
                        Fleet ({vehicles.length})
                      </button>
                    </div>

                    {/* Vehicle Switcher Chips */}
                    {vehicles.length > 1 && (
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-2.5">
                        {vehicles.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setSelectedVehicleId(v.id)}
                            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold whitespace-nowrap min-h-[34px] transition-colors ${
                              v.id === selectedVehicle.id
                                ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                                : 'border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {v.brand} {v.model}
                          </button>
                        ))}
                      </div>
                    )}

                    <Motorcycle3D
                      category={selectedVehicle.category}
                      accentColor={selectedVehicle.category === 'scooter' ? '#68717D' : '#D92732'}
                      className="w-full h-44"
                      fallbackImage={selectedVehicle.imageUrl || IMAGES.sport}
                    />

                    <div className="mt-3 flex items-center justify-between text-xs border-t border-[var(--border)] pt-3">
                      <span className="text-[var(--text-secondary)]">
                        Due:{' '}
                        <strong className="text-[var(--text-primary)] font-mono-num">
                          {selectedVehicle.nextServiceDueDate}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('service')}
                        className="font-semibold text-[var(--success)] min-h-[32px] px-1"
                      >
                        {t.bookService} →
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col justify-between h-full gap-4">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        Garage Fleet
                      </div>
                      <h2 className="font-display text-lg font-bold text-[var(--text-primary)] mt-0.5">
                        Add Your Two-Wheeler
                      </h2>
                      <p className="text-xs text-[var(--text-secondary)] mt-1">
                        Register your bike or scooter to unlock instant SOS dispatch, brand-matched showrooms, and odometer service reminders.
                      </p>
                    </div>
                    <Motorcycle3D
                      category="sport"
                      accentColor="#D92732"
                      className="w-full h-40"
                      fallbackImage={IMAGES.sport}
                    />
                    <button
                      type="button"
                      onClick={() => setActiveTab('history')}
                      className="w-full h-11 rounded-xl bg-[var(--primary)] text-xs font-bold text-white"
                    >
                      + Add Bike or Scooter
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* 4 Ecosystem Quick Shortcuts: Service, Buy, Spares, Sell */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                {
                  label: t.serviceAction,
                  sub: 'Showrooms & garages',
                  icon: Wrench,
                  onClick: () => setActiveTab('service'),
                },
                {
                  label: t.buyAction,
                  sub: 'New, used & EVs',
                  icon: ShoppingBag,
                  onClick: () => {
                    setExploreMode('market');
                    setMarketInitialTab('buy');
                    setActiveTab('explore');
                  },
                },
                {
                  label: t.sparesAction,
                  sub: 'Genuine parts nearby',
                  icon: Cog,
                  onClick: () => {
                    setExploreMode('market');
                    setMarketInitialTab('spares');
                    setActiveTab('explore');
                  },
                },
                {
                  label: t.sellAction,
                  sub: 'List or exchange',
                  icon: Tag,
                  onClick: () => {
                    setExploreMode('market');
                    setMarketInitialTab('sell');
                    setActiveTab('explore');
                  },
                },
              ].map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.label}
                    type="button"
                    onClick={act.onClick}
                    className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left shadow-sm hover:border-[var(--primary)]/50 active:scale-[0.99] transition-all min-h-[68px]"
                  >
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
                        {act.label}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate">{act.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* AI Bike Doctor + Upcoming Service Reminder */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => {
                  setExploreMode('doctor');
                  setActiveTab('explore');
                }}
                className="text-left rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm hover:border-[var(--primary)]/40 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 text-[var(--primary)] text-xs font-semibold mb-1.5">
                    <Bot className="w-4 h-4" />
                    <span>Interactive 3D Engine Diagnostics</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                    {t.aiDoctorTitle}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">{t.aiDoctorDesc}</p>
                </div>
                <div className="mt-4 text-xs font-semibold text-[var(--primary)] flex items-center gap-1">
                  Open 3D Engine Inspector <ChevronRight className="w-4 h-4" />
                </div>
              </button>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="flex items-center gap-1.5 font-semibold text-[var(--warning)]">
                      <BellRing className="w-4 h-4" /> {t.upcomingReminder}
                    </span>
                    <span className="font-mono-num text-[var(--text-secondary)]">90d / 3,000 km</span>
                  </div>
                  <div className="font-display text-base font-bold text-[var(--text-primary)]">
                    {selectedVehicle ? `${selectedVehicle.brand} ${selectedVehicle.model}` : 'No vehicle added yet'}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    {selectedVehicle ? (
                      <>
                        Due at{' '}
                        <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                          {selectedVehicle.nextServiceDueOdo.toLocaleString('en-IN')} km
                        </span>{' '}
                        or {selectedVehicle.nextServiceDueDate}.
                      </>
                    ) : (
                      'Add your two-wheeler to enable automated service reminders.'
                    )}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    {selectedVehicle ? history.filter((h) => h.vehicleId === selectedVehicle.id).length : 0} logged records
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab(selectedVehicle ? 'service' : 'history')}
                    className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white min-h-[38px]"
                  >
                    {selectedVehicle ? t.bookService : 'Add Vehicle'}
                  </button>
                </div>
              </div>
            </div>

            {/* Nearby SOS-Ready Garages */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                  {t.nearbyGarages}
                </h3>
                <span className="text-xs font-mono-num font-semibold text-[var(--success)]">
                  {nearbySOSGarages.length} Online Now
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {nearbySOSGarages.slice(0, 4).map(({ outlet, dist }) => (
                  <button
                    key={outlet.id}
                    type="button"
                    onClick={() => setActiveTab('service')}
                    className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 py-3 text-left min-h-[54px]"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {outlet.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {outlet.area} · {outlet.rating.toFixed(1)}★
                      </div>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-[var(--success)] shrink-0">
                      {dist} km
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Recommended Showrooms */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                  {selectedVehicle
                    ? `Recommended Showrooms (${selectedVehicle.brand} Priority)`
                    : 'Recommended Showrooms'}
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('service')}
                  className="text-xs font-semibold text-[var(--primary)]"
                >
                  View all
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-1">
                {recommendedShowrooms.map(({ outlet, road, brandMatch }) => (
                  <button
                    key={outlet.id}
                    type="button"
                    onClick={() => setActiveTab('service')}
                    className="min-w-[230px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left shadow-sm shrink-0"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--warning)]">
                        <Building2 className="w-3.5 h-3.5" />
                        {brandMatch ? `${outlet.brand} Match` : outlet.brand}
                      </span>
                      <span className="inline-flex items-center gap-0.5 font-mono-num text-[var(--text-primary)] font-semibold">
                        <Star className="w-3 h-3 fill-[var(--warning)] text-[var(--warning)]" />
                        {outlet.rating.toFixed(1)}
                      </span>
                    </div>
                    <div className="mt-1.5 font-display text-sm font-bold text-[var(--text-primary)] truncate">
                      {outlet.name}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 font-mono-num">
                      {outlet.area} · {road} km road
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Popular Spare Parts & Recent Service History */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                    Popular Spare Parts
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setExploreMode('market');
                      setMarketInitialTab('spares');
                      setActiveTab('explore');
                    }}
                    className="text-xs font-semibold text-[var(--primary)]"
                  >
                    Spares Store →
                  </button>
                </div>
                <div className="space-y-2">
                  {sparesCatalog.slice(0, 2).map((part) => (
                    <div
                      key={part.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-2.5"
                    >
                      <div className="h-12 w-14 rounded-lg overflow-hidden shrink-0 bg-[var(--surface)]">
                        <SmartImage src={part.imageUrl} alt={part.name} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {part.name}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] font-mono-num">
                          ₹{part.price.toLocaleString('en-IN')} · {part.area}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          addToSparesCart(part.id);
                          setExploreMode('market');
                          setMarketInitialTab('spares');
                          setActiveTab('explore');
                        }}
                        className="rounded-lg bg-[var(--primary)] px-2.5 py-1.5 text-[11px] font-semibold text-white shrink-0 min-h-[34px]"
                      >
                        Reserve
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                    Recent Service History
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className="text-xs font-semibold text-[var(--primary)]"
                  >
                    All Records →
                  </button>
                </div>
                <div className="space-y-2">
                  {history.slice(0, 2).map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setActiveTab('history')}
                      className="w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-2.5 text-left"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {rec.serviceCategory}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] truncate">
                          {rec.outletName} · {rec.date}
                        </div>
                      </div>
                      <span className="font-mono-num text-xs font-bold text-[var(--text-primary)] shrink-0">
                        ₹{rec.cost.toLocaleString('en-IN')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'service' && <RiderServiceModule />}

        {activeTab === 'history' && (
          <RiderVehiclesAndHistory onBookService={() => setActiveTab('service')} />
        )}

        {activeTab === 'explore' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5">
              <button
                type="button"
                onClick={() => setExploreMode('market')}
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold min-h-[42px] transition-colors ${
                  exploreMode === 'market'
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Marketplace &amp; Spares</span>
              </button>
              <button
                type="button"
                onClick={() => setExploreMode('doctor')}
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold min-h-[42px] transition-colors ${
                  exploreMode === 'doctor'
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>AI Bike Doctor (3D)</span>
              </button>
            </div>

            {exploreMode === 'market' ? (
              <RiderMarketplace key={marketInitialTab} initialTab={marketInitialTab} />
            ) : (
              <RiderBikeDoctor
                onTriggerSOS={triggerSOSWithIssue}
                onBookService={() => setActiveTab('service')}
              />
            )}
          </div>
        )}

        {activeTab === 'profile' && <RiderProfile />}
      </div>

      {/* Location Selector Bottom Sheet */}
      <BottomSheet
        open={locationSheetOpen}
        onClose={() => setLocationSheetOpen(false)}
        title="Hyderabad Service Location"
        subtitle="Used for roadside SOS dispatch & 0–50 km workshop search"
      >
        <div className="space-y-4">
          <button
            type="button"
            disabled={locatingGps}
            onClick={handleRequestDeviceLocation}
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] py-3 text-xs font-bold text-white min-h-[48px] disabled:opacity-60"
          >
            <Crosshair className="w-4 h-4" />
            <span>{locatingGps ? 'Requesting Device GPS...' : 'Use Device GPS Location'}</span>
          </button>

          {gpsStatusMsg && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 py-2.5 text-xs text-[var(--text-primary)]">
              {gpsStatusMsg}
            </div>
          )}

          <div>
            <div className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
              Select Hyderabad Locality Manually
            </div>
            <div className="grid grid-cols-2 gap-2">
              {HYDERABAD_AREAS.map((area) => {
                const active = riderProfile.area === area.name;
                return (
                  <button
                    key={area.name}
                    type="button"
                    onClick={() => {
                      setRiderArea(area.name);
                      setLocationSheetOpen(false);
                    }}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold min-h-[44px] ${
                      active
                        ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]'
                        : 'border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-primary)]'
                    }`}
                  >
                    {area.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </BottomSheet>

      <RiderSOSModal
        open={sosModalOpen}
        onClose={() => setSosModalOpen(false)}
        initialIssue={sosInitialIssue}
      />
    </MobileAppShell>
  );
};
