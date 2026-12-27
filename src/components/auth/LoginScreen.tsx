import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
  Wrench,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { apiClient } from '../../services/apiClient';
import { BRAND_MODELS, HYDERABAD_AREAS, IMAGES } from '../../data/seedData';
import { SmartImage } from '../common/SmartImage';
import { BottomSheet } from '../mobile/BottomSheet';
import { ThemeSwitcherControl } from '../mobile/ThemeSwitcherControl';

const COUNTRY_CODES = [
  { code: '+91', label: 'IN +91' },
  { code: '+971', label: 'AE +971' },
  { code: '+44', label: 'UK +44' },
  { code: '+1', label: 'US +1' },
];

const ROLE_ICON: Record<string, React.FC<{ className?: string }>> = {
  rider: User,
  garage: Wrench,
  manager: Building2,
  supervisor: ClipboardCheck,
  admin: ShieldCheck,
};

export const LoginScreen: React.FC = () => {
  const {
    demoMode,
    demoAccounts,
    verifyOtpAndLogin,
    loginWithPassword,
    registerWithPassword,
    registerPartner,
    loginWithDemoAccount,
  } = useAppState();

  const [authMethod, setAuthMethod] = useState<'otp' | 'password'>('password');
  const [passwordAction, setPasswordAction] = useState<'login' | 'register' | 'forgot'>('login');
  const [forgotStep, setForgotStep] = useState<'phone' | 'reset'>('phone');
  const [registerRole, setRegisterRole] = useState<'rider' | 'garage' | 'manager'>('rider');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [brandName, setBrandName] = useState('Honda');
  const [area, setArea] = useState('Madhapur');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [resetOtpHint, setResetOtpHint] = useState<string | undefined>();
  const [demoOtpHint, setDemoOtpHint] = useState<string | undefined>();
  const [recognizedLabel, setRecognizedLabel] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [legalSheet, setLegalSheet] = useState<'terms' | 'privacy' | null>(null);
  const [demoSheetOpen, setDemoSheetOpen] = useState(false);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = window.setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSeconds]);

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      if (demoMode) {
        const res = await apiClient.requestOtpSandbox(countryCode, phone);
        setDemoOtpHint(res.demoOtpHint);
        setRecognizedLabel(res.recognizedRoleLabel);
        setStep('otp');
        setResendSeconds(30);
        if (res.demoOtpHint) {
          setOtp(res.demoOtpHint);
        }
      } else {
        const res = await apiClient.requestOtpV1(countryCode, phone);
        setDemoOtpHint(res.devOtpHint);
        setRecognizedLabel(res.recognizedRole || 'Registered Account');
        setStep('otp');
        setResendSeconds(30);
        if (res.devOtpHint) {
          setOtp(res.devOtpHint);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      await verifyOtpAndLogin(countryCode, phone, otp, fullName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestPasswordReset = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setLoading(true);
    try {
      const result = await apiClient.requestPasswordResetOtpV1(countryCode, phone);
      setResetOtpHint(result.devOtpHint);
      setResetOtp(result.devOtpHint || '');
      setForgotStep('reset');
      setResendSeconds(result.resendCooldownSeconds);
      setNoticeMsg('If an account exists for this number, a password reset code has been sent.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to request a password reset code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      await apiClient.resetPasswordWithOtpV1({
        countryCode,
        phone,
        otp: resetOtp,
        newPassword,
      });
      setPasswordAction('login');
      setForgotStep('phone');
      setPassword('');
      setNewPassword('');
      setResetOtp('');
      setResetOtpHint(undefined);
      setNoticeMsg('Password updated. Sign in with your new password.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reset password. Check the code and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      if (passwordAction === 'register') {
        if (!fullName.trim() || fullName.trim().length < 2) {
          setErrorMsg('Please enter your full name to create an account.');
          setLoading(false);
          return;
        }
        if (registerRole === 'rider') {
          await registerWithPassword(countryCode, phone, password, fullName.trim());
        } else {
          if (!businessName.trim() || businessName.trim().length < 2) {
            setErrorMsg(
              registerRole === 'garage'
                ? 'Please enter your garage / workshop name.'
                : 'Please enter your authorised showroom name.'
            );
            setLoading(false);
            return;
          }
          await registerPartner({
            accountType: registerRole,
            countryCode,
            phone,
            password,
            fullName: fullName.trim(),
            businessName: businessName.trim(),
            brandName: registerRole === 'manager' ? brandName : undefined,
            area,
            address: address.trim() || `${area}, Hyderabad`,
          });
        }
      } else {
        await loginWithPassword(countryCode, phone, password);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : passwordAction === 'register'
            ? 'Unable to create account'
            : 'Invalid mobile number or password'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDemoAccount = async (accountId: string) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await loginWithDemoAccount(accountId);
      setDemoSheetOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] flex flex-col justify-center pt-safe pb-safe px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md lg:max-w-5xl">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-[0_20px_50px_rgba(17,21,27,0.08)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.45)] overflow-hidden"
        >
          {/* Left / Top: Full-Bleed Motorcycle Showcase Panel */}
          <div className="lg:col-span-6 relative min-h-[220px] sm:min-h-[260px] lg:min-h-[620px] bg-[#14181F] flex flex-col justify-between overflow-hidden">
            <SmartImage
              src={IMAGES.loginHero}
              alt="BIKE SOS studio motorcycle"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#11151B]/85 via-[#11151B]/25 to-[#11151B]/95" />

            {/* Top Brand Overlay */}
            <div className="relative z-10 p-5 sm:p-7 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#D92732] to-[#A91F29] text-xs font-bold text-white shadow-lg shadow-black/30">
                  SOS
                </span>
                <div>
                  <div className="font-display text-lg font-bold tracking-tight text-white">
                    BIKE SOS
                  </div>
                  <div className="text-[11px] font-medium text-white/75">
                    Hyderabad Roadside &amp; Service Network
                  </div>
                </div>
              </div>
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/35 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-white/90">
                <span className="h-1.5 w-1.5 rounded-full bg-[#35B982]" />
                24/7 Live Network
              </span>
            </div>

            {/* Bottom Value Proposition Overlay */}
            <div className="relative z-10 p-5 sm:p-7 space-y-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
                  One Tap. Help Is On The Way.
                </h2>
                <p className="text-xs sm:text-sm text-white/80 mt-1 max-w-md">
                  Instant roadside rescue, scheduled servicing, and branch operations across Hyderabad.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {[
                  '30s SOS Dispatch',
                  'Authorised Showrooms & Garages',
                  '₹50 Refundable Fee',
                ].map((pill) => (
                  <span
                    key={pill}
                    className="rounded-lg border border-white/15 bg-white/10 backdrop-blur-md px-2.5 py-1 text-[11px] font-medium text-white/95"
                  >
                    {pill}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Right / Bottom: Clean Authentication Panel */}
          <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between bg-[var(--surface)]">
            <div>
              {/* Top Utility Row: Portal Label + Theme Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-secondary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--primary)]" />
                  <span>Secure Sign In</span>
                </div>
                <ThemeSwitcherControl compact />
              </div>

              {authMethod === 'otp' && step === 'otp' && (
                <button
                  type="button"
                  onClick={() => {
                    setStep('phone');
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-3 min-h-[36px]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Change number</span>
                </button>
              )}

              <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--text-primary)] text-balance">
                {passwordAction === 'forgot'
                  ? forgotStep === 'phone'
                    ? 'Reset your password'
                    : 'Choose a new password'
                  : authMethod === 'otp' && step === 'otp'
                    ? 'Verify mobile OTP'
                    : authMethod === 'password' && passwordAction === 'register'
                      ? registerRole === 'garage'
                        ? 'Register Garage Partner'
                        : registerRole === 'manager'
                          ? 'Register Showroom Manager'
                          : 'Create Rider account'
                      : 'Welcome back'}
              </h1>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                {passwordAction === 'forgot'
                  ? forgotStep === 'phone'
                    ? 'Enter your registered mobile number to receive a one-time reset code.'
                    : `Enter the code sent to ${countryCode} ${phone} and set a new password.`
                  : authMethod === 'otp' && step === 'otp'
                    ? `Enter the 6-digit verification code sent to ${countryCode} ${phone}.`
                    : authMethod === 'password' && passwordAction === 'register'
                      ? 'Set up your account to access BIKE SOS services and operations.'
                      : 'Sign in with your registered mobile number to continue.'}
              </p>

              {/* Auth Method Segmented Control */}
              {passwordAction !== 'forgot' && (authMethod === 'password' || step === 'phone') && (
                <div className="mt-5 grid grid-cols-2 rounded-2xl bg-[var(--surface-secondary)] p-1 border border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMethod('password');
                      setStep('phone');
                      setErrorMsg(null);
                    }}
                    className={`h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      authMethod === 'password'
                        ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-sm'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Password</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMethod('otp');
                      setErrorMsg(null);
                    }}
                    className={`h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      authMethod === 'otp'
                        ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-sm'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Mobile OTP</span>
                  </button>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-[var(--danger)]/35 bg-[var(--danger)]/10 px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]"
                >
                  {errorMsg}
                </div>
              )}
              {noticeMsg && (
                <div
                  role="status"
                  className="mt-4 rounded-xl border border-[var(--success)]/35 bg-[var(--success)]/10 px-3.5 py-2.5 text-xs font-medium text-[var(--success)]"
                >
                  {noticeMsg}
                </div>
              )}

              {passwordAction === 'forgot' ? (
                <form
                  onSubmit={forgotStep === 'phone' ? handleRequestPasswordReset : handleResetPassword}
                  className="mt-5 space-y-4"
                >
                  {forgotStep === 'phone' ? (
                    <div>
                      <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                        Mobile Number
                      </label>
                      <div className="flex gap-2">
                        <select
                          aria-label="Country code"
                          value={countryCode}
                          onChange={(e) => setCountryCode(e.target.value)}
                          className="h-12 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                        >
                          {COUNTRY_CODES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                        <div className="relative flex-1">
                          <Phone className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="tel"
                            inputMode="numeric"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="91210 88220"
                            className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] pl-10 pr-3.5 text-sm font-mono-num text-[var(--text-primary)] focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
                        Reset code requested for <strong className="text-[var(--text-primary)]">{countryCode} {phone}</strong>
                      </div>
                      {resetOtpHint && (
                        <div className="rounded-xl border border-[var(--success)]/35 bg-[var(--success)]/10 px-3.5 py-2.5 text-xs text-[var(--success)]">
                          Development OTP: <strong className="font-mono-num">{resetOtpHint}</strong>
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                          Verification Code
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          required
                          value={resetOtp}
                          onChange={(e) => setResetOtp(e.target.value)}
                          placeholder="6-digit OTP"
                          className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 text-center text-xl font-mono-num tracking-[0.4em] text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                          New Password
                        </label>
                        <input
                          type="password"
                          autoComplete="new-password"
                          required
                          minLength={6}
                          maxLength={128}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="At least 6 characters"
                          className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                        />
                      </div>
                      <div className="text-center">
                        <button
                          type="button"
                          disabled={resendSeconds > 0 || loading}
                          onClick={() => void handleRequestPasswordReset()}
                          className="text-xs font-medium text-[var(--primary)] disabled:text-[var(--text-secondary)] min-h-[40px] px-3"
                        >
                          {resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : 'Resend code'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setForgotStep('phone');
                            setResetOtp('');
                            setResetOtpHint(undefined);
                            setErrorMsg(null);
                            setNoticeMsg(null);
                          }}
                          className="ml-3 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] min-h-[40px] px-2"
                        >
                          Change number
                        </button>
                      </div>
                    </>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-sm font-semibold text-white shadow-md shadow-[var(--primary)]/20 active:scale-[0.99] transition-all disabled:opacity-60"
                  >
                    {loading
                      ? forgotStep === 'phone'
                        ? 'Sending code...'
                        : 'Updating password...'
                      : forgotStep === 'phone'
                        ? 'Send reset code'
                        : 'Reset password'}
                  </button>
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setPasswordAction('login');
                        setForgotStep('phone');
                        setResetOtp('');
                        setResetOtpHint(undefined);
                        setErrorMsg(null);
                        setNoticeMsg(null);
                      }}
                      className="text-xs font-medium text-[var(--primary)] hover:underline min-h-[40px] px-2"
                    >
                      Back to sign in
                    </button>
                  </div>
                </form>
              ) : authMethod === 'password' ? (
                <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
                  {passwordAction === 'register' && (
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        Account Type
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'rider', label: 'Rider', icon: User },
                            { id: 'garage', label: 'Garage', icon: Wrench },
                            { id: 'manager', label: 'Showroom', icon: Building2 },
                          ] as const
                        ).map((r) => {
                          const Icon = r.icon;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                setRegisterRole(r.id);
                                setErrorMsg(null);
                              }}
                              className={`h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                                registerRole === r.id
                                  ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]'
                                  : 'border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                              <span>{r.label}</span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Showroom Supervisors are added by their Showroom Manager; Super Admins are provisioned by existing Admins.
                      </p>
                    </div>
                  )}

                  {passwordAction === 'login' && demoMode && demoAccounts.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                        Quick-fill mobile for any role (Password: <code className="font-mono-num font-semibold text-[var(--text-primary)]">bikesos123</code>):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {demoAccounts.slice(0, 5).map((acc) => {
                          const digits = acc.phone.replace(/\D/g, '').slice(-10);
                          const shortRole =
                            acc.role === 'rider'
                              ? 'Rider'
                              : acc.role === 'garage'
                                ? 'Garage'
                                : acc.role === 'manager'
                                  ? 'Manager'
                                  : acc.role === 'supervisor'
                                    ? 'Supervisor'
                                    : 'Admin';
                          const selected = phone.replace(/\D/g, '').slice(-10) === digits;
                          return (
                            <button
                              key={acc.id}
                              type="button"
                              onClick={() => {
                                setPhone(digits);
                                setPassword('bikesos123');
                                setErrorMsg(null);
                              }}
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                selected
                                  ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                                  : 'border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-primary)] hover:border-[var(--primary)]/50'
                              }`}
                            >
                              {shortRole}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      Mobile Number
                    </label>
                    <div className="flex gap-2">
                      <select
                        aria-label="Country code"
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className="h-12 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <div className="relative flex-1">
                        <Phone className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          inputMode="numeric"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="91210 88220"
                          className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] pl-10 pr-3.5 text-sm font-mono-num text-[var(--text-primary)] focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {passwordAction === 'register' && (
                    <>
                      <div>
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                          {registerRole === 'rider' ? 'Full Name' : 'Owner / Manager Full Name'}
                        </label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder={registerRole === 'rider' ? 'e.g. Ananya Reddy' : 'e.g. Srinivas Rao'}
                          className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:outline-none"
                        />
                      </div>

                      {registerRole !== 'rider' && (
                        <>
                          <div>
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                              {registerRole === 'garage' ? 'Garage / Workshop Name' : 'Authorised Showroom Name'}
                            </label>
                            <input
                              type="text"
                              required
                              value={businessName}
                              onChange={(e) => setBusinessName(e.target.value)}
                              placeholder={
                                registerRole === 'garage'
                                  ? 'e.g. Sri Sai Bike Care'
                                  : 'e.g. Prime Honda Madhapur'
                              }
                              className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:outline-none"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            {registerRole === 'manager' && (
                              <div>
                                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                                  OEM Brand
                                </label>
                                <select
                                  value={brandName}
                                  onChange={(e) => setBrandName(e.target.value)}
                                  className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]"
                                >
                                  {Object.keys(BRAND_MODELS).map((b) => (
                                    <option key={b} value={b}>
                                      {b}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                            <div className={registerRole === 'manager' ? '' : 'col-span-2'}>
                              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                                Hyderabad Locality
                              </label>
                              <select
                                value={area}
                                onChange={(e) => setArea(e.target.value)}
                                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-xs text-[var(--text-primary)]"
                              >
                                {HYDERABAD_AREAS.map((a) => (
                                  <option key={a.name} value={a.name}>
                                    {a.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                              Workshop / Branch Address
                            </label>
                            <input
                              type="text"
                              required
                              value={address}
                              onChange={(e) => setAddress(e.target.value)}
                              placeholder={`e.g. Plot 42, Main Road, ${area}, Hyderabad`}
                              className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 text-xs text-[var(--text-primary)] focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:outline-none"
                            />
                          </div>
                        </>
                      )}
                    </>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-medium text-[var(--text-secondary)]">
                        Password
                      </label>
                      {passwordAction === 'login' && !demoMode && (
                        <button
                          type="button"
                          onClick={() => {
                            setPasswordAction('forgot');
                            setForgotStep('phone');
                            setResetOtp('');
                            setResetOtpHint(undefined);
                            setErrorMsg(null);
                            setNoticeMsg(null);
                          }}
                          className="text-xs font-semibold text-[var(--primary)] hover:underline"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={passwordAction === 'register' ? 'Create password (min 6 chars)' : 'Enter your password'}
                        className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] pl-10 pr-11 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 focus:bg-[var(--surface)] focus:outline-none transition-all"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-sm font-semibold text-white shadow-md shadow-[var(--primary)]/20 active:scale-[0.99] transition-all disabled:opacity-60"
                  >
                    {loading
                      ? passwordAction === 'register'
                        ? 'Creating account...'
                        : 'Signing in...'
                      : passwordAction === 'register'
                        ? registerRole === 'garage'
                          ? 'Register Garage Partner'
                          : registerRole === 'manager'
                            ? 'Register Showroom Manager'
                            : 'Create Rider Account'
                        : 'Sign In'}
                  </button>

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPasswordAction((m) => (m === 'login' ? 'register' : 'login'));
                        setErrorMsg(null);
                      }}
                      className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--primary)] transition-colors min-h-[36px] px-2"
                    >
                      {passwordAction === 'login' ? (
                        <>
                          New to BIKE SOS?{' '}
                          <span className="font-semibold text-[var(--primary)] hover:underline">
                            Create an account
                          </span>
                        </>
                      ) : (
                        <>
                          Already have an account?{' '}
                          <span className="font-semibold text-[var(--primary)] hover:underline">
                            Sign in
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              ) : step === 'phone' ? (
                <form onSubmit={handleRequestOtp} className="mt-5 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      Mobile Number
                    </label>
                    <div className="flex gap-2">
                      <select
                        aria-label="Country code"
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className="h-12 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 text-sm font-medium text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <div className="relative flex-1">
                        <Phone className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          inputMode="numeric"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="91210 88220"
                          className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] pl-10 pr-3.5 text-sm font-mono-num text-[var(--text-primary)] focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      Name (for new Rider accounts)
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Optional for existing accounts"
                      className="h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-sm font-semibold text-white shadow-md shadow-[var(--primary)]/20 active:scale-[0.99] transition-all disabled:opacity-60"
                  >
                    {loading ? 'Sending OTP...' : 'Continue with OTP'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3.5 py-2.5 text-xs flex items-center justify-between">
                    <span className="text-[var(--text-secondary)]">Account Type</span>
                    <span className="font-semibold text-[var(--text-primary)]">{recognizedLabel}</span>
                  </div>

                  {demoOtpHint && (
                    <div className="rounded-xl border border-[var(--success)]/35 bg-[var(--success)]/10 px-3.5 py-2.5 text-xs text-[var(--success)] flex items-center justify-between">
                      <span>Demo OTP Preview (SMS disabled in preview)</span>
                      <strong className="font-mono-num text-sm">{demoOtpHint}</strong>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                      Verification Code (OTP)
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        placeholder={demoMode ? '4821' : '6-digit OTP'}
                        className="h-13 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] pl-10 pr-4 text-center text-xl font-mono-num tracking-[0.4em] text-[var(--text-primary)] focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-sm font-semibold text-white shadow-md shadow-[var(--primary)]/20 active:scale-[0.99] transition-all disabled:opacity-60"
                  >
                    {loading ? 'Verifying...' : 'Verify & Sign In'}
                  </button>

                  <div className="text-center">
                    <button
                      type="button"
                      disabled={resendSeconds > 0 || loading}
                      onClick={() => handleRequestOtp()}
                      className="text-xs font-medium text-[var(--primary)] disabled:text-[var(--text-secondary)] min-h-[44px] px-3"
                    >
                      {resendSeconds > 0 ? `Resend OTP in ${resendSeconds}s` : 'Resend OTP'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-[var(--border)] space-y-3">
              {demoMode && demoAccounts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDemoSheetOpen(true)}
                  className="w-full h-11 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] hover:border-[var(--primary)]/50 px-4 text-xs font-semibold text-[var(--text-primary)] flex items-center justify-center gap-2 transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[var(--primary)]" />
                  <span>Demo Mode: Sign In to Any Role Account (5 Roles)</span>
                </button>
              )}

              <p className="text-[11px] text-center text-[var(--text-secondary)]">
                By continuing, you agree to BIKE SOS{' '}
                <button
                  type="button"
                  onClick={() => setLegalSheet('terms')}
                  className="underline text-[var(--text-primary)]"
                >
                  Terms of Service
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => setLegalSheet('privacy')}
                  className="underline text-[var(--text-primary)]"
                >
                  Privacy Policy
                </button>
                .
              </p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Demo Account Selector Bottom Sheet (Server-enforced Demo Auth) */}
      <BottomSheet
        open={demoSheetOpen}
        onClose={() => setDemoSheetOpen(false)}
        title="Demo Mode — Authenticated Role Accounts"
        subtitle="Select a verified test account to sign in with server-issued credentials"
      >
        <div className="space-y-2.5">
          {demoAccounts.map((acc) => {
            const Icon = ROLE_ICON[acc.role] || User;
            return (
              <button
                key={acc.id}
                type="button"
                disabled={loading}
                onClick={() => handleDemoAccount(acc.id)}
                className="w-full flex items-center gap-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)]/50 hover:border-[var(--primary)] hover:bg-[var(--surface)] p-3.5 text-left transition-all min-h-[60px]"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
                    {acc.name}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">{acc.roleLabel}</div>
                  <div className="text-[11px] font-mono-num text-[var(--text-secondary)]">{acc.phone}</div>
                </div>
                <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" />
              </button>
            );
          })}
          <p className="text-[11px] text-[var(--text-secondary)] pt-2">
            Note: In production (`DATABASE_URL` configured), users authenticate via password or mobile OTP and roles are determined strictly on the server.
          </p>
        </div>
      </BottomSheet>

      {/* Terms & Privacy Bottom Sheet */}
      <BottomSheet
        open={legalSheet !== null}
        onClose={() => setLegalSheet(null)}
        title={legalSheet === 'terms' ? 'BIKE SOS Terms of Service' : 'BIKE SOS Privacy Policy'}
      >
        <div className="space-y-3 text-xs leading-relaxed text-[var(--text-secondary)]">
          {legalSheet === 'terms' ? (
            <>
              <p>
                <strong className="text-[var(--text-primary)]">1. Emergency Roadside Dispatch:</strong>{' '}
                BIKE SOS charges the server-quoted platform dispatch fee. Eligible fees are recorded for refund processing if no SOS-enabled garage accepts or the mechanic cannot service your two-wheeler on-site. Direct garage roadside visit charges are shown in the server quote.
              </p>
              <p>
                <strong className="text-[var(--text-primary)]">2. Regular Servicing:</strong>{' '}
                Scheduled showroom and garage bookings carry ₹0 BIKE SOS rider commission. You pay the outlet directly after inspecting your vehicle.
              </p>
              <p>
                <strong className="text-[var(--text-primary)]">3. Safety Disclaimer:</strong>{' '}
                BIKE SOS covers mechanical breakdowns only. For road traffic accidents or medical emergencies, dial 112 / 108 immediately.
              </p>
            </>
          ) : (
            <>
              <p>
                <strong className="text-[var(--text-primary)]">Location &amp; Camera Permissions:</strong>{' '}
                GPS coordinates are collected only during active SOS dispatch or 0–50 km workshop discovery. Camera/photo uploads are used strictly for AI Bike Doctor guidance, walk-in records, or complaint evidence.
              </p>
              <p>
                <strong className="text-[var(--text-primary)]">Data Minimization:</strong>{' '}
                Phone numbers and registration plates are masked on public marketplace listings and shared only with assigned workshops.
              </p>
            </>
          )}
        </div>
      </BottomSheet>
    </div>
  );
};
