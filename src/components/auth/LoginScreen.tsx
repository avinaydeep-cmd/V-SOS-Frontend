import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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

const PHONE_PLACEHOLDERS: Record<string, string> = {
  '+91': '91210 88220',
  '+971': '50123 4567',
  '+44': '7123 456789',
  '+1': '202 555 0143',
};

const ROLE_ICON: Record<string, React.FC<{ className?: string }>> = {
  rider: User,
  garage: Wrench,
  manager: Building2,
  supervisor: ClipboardCheck,
  admin: ShieldCheck,
};

const ONBOARDING_SLIDES = [
  {
    image: IMAGES.loginHero,
    alt: 'Motorcycle ready for a roadside journey',
    eyebrow: 'ROADSIDE SUPPORT',
    title: 'Help is one tap away.',
    description: 'Get connected to nearby help when your two-wheeler breaks down.',
    icon: ShieldCheck,
  },
  {
    image: IMAGES.workshopHero,
    alt: 'Mechanic providing motorcycle service',
    eyebrow: 'TRUSTED SERVICE NETWORK',
    title: 'Find help close to you.',
    description: 'Connect with nearby garages and authorised service partners.',
    icon: Wrench,
  },
  {
    image: IMAGES.scooter,
    alt: 'Scooter ready for a city ride',
    eyebrow: 'CLEAR UPDATES',
    title: 'Stay in control.',
    description: 'Follow service progress and see the details you need along the way.',
    icon: CheckCircle2,
  },
];

const ONBOARDING_STORAGE_KEY = 'bikesos:onboarding-complete';
const PHONE_LENGTHS: Record<string, number> = {
  '+91': 10,
  '+971': 9,
  '+44': 10,
  '+1': 10,
};

function parsePhoneInput(countryCode: string, value: string): { phone?: string; error?: string } {
  const expectedLength = PHONE_LENGTHS[countryCode] || 10;
  const dialCode = countryCode.replace(/\D/g, '');
  let digits = value.replace(/\D/g, '');

  if (digits.startsWith(dialCode) && digits.length === expectedLength + dialCode.length) {
    digits = digits.slice(dialCode.length);
  } else if (countryCode !== '+1' && digits.startsWith('0') && digits.length === expectedLength + 1) {
    digits = digits.slice(1);
  }

  if (digits.length !== expectedLength) {
    return { error: `Enter a valid ${expectedLength}-digit mobile number.` };
  }
  if (/^(\d)\1+$/.test(digits) || digits.startsWith('0')) {
    return { error: 'Enter a valid mobile number.' };
  }
  if (countryCode === '+91' && !/^[6-9]/.test(digits)) {
    return { error: 'Enter a valid Indian mobile number starting with 6, 7, 8, or 9.' };
  }

  return { phone: digits };
}

function isValidPersonName(value: string): boolean {
  const name = value.trim();
  return name.length >= 2 && name.length <= 80 && /\p{L}/u.test(name);
}

function isValidBusinessName(value: string): boolean {
  const name = value.trim();
  return name.length >= 2 && name.length <= 120 && /[\p{L}\p{N}]/u.test(name);
}

