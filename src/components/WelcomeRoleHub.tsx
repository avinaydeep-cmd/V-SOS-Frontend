import React, { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  Phone,
  ShieldCheck,
  Smartphone,
  User,
  Wrench,
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { Motorcycle3D } from './three/Motorcycle3D';
import { IMAGES } from '../data/seedData';
import { LanguageCode, UserRole } from '../types/bikesos';

const ROLE_CARDS: {
  role: UserRole;
  title: string;
  subtitle: string;
  credentials: string;
  highlights: string[];
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    role: 'rider',
    title: 'Rider Mobile App',
    subtitle: 'Ananya Reddy · Honda Activa 6G & Classic 350',
    credentials: 'Demo Phone: +91 91210 88220 · OTP 4821',
    highlights: [
      'One-tap SOS dispatch with live 30s countdown & Hyderabad GPS',
      'AI Bike Doctor with interactive 3D engine inspection',
      '0–50 km Service Discovery, Spares Q&A & Buy/Sell Marketplace',
    ],
    icon: User,
  },
  {
    role: 'garage',
    title: 'Garage Partner App',
    subtitle: 'Sri Sai Bike Care · Madhapur (24/7 SOS ON)',
    credentials: 'Demo Partner: Srinivas Rao · Launch Plan ₹49/mo',
    highlights: [
      '24/7 SOS ON/OFF availability & 30s incoming SOS acceptance',
      'Mechanic dispatch, status updates & ₹250 + ₹10/km billing',
      'Service bookings, spares responses & ₹49 / ₹499 / ₹4,999 plans',
    ],
    icon: Wrench,
  },
  {
    role: 'manager',
    title: 'Authorised Showroom Manager',
    subtitle: 'Prime Motors Showroom · Honda (Madhapur & Jubilee Hills)',
    credentials: 'Demo Manager: Prime Motors · ₹4,999/mo + ₹500 extra sup',
    highlights: [
      'Pending job queue with spares inventory & 1-tap supervisor assignment',
      'Multi-branch billing, supervisor management & performance reports',
      'Customer service history & appointment capacity overview',
    ],
    icon: Building2,
  },
  {
    role: 'supervisor',
    title: 'Showroom Supervisor App',
    subtitle: 'Suresh Babu · Prime Motors Madhapur',
    credentials: 'Demo Supervisor: Suresh Babu · Team: Ramesh, Prakash, Imran',
    highlights: [
      'Manager-assigned jobs & 1-tap mechanic allocation (no mechanic login)',
      'Full job status workflow, repair notes & customer approval requests',
      'Walk-in service intake synced directly to branch analytics',
    ],
    icon: ClipboardCheck,
  },
  {
    role: 'admin',
    title: 'BIKE SOS Super Admin',
    subtitle: 'Hyderabad Mobility Operations Command Centre',
    credentials: 'Demo Admin: Vinay Deep A. · Super Admin RBAC',
    highlights: [
      'Live Hyderabad SOS map, failed dispatch investigator & ₹50 refund queue',
      'Garage verification, quality complaint flagging & marketplace approvals',
      'AI Business Intelligence, subscription MRR analytics & audit logs',
    ],
    icon: ShieldCheck,
  },
];

