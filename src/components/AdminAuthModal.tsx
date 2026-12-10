'use client';

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';

interface AdminAuthModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

type ModalStep = 'checking' | 'active' | 'credentials' | 'otp';

export default function AdminAuthModal({ open, onClose }: AdminAuthModalProps) {
  const router = useRouter();
  const prefersReducedMotion = useSafeReducedMotion();
  const titleId = useId();
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const otpInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<ModalStep>('checking');
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const resetFormState = useCallback(() => {
    setPassword('');
    setOtp('');
    setChallengeToken('');
    setCooldown(0);
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(false);
    setResending(false);
  }, []);

  const handleClose = useCallback(() => {
    resetFormState();
    setStep('checking');
    onClose();
  }, [onClose, resetFormState]);

  // Check active admin session whenever the modal opens
  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    let active = true;

    void (async () => {
      try {
        const res = await fetch('/api/admin/auth/session', {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!active) return;

        if (res.ok) {
          const data = (await res.json()) as {
            authenticated?: boolean;
            email?: string;
          };
          if (data.authenticated) {
            setSessionEmail(data.email ?? null);
            setStep('active');
            return;
          }
        }
        setSessionEmail(null);
        setStep('credentials');
      } catch {
        if (!active) return;
        setSessionEmail(null);
        setStep('credentials');
      }
    })();

    return () => {
      active = false;
      controller.abort();
    };
  }, [open]);

  // Lock page scroll + listen for Escape while modal is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        handleClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, handleClose]);

  // Auto-focus the active primary field
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      if (step === 'credentials') {
        emailInputRef.current?.focus();
      } else if (step === 'otp') {
        otpInputRef.current?.focus();
      }
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open, step]);

  // Resend cooldown ticker
  useEffect(() => {
    if (!open || cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, cooldown]);

  const handleOpenConsole = useCallback(() => {
    handleClose();
    router.push('/admin');
  }, [handleClose, router]);

  const handleSignOutFromModal = useCallback(async () => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await fetch('/api/admin/auth/logout', { method: 'POST' });
    } catch {
      // Proceed to credentials view even if network flickered
    } finally {
      setSubmitting(false);
      setSessionEmail(null);
      resetFormState();
      setStep('credentials');
    }
  }, [resetFormState]);

  const handleCredentialsSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (submitting) return;

      const trimmedEmail = email.trim();
      if (!trimmedEmail || !password) {
        setErrorMsg('Enter both your admin email and password.');
        return;
      }

      setSubmitting(true);
      setErrorMsg(null);
      setInfoMsg(null);

      try {
        const res = await fetch('/api/admin/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: trimmedEmail,
            password,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          challengeToken?: string;
          cooldownSeconds?: number;
          error?: string;
        };

        if (!res.ok || !data.challengeToken) {
          setErrorMsg(
            data.error ?? 'Unable to verify credentials. Please try again.',
          );
          return;
        }

        // Never retain raw password in React state after Factor 1 succeeds
        setPassword('');
        setChallengeToken(data.challengeToken);
        setOtp('');
        setCooldown(data.cooldownSeconds ?? 60);
        setInfoMsg('Verification code sent to your inbox.');
        setStep('otp');
      } catch {
        setErrorMsg('Network error while contacting authentication service.');
      } finally {
        setSubmitting(false);
      }
    },
    [email, password, submitting],
  );

  const handleVerifyOtpSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (submitting) return;

      const cleanedOtp = otp.replace(/\D/g, '').slice(0, 8);
      if (cleanedOtp.length < 6 || cleanedOtp.length > 8) {
        setErrorMsg('Enter the 6-to-8-digit verification code from your email.');
        return;
      }

      setSubmitting(true);
      setErrorMsg(null);

      try {
        const res = await fetch('/api/admin/auth/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            challengeToken,
            otp: cleanedOtp,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          authenticated?: boolean;
          error?: string;
        };

        if (!res.ok || !data.authenticated) {
          setErrorMsg(data.error ?? 'Invalid or expired verification code.');
          return;
        }

        handleClose();
        router.push('/admin');
      } catch {
        setErrorMsg('Network error while verifying code.');
      } finally {
        setSubmitting(false);
      }
    },
    [challengeToken, handleClose, otp, router, submitting],
  );

  const handleResendOtp = useCallback(async () => {
    if (resending || cooldown > 0 || !challengeToken) return;
    setResending(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      const res = await fetch('/api/admin/auth/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeToken }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        challengeToken?: string;
        cooldownSeconds?: number;
        error?: string;
      };

      if (!res.ok || !data.challengeToken) {
        setErrorMsg(data.error ?? 'Unable to resend verification code.');
        return;
      }

      setChallengeToken(data.challengeToken);
      setCooldown(data.cooldownSeconds ?? 60);
      setInfoMsg('Fresh verification code dispatched.');
      otpInputRef.current?.focus();
    } catch {
      setErrorMsg('Network error while resending code.');
    } finally {
      setResending(false);
    }
  }, [challengeToken, cooldown, resending]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[85] flex items-center justify-center p-4"
    >
      {/* Solid dimmed backdrop (zero backdrop-blur for crisp 60fps performance) */}
      <div
        aria-hidden="true"
        onClick={handleClose}
        className="fixed inset-0 bg-[#09090B]/75"
      />

      {/* Monochrome Editorial Workbench Dialog Frame */}
      <div
        className={`relative z-10 w-full max-w-[430px] border border-[#D4D4D8] bg-[#F6F5F2] text-[#09090B] shadow-2xl dark:border-[#27272A] dark:bg-[#0F0F11] dark:text-[#FAFAFA] ${
          prefersReducedMotion ? '' : 'transition-opacity duration-150'
        }`}
      >
        {/* Top hardware status bar */}
        <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-3.5 dark:border-[#27272A]">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-[#09090B] dark:bg-[#FAFAFA]"
            />
            <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#52525B] dark:text-[#A1A1AA]">
              AV // STUDIO ACCESS
            </span>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close studio access dialog"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-[#D4D4D8] text-[#52525B] transition-colors hover:border-[#09090B] hover:text-[#09090B] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.7} />
          </button>
        </div>

        <div className="p-6">
          {step === 'checking' ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Loader2
                className="h-5 w-5 animate-spin text-[#52525B] dark:text-[#A1A1AA]"
                strokeWidth={1.6}
              />
              <p
                id={titleId}
                className="mt-3 font-mono text-[11px] uppercase tracking-[0.12em] text-[#71717A] dark:text-[#A1A1AA]"
              >
                Verifying session state...
              </p>
            </div>
          ) : step === 'active' ? (
            <div>
              <div className="flex items-center gap-2 text-[#18181B] dark:text-[#FAFAFA]">
                <CheckCircle2 className="h-4 w-4" strokeWidth={1.7} />
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#52525B] dark:text-[#A1A1AA]">
                  SESSION ACTIVE
                </p>
              </div>

              <h2
                id={titleId}
                className="mt-2 font-serif text-2xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]"
              >
                Console Ready
              </h2>

              <p className="mt-1.5 text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                Signed in as{' '}
                <span className="font-mono text-xs text-[#09090B] dark:text-[#FAFAFA]">
                  {sessionEmail ?? 'studio owner'}
                </span>
                . Your 2FA session cookie is active.
              </p>

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handleOpenConsole}
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 border border-[#09090B] bg-[#09090B] px-4 font-mono text-xs font-medium text-white transition-colors hover:bg-[#27272A] dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
                >
                  <span>Session Active — Open Console</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                </button>

                <button
                  type="button"
                  onClick={handleSignOutFromModal}
                  disabled={submitting}
                  className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-2 border border-[#D4D4D8] bg-transparent px-4 font-mono text-[11px] text-[#52525B] transition-colors hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-50 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
                  <span>{submitting ? 'Signing out...' : 'Sign out'}</span>
                </button>
              </div>
            </div>
          ) : step === 'credentials' ? (
            <form onSubmit={handleCredentialsSubmit} noValidate>
              <div className="flex items-center gap-2">
                <KeyRound
                  className="h-3.5 w-3.5 text-[#52525B] dark:text-[#A1A1AA]"
                  strokeWidth={1.7}
                />
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#52525B] dark:text-[#A1A1AA]">
                  FACTOR 01 // CREDENTIALS
                </p>
              </div>

              <h2
                id={titleId}
                className="mt-2 font-serif text-2xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]"
              >
                Studio Authentication
              </h2>

              <p className="mt-1 text-xs leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
                Verify owner credentials to dispatch an email verification code.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="admin-email"
                    className="block font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#52525B] dark:text-[#A1A1AA]"
                  >
                    Owner Email
                  </label>
                  <input
                    ref={emailInputRef}
                    id="admin-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={submitting}
                    placeholder="owner@domain.com"
                    className="mt-1.5 h-10 w-full border border-[#D4D4D8] bg-white px-3 font-mono text-xs text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[#09090B] focus:outline-none disabled:opacity-60 dark:border-[#27272A] dark:bg-[#141417] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-[#FAFAFA]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#52525B] dark:text-[#A1A1AA]"
                  >
                    Password
                  </label>
                  <input
                    id="admin-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={submitting}
                    placeholder="••••••••••••"
                    className="mt-1.5 h-10 w-full border border-[#D4D4D8] bg-white px-3 font-mono text-xs text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[#09090B] focus:outline-none disabled:opacity-60 dark:border-[#27272A] dark:bg-[#141417] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-[#FAFAFA]"
                  />
                </div>
              </div>

              {errorMsg ? (
                <p
                  role="alert"
                  className="mt-4 border border-[#09090B]/20 bg-[#09090B]/[0.04] px-3 py-2 font-mono text-[11px] leading-relaxed text-[#09090B] dark:border-[#FAFAFA]/20 dark:bg-[#FAFAFA]/[0.06] dark:text-[#FAFAFA]"
                >
                  {errorMsg}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="mt-5 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 border border-[#09090B] bg-[#09090B] px-4 font-mono text-xs font-medium text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} />
                    <span>Verifying credentials...</span>
                  </>
                ) : (
                  <>
                    <span>Send Verification Code</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtpSubmit} noValidate>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MailCheck
                    className="h-3.5 w-3.5 text-[#52525B] dark:text-[#A1A1AA]"
                    strokeWidth={1.7}
                  />
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#52525B] dark:text-[#A1A1AA]">
                    FACTOR 02 // EMAIL OTP
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    resetFormState();
                    setStep('credentials');
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10.5px] text-[#71717A] transition-colors hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]"
                >
                  <ArrowLeft className="h-3 w-3" strokeWidth={1.7} />
                  <span>Back</span>
                </button>
              </div>

              <h2
                id={titleId}
                className="mt-2 font-serif text-2xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]"
              >
                Enter Verification Code
              </h2>

              <p className="mt-1 text-xs leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
                Check your owner email inbox and enter the 6-to-8-digit
                verification code below.
              </p>

              <div className="mt-5">
                <label
                  htmlFor="admin-otp"
                  className="block font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#52525B] dark:text-[#A1A1AA]"
                >
                  Verification Code
                </label>
                <input
                  ref={otpInputRef}
                  id="admin-otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  required
                  value={otp}
                  onChange={(e) => {
                    const digitsOnly = e.target.value
                      .replace(/\D/g, '')
                      .slice(0, 8);
                    setOtp(digitsOnly);
                  }}
                  disabled={submitting}
                  placeholder="00000000"
                  className="mt-1.5 h-12 w-full border border-[#D4D4D8] bg-white px-4 text-center font-mono text-xl tracking-[0.28em] tabular-nums text-[#09090B] placeholder:text-[#D4D4D8] focus:border-[#09090B] focus:outline-none disabled:opacity-60 sm:tracking-[0.32em] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#FAFAFA] dark:placeholder:text-[#3F3F46] dark:focus:border-[#FAFAFA]"
                />
              </div>

              {infoMsg && !errorMsg ? (
                <p className="mt-3 font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                  {infoMsg}
                </p>
              ) : null}

              {errorMsg ? (
                <p
                  role="alert"
                  className="mt-3 border border-[#09090B]/20 bg-[#09090B]/[0.04] px-3 py-2 font-mono text-[11px] leading-relaxed text-[#09090B] dark:border-[#FAFAFA]/20 dark:bg-[#FAFAFA]/[0.06] dark:text-[#FAFAFA]"
                >
                  {errorMsg}
                </p>
              ) : null}

              <div className="mt-5 space-y-2.5">
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    (() => {
                      const digits = otp.replace(/\D/g, '');
                      return digits.length < 6 || digits.length > 8;
                    })()
                  }
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 border border-[#09090B] bg-[#09090B] px-4 font-mono text-xs font-medium text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
                >
                  {submitting ? (
                    <>
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        strokeWidth={1.7}
                      />
                      <span>Verifying code...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.7} />
                      <span>Verify &amp; Enter Console</span>
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono text-[10.5px] tabular-nums text-[#71717A] dark:text-[#71717A]">
                    5-min challenge window
                  </span>

                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={resending || cooldown > 0}
                    className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[11px] tabular-nums text-[#18181B] transition-colors hover:underline disabled:cursor-not-allowed disabled:text-[#A1A1AA] disabled:no-underline dark:text-[#E4E4E7] dark:disabled:text-[#52525B]"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${resending ? 'animate-spin' : ''}`}
                      strokeWidth={1.6}
                    />
                    <span>
                      {resending
                        ? 'Sending...'
                        : cooldown > 0
                          ? `Resend code (${cooldown}s)`
                          : 'Resend code'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