function isValidAddress(value: string): boolean {
  const address = value.trim();
  return address.length >= 4 && address.length <= 240 && /[\p{L}\p{N}]/u.test(address);
}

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
  const [onboardingComplete, setOnboardingComplete] = useState(
    () => localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true'
  );
  const [onboardingIndex, setOnboardingIndex] = useState(0);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = window.setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSeconds]);

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg(null);
    const phoneInput = parsePhoneInput(countryCode, phone);
    if (!phoneInput.phone) {
      setErrorMsg(phoneInput.error || 'Enter a valid mobile number.');
      return;
    }
    setLoading(true);
    try {
      if (demoMode) {
        const res = await apiClient.requestOtpSandbox(countryCode, phoneInput.phone);
        setDemoOtpHint(res.demoOtpHint);
        setRecognizedLabel(res.recognizedRoleLabel);
        setStep('otp');
        setResendSeconds(30);
        if (res.demoOtpHint) {
          setOtp(res.demoOtpHint);
        }
      } else {
        const res = await apiClient.requestOtpV1(countryCode, phoneInput.phone);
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
    const phoneInput = parsePhoneInput(countryCode, phone);
    if (!phoneInput.phone) {
      setErrorMsg(phoneInput.error || 'Enter a valid mobile number.');
      return;
    }
    const expectedOtpLength = demoMode ? 4 : 6;
    if (!new RegExp(`^\\d{${expectedOtpLength}}$`).test(otp)) {
      setErrorMsg(`Enter the ${expectedOtpLength}-digit code sent to your mobile number.`);
      return;
    }
    if (fullName.trim() && !isValidPersonName(fullName)) {
      setErrorMsg('Enter a name between 2 and 80 characters.');
      return;
    }
    setLoading(true);
    try {
      await verifyOtpAndLogin(countryCode, phoneInput.phone, otp, fullName.trim() || undefined);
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
    const phoneInput = parsePhoneInput(countryCode, phone);
    if (!phoneInput.phone) {
      setErrorMsg(phoneInput.error || 'Enter a valid mobile number.');
      return;
    }
    setLoading(true);
    try {
      const result = await apiClient.requestPasswordResetOtpV1(countryCode, phoneInput.phone);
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
    const phoneInput = parsePhoneInput(countryCode, phone);
    if (!phoneInput.phone) {
      setErrorMsg(phoneInput.error || 'Enter a valid mobile number.');
      return;
    }
    if (!/^\d{6}$/.test(resetOtp)) {
      setErrorMsg('Enter the 6-digit password reset code.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (newPassword.length > 128 || !newPassword.trim()) {
      setErrorMsg('Choose a password with 6 to 128 characters.');
      return;
    }

    setLoading(true);
    try {
      await apiClient.resetPasswordWithOtpV1({
        countryCode,
        phone: phoneInput.phone,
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
    const phoneInput = parsePhoneInput(countryCode, phone);
    if (!phoneInput.phone) {
      setErrorMsg(phoneInput.error || 'Enter a valid mobile number.');
      return;
    }
    if (password.length < 6 || password.length > 128 || !password.trim()) {
      setErrorMsg('Password must contain 6 to 128 characters.');
      return;
    }
    if (passwordAction === 'register' && !isValidPersonName(fullName)) {
      setErrorMsg('Enter a name between 2 and 80 characters.');
      return;
    }
    if (passwordAction === 'register' && registerRole !== 'rider') {
      if (!isValidBusinessName(businessName)) {
        setErrorMsg('Enter a business name between 2 and 120 characters.');
        return;
      }
      if (!isValidAddress(address)) {
        setErrorMsg('Enter an address between 4 and 240 characters.');
        return;
      }
    }
    setLoading(true);
    try {
      if (passwordAction === 'register') {
        if (registerRole === 'rider') {
          await registerWithPassword(countryCode, phoneInput.phone, password, fullName.trim());
        } else {
          await registerPartner({
            accountType: registerRole,
            countryCode,
            phone: phoneInput.phone,
            password,
            fullName: fullName.trim(),
            businessName: businessName.trim(),
            brandName: registerRole === 'manager' ? brandName : undefined,
            area,
            address: address.trim() || `${area}, Hyderabad`,
          });
        }
      } else {
        await loginWithPassword(countryCode, phoneInput.phone, password);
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

  const finishOnboarding = () => {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    setOnboardingComplete(true);
  };

  if (!onboardingComplete) {
    const slide = ONBOARDING_SLIDES[onboardingIndex];
    const SlideIcon = slide.icon;

    return (
      <main className="min-h-screen min-h-[100dvh] bg-[#11151B] text-white px-5 pt-safe pb-safe">
        <div className="mx-auto flex min-h-screen min-h-[100dvh] w-full max-w-md flex-col">
          <header className="flex items-center justify-between py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D92732] text-[11px] font-extrabold tracking-wide text-white shadow-lg shadow-black/25">
                SOS
              </span>
              <span className="font-display text-sm font-bold tracking-wide">BIKE SOS</span>
            </div>
            <button
              type="button"
              onClick={finishOnboarding}
              className="min-h-11 rounded-xl px-3 text-sm font-medium text-white/70 transition-colors hover:text-white"
            >
              Skip
            </button>
          </header>

          <section className="flex flex-1 flex-col justify-center gap-4 py-1" aria-live="polite">
            <div className="relative h-[31svh] min-h-[170px] max-h-[300px] overflow-hidden rounded-[28px] border border-white/10 bg-white/5 shadow-2xl shadow-black/30">
              <AnimatePresence mode="wait">
                <motion.div
                  key={onboardingIndex}
                  initial={{ opacity: 0, scale: 1.035, x: 18 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.985, x: -18 }}
                  transition={{ duration: 0.32, ease: 'easeOut' }}
                  className="absolute inset-0"
                >
                  <SmartImage
                    src={slide.image}
                    alt={slide.alt}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#11151B] via-[#11151B]/15 to-black/10" />
                  <div className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/35 px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-white/90 backdrop-blur-md">
                    <SlideIcon className="h-3.5 w-3.5 text-[#FF727B]" />
                    {slide.eyebrow}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`copy-${onboardingIndex}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.24 }}
                className="min-h-[106px]"
              >
                <p className="text-xs font-semibold tracking-[0.16em] text-[#FF727B]">
                  {slide.eyebrow}
                </p>
                <h1 className="mt-2 font-display text-[30px] font-bold leading-tight tracking-tight text-balance sm:text-4xl">
                  {slide.title}
                </h1>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/70 sm:text-base">
                  {slide.description}
                </p>
              </motion.div>
            </AnimatePresence>
          </section>

          <footer className="space-y-3 pb-3">
            <div className="flex items-center justify-center gap-2" aria-label="Onboarding pages">
              {ONBOARDING_SLIDES.map((item, index) => (
                <button
                  key={item.eyebrow}
                  type="button"
                  aria-label={`Show introduction ${index + 1}`}
                  aria-current={index === onboardingIndex ? 'step' : undefined}
                  onClick={() => setOnboardingIndex(index)}
                  className={`h-2.5 rounded-full transition-all ${
                    index === onboardingIndex ? 'w-7 bg-[#E33B46]' : 'w-2.5 bg-white/25'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                onboardingIndex === ONBOARDING_SLIDES.length - 1
                  ? finishOnboarding()
                  : setOnboardingIndex((index) => index + 1)
              }
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#D92732] px-5 text-sm font-bold text-white shadow-lg shadow-[#D92732]/20 transition hover:bg-[#BF202A] active:scale-[0.99]"
            >
              {onboardingIndex === ONBOARDING_SLIDES.length - 1 ? 'Get started' : 'Next'}
              <ArrowLeft className="h-4 w-4 rotate-180" />
            </button>
            <p className="text-center text-[11px] text-white/45">Roadside help and service, all in one place.</p>
          </footer>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[var(--background)] text-[var(--text-primary)] flex flex-col justify-center pt-safe pb-safe px-0 py-0 sm:px-6 sm:py-6">
      <div className="mx-auto w-full max-w-md">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="overflow-hidden rounded-none border-y border-x-0 border-[var(--border)] bg-[var(--surface)] shadow-none sm:rounded-3xl sm:border sm:shadow-[0_20px_50px_rgba(17,21,27,0.08)] dark:sm:shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
        >
          <div className="flex flex-col justify-between p-3 sm:p-7">
            <div>
              <div className="mb-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#D92732] to-[#A91F29] text-[11px] font-extrabold text-white shadow-md shadow-[#D92732]/20">
                    SOS
                  </span>
                  <div>
                    <div className="font-display text-base font-bold tracking-tight text-[var(--text-primary)]">
                      BIKE SOS
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Roadside help &amp; service
                    </div>
                  </div>
                </div>
                <div className="hidden min-[420px]:block">
                  <ThemeSwitcherControl compact />
                </div>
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
                <div className="mt-4 grid grid-cols-2 rounded-2xl bg-[var(--surface-secondary)] p-1 border border-[var(--border)]">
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
                            autoComplete="tel-national"
                            maxLength={20}
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder={PHONE_PLACEHOLDERS[countryCode] || 'Mobile number'}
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
                          pattern="[0-9]{6}"
                          maxLength={6}
                          required
                          value={resetOtp}
                          onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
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
                <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-3">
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
                          autoComplete="tel-national"
                          maxLength={20}
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder={PHONE_PLACEHOLDERS[countryCode] || 'Mobile number'}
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
                          autoComplete="name"
                          minLength={2}
                          maxLength={80}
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
                              minLength={2}
                              maxLength={120}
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
                              minLength={4}
                              maxLength={240}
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
                        autoComplete={passwordAction === 'register' ? 'new-password' : 'current-password'}
                        required
                        minLength={6}
                        maxLength={128}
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
                          autoComplete="tel-national"
                          maxLength={20}
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder={PHONE_PLACEHOLDERS[countryCode] || 'Mobile number'}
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
                      autoComplete="name"
                      maxLength={80}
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
                        pattern={demoMode ? '[0-9]{4}' : '[0-9]{6}'}
                        maxLength={demoMode ? 4 : 6}
                        required
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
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

            <div className="mt-2 pt-1 border-t border-[var(--border)] space-y-3">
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

              <p className="text-[10px] text-center text-[var(--text-secondary)]">
                By continuing, you agree to our{' '}
                <button
                  type="button"
                  onClick={() => setLegalSheet('terms')}
                  className="underline text-[var(--text-primary)]"
                >
                  Terms of Service
                </button>{' and '}
                <button
                  type="button"
                  onClick={() => setLegalSheet('privacy')}
                  className="underline text-[var(--text-primary)]"
                >
                  Privacy Policy
                </button>.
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