export const WelcomeRoleHub: React.FC = () => {
  const { setActiveRole, language, setLanguage, updateRiderProfile, riderProfile } = useAppState();
  const [showOnboardingModal, setShowOnboardingModal] = useState(false);
  const [step, setStep] = useState<'phone' | 'otp' | 'setup'>('phone');
  const [phone, setPhone] = useState('9121088220');
  const [otp, setOtp] = useState('4821');
  const [name, setName] = useState(riderProfile.name);
  const [locationConsent, setLocationConsent] = useState(true);
  const [notifConsent, setNotifConsent] = useState(true);
  const [termsConsent, setTermsConsent] = useState(true);

  const completeOnboarding = (e: React.FormEvent) => {
    e.preventDefault();
    updateRiderProfile({
      name: name.trim() || 'Ananya Reddy',
      phone: `+91 ${phone}`,
      onboarded: true,
    });
    setShowOnboardingModal(false);
    setActiveRole('rider');
  };

  return (
    <div className="min-h-screen bg-[#101216] text-[#F5F5F5]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
        {/* Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch mb-12">
          <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-[#303640] bg-[#171A20] p-6 sm:p-8">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#A5A9B0] mb-4">
                <span>Hyderabad Launch Ecosystem</span>
                <span aria-hidden="true">·</span>
                <span>57 Lakh Two-Wheelers</span>
                <span aria-hidden="true">·</span>
                <span>INR (₹)</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#F5F5F5] leading-[1.1] max-w-2xl mb-4">
                One tap sends your bike help on the way.
              </h1>

              <p className="text-sm sm:text-base text-[#A5A9B0] leading-relaxed max-w-2xl mb-6">
                Unified two-wheeler roadside SOS dispatch, authorised showroom &amp; garage servicing,
                AI engine diagnostics, spare parts discovery, and vehicle marketplace — synchronized live
                across all five operational roles.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveRole('rider')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E53935] px-5 py-3 text-sm font-semibold text-white hover:bg-[#FF654F] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Launch Rider App</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('phone');
                    setShowOnboardingModal(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#303640] bg-[#1D222A] px-5 py-3 text-sm font-medium text-[#F5F5F5] hover:border-[#A5A9B0] transition-colors whitespace-nowrap shrink-0"
                >
                  <Smartphone className="w-4 h-4 text-[#FF654F]" />
                  <span>Try Rider OTP Onboarding</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#303640]">
                <div>
                  <div className="font-mono-num text-lg sm:text-xl font-semibold text-[#F5F5F5]">₹50</div>
                  <div className="text-xs text-[#A5A9B0]">SOS fee (100% refundable if unserved)</div>
                </div>
                <div>
                  <div className="font-mono-num text-lg sm:text-xl font-semibold text-[#F5F5F5]">30 sec</div>
                  <div className="text-xs text-[#A5A9B0]">Auto-cascading garage dispatch window</div>
                </div>
                <div>
                  <div className="font-mono-num text-lg sm:text-xl font-semibold text-[#F5F5F5]">0–50 km</div>
                  <div className="text-xs text-[#A5A9B0]">Showroom &amp; garage radius search</div>
                </div>
              </div>
            </div>
          </div>

          {/* 3D Motorcycle Hero Stage */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-[#303640] bg-[#171A20] p-4 sm:p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[#A5A9B0]">
                Interactive 3D Garage Showcase · Drag to orbit
              </span>
              <span className="text-xs font-mono-num text-[#35C98A]">WebGL Studio</span>
            </div>
            <Motorcycle3D
              category="sport"
              accentColor="#E53935"
              interactive
              className="w-full h-64 sm:h-72 lg:h-full min-h-[250px]"
              fallbackImage={IMAGES.sport}
            />
            <div className="mt-3 flex items-center justify-between text-xs text-[#A5A9B0]">
              <span>Roadside Charge: ₹250 (first 5 km) + ₹10/km</span>
              <span className="text-[#F5F5F5] font-medium">Hyderabad Pilot</span>
            </div>
          </div>
        </section>

        {/* Five Role Workspaces */}
        <section className="mb-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F5F5F5]">
                Interactive Role Switcher
              </h2>
              <p className="text-sm text-[#A5A9B0]">
                Every action (SOS dispatch, bookings, spares Q&amp;A, supervisor assignments, refunds) updates shared live state across roles.
              </p>
            </div>
            <span className="text-xs text-[#A5A9B0] whitespace-nowrap">
              Simulated local demo mode · No real payment charges
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ROLE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.role}
                  type="button"
                  onClick={() => setActiveRole(card.role)}
                  className="group text-left flex flex-col justify-between rounded-2xl border border-[#303640] bg-[#171A20] p-5 hover:border-[#E53935] hover:bg-[#1D222A] transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1D222A] border border-[#303640] text-[#E53935] group-hover:bg-[#E53935] group-hover:text-white transition-colors">
                        <Icon className="w-5 h-5" />
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#A5A9B0] group-hover:text-[#F5F5F5] group-hover:translate-x-0.5 transition-transform" />
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#F5F5F5] mb-1">
                      {card.title}
                    </h3>
                    <p className="text-xs text-[#A5A9B0] mb-3">{card.subtitle}</p>
                    <ul className="space-y-1.5 mb-4">
                      {card.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2 text-xs text-[#F5F5F5]/85">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#35C98A] shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="pt-3 border-t border-[#303640]/80 text-[11px] font-mono-num text-[#A5A9B0]">
                    {card.credentials}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Rider OTP Onboarding Flow Modal */}
      {showOnboardingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#303640] bg-[#171A20] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F5F5F5]">
                  BIKE SOS Rider Onboarding
                </h3>
                <p className="text-xs text-[#A5A9B0]">
                  Step {step === 'phone' ? '1 of 3' : step === 'otp' ? '2 of 3' : '3 of 3'} · Hyderabad Pilot
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOnboardingModal(false)}
                className="text-xs text-[#A5A9B0] hover:text-white"
              >
                Close
              </button>
            </div>

            {step === 'phone' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#A5A9B0] mb-1.5">
                    Preferred Language
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { code: 'en', label: 'English' },
                      { code: 'te', label: 'తెలుగు' },
                      { code: 'hi', label: 'हिन्दी' },
                    ].map((l) => (
                      <button
                        key={l.code}
                        type="button"
                        onClick={() => setLanguage(l.code as LanguageCode)}
                        className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                          language === l.code
                            ? 'border-[#E53935] bg-[#E53935]/15 text-white'
                            : 'border-[#303640] bg-[#1D222A] text-[#A5A9B0]'
                        }`}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#A5A9B0] mb-1.5">
                    Mobile Number (Demo)
                  </label>
                  <div className="flex items-center rounded-xl border border-[#303640] bg-[#101216] px-3">
                    <Phone className="w-4 h-4 text-[#A5A9B0] mr-2" />
                    <span className="text-sm text-[#A5A9B0] mr-1">+91</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full bg-transparent py-2.5 text-sm text-[#F5F5F5] focus:outline-none font-mono-num"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('otp')}
                  className="w-full rounded-xl bg-[#E53935] py-3 text-sm font-semibold text-white hover:bg-[#FF654F] transition-colors"
                >
                  Send Demo OTP
                </button>
              </div>
            )}

            {step === 'otp' && (
              <div className="space-y-4">
                <p className="text-xs text-[#A5A9B0]">
                  Enter simulated 4-digit OTP sent to <span className="text-[#F5F5F5] font-mono-num">+91 {phone}</span> (Demo OTP: <span className="text-[#35C98A] font-mono-num">4821</span>)
                </p>
                <input
                  type="text"
                  maxLength={4}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="w-full rounded-xl border border-[#303640] bg-[#101216] py-3 text-center text-xl font-mono-num tracking-[0.5em] text-[#F5F5F5] focus:border-[#E53935] focus:outline-none"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStep('phone')}
                    className="w-1/3 rounded-xl border border-[#303640] py-2.5 text-xs font-medium text-[#A5A9B0]"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('setup')}
                    className="w-2/3 rounded-xl bg-[#E53935] py-2.5 text-sm font-semibold text-white"
                  >
                    Verify OTP
                  </button>
                </div>
              </div>
            )}

            {step === 'setup' && (
              <form onSubmit={completeOnboarding} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#A5A9B0] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl border border-[#303640] bg-[#101216] px-3 py-2.5 text-sm text-[#F5F5F5] focus:border-[#E53935] focus:outline-none"
                  />
                </div>
                <div className="space-y-2 rounded-xl border border-[#303640] bg-[#101216] p-3 text-xs">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={locationConsent}
                      onChange={(e) => setLocationConsent(e.target.checked)}
                      className="mt-0.5 accent-[#E53935]"
                    />
                    <span className="text-[#A5A9B0]">
                      <strong className="text-[#F5F5F5]"><MapPin className="inline w-3 h-3 mr-1 text-[#E53935]" />Location Access:</strong> Share GPS coordinates during SOS &amp; nearby garage search.
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={notifConsent}
                      onChange={(e) => setNotifConsent(e.target.checked)}
                      className="mt-0.5 accent-[#E53935]"
                    />
                    <span className="text-[#A5A9B0]">
                      <strong className="text-[#F5F5F5]">Notifications:</strong> Mechanic arrival alerts, spare parts replies &amp; 90-day service reminders.
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={termsConsent}
                      onChange={(e) => setTermsConsent(e.target.checked)}
                      className="mt-0.5 accent-[#E53935]"
                    />
                    <span className="text-[#A5A9B0]">
                      Accept BIKE SOS Terms of Service &amp; Privacy Policy.
                    </span>
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#E53935] py-3 text-sm font-semibold text-white hover:bg-[#FF654F] transition-colors"
                >
                  Complete Setup &amp; Enter Rider App
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
