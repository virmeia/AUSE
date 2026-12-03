import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  MapPin,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  Loader2,
  CheckCircle2,
  ShieldCheck,
  Check,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import PublicNavbar from '../../components/PublicNavbar';
import AuthPanel from '../../components/AuthPanel';
import auseLogo from '../../assets/ause-logo.png';
import api from '../../api/axios';

const normalizeLocalPhDigits = (raw = '') => {
  let digits = String(raw).replace(/\D/g, '');
  if (digits.startsWith('63')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 10);
};

const formatLocalPhDisplay = (digits) => {
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
};

const Register = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    address: '',
    password: '',
    confirmPassword: '',
    agreed_terms: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Email OTP Verification States
  const [codeSent, setCodeSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [attemptsLeft, setAttemptsLeft] = useState(3);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const pwdChecks = {
    length: formData.password.length >= 8,
    upper: /[A-Z]/.test(formData.password),
    lower: /[a-z]/.test(formData.password),
    number: /\d/.test(formData.password),
    special: /[^A-Za-z0-9]/.test(formData.password),
    matches:
      formData.password.length > 0 &&
      formData.password === formData.confirmPassword,
  };

  const allPwdValid = Object.values(pwdChecks).every(Boolean);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    if (name === 'email' && (emailVerified || codeSent || cooldown > 0)) {
      setEmailVerified(false);
      setCodeSent(false);
      setOtpCode('');
      setCooldown(0);
      setAttemptsLeft(3);
    }
    setFormData((prev) => ({
      ...prev,
      [name]:
        type === 'checkbox'
          ? checked
          : name === 'phone'
            ? normalizeLocalPhDigits(value)
            : value,
    }));
  };

  const handleSendCode = async () => {
    setError('');
    if (!formData.email.trim()) {
      return setError('Please enter your email address first.');
    }
    setSendingCode(true);
    try {
      const { data } = await api.post('/auth/send-verification', {
        email: formData.email.trim(),
        full_name: formData.full_name.trim(),
      });
      toast.success(data?.message || 'Verification code sent to your email.');
      setOtpCode('');
      setCodeSent(true);
      setCooldown(data?.cooldownSeconds ?? 60);
      if (typeof data?.attemptsRemaining === 'number') {
        setAttemptsLeft(data.attemptsRemaining);
      }
    } catch (err) {
      const retryAfter = err.response?.data?.retryAfter;
      if (retryAfter) setCooldown(retryAfter);
      setError(err.response?.data?.message || 'Unable to send verification code.');
    } finally {
      setSendingCode(false);
    }
  };

  const handleVerifyCode = async () => {
    setError('');
    if (otpCode.length !== 6) {
      return setError('Please enter the 6-digit verification code.');
    }
    setVerifyingCode(true);
    try {
      const { data } = await api.post('/auth/verify-email', {
        email: formData.email.trim(),
        code: otpCode,
      });
      toast.success(data?.message || 'Email verified!');
      setEmailVerified(true);
      setCodeSent(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or expired verification code.');
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!/^9\d{9}$/.test(formData.phone)) {
      return setError(
        'Please enter a valid 10-digit Philippine mobile number starting with 9 (e.g. 917 123 4567).'
      );
    }

    if (!emailVerified) {
      return setError('Please verify your email address first using the 6-digit code.');
    }

    if (!allPwdValid) {
      return setError('Please meet all password security requirements.');
    }

    if (!formData.agreed_terms) {
      return setError('Please read and agree to the Terms & Conditions and Data Privacy Notice.');
    }

    setLoading(true);
    try {
      await register({
        full_name: formData.full_name,
        email: formData.email,
        phone: `+63${formData.phone}`,
        address: formData.address,
        password: formData.password,
        agreed_terms: formData.agreed_terms,
      });
      navigate('/customer/dashboard');
    } catch (err) {
      setError(
        err.response?.data?.message || 'Registration failed. Please check your details.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-linear-to-br from-blue-100 via-sky-50 to-blue-200/75 text-slate-800">
      <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-blue-300/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-sky-300/35 blur-3xl" />

      <PublicNavbar />

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-5xl overflow-hidden rounded-3xl border border-white/90 bg-white/95 shadow-xl shadow-blue-900/10 backdrop-blur-md md:grid md:grid-cols-5">
          <AuthPanel
            className="md:col-span-2"
            title="Get an upfront quote for your appliance repair."
            subtitle="Create an account to book a home visit and approve your estimate online."
          />
          <div className="p-8 sm:p-10 md:col-span-3">
            <div className="text-center">
              <img
                src={auseLogo}
                alt="AUSE Logo"
                className="mx-auto mb-3 h-11 w-auto object-contain md:hidden"
              />
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
                Create your AUSE account
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">
                Book home-appliance repairs and review transparent quotations online.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="full_name"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      id="full_name"
                      name="full_name"
                      autoComplete="name"
                      required
                      value={formData.full_name}
                      onChange={handleChange}
                      placeholder="Juan Dela Cruz"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pr-3.5 pl-10 text-base text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15 sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="phone"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Mobile Number <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50/80 transition focus-within:border-blue-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-600/15">
                    <span className="border-r border-slate-200 bg-slate-100/80 px-3 py-2.5 text-sm font-bold text-slate-600 select-none">
                      +63
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      id="phone"
                      name="phone"
                      autoComplete="tel-national"
                      maxLength={12}
                      required
                      value={formatLocalPhDisplay(formData.phone)}
                      onChange={handleChange}
                      placeholder="917 123 4567"
                      className="w-full bg-transparent px-3 py-2.5 text-base text-slate-900 outline-none sm:text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Email + Verification Code */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="email"
                    className="block text-sm font-semibold text-slate-700"
                  >
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  {emailVerified && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Verified
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      id="email"
                      name="email"
                      autoComplete="email"
                      required
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="juan@example.com"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pr-3.5 pl-10 text-base text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15 sm:text-sm"
                    />
                  </div>

                  {!emailVerified && (
                    <button
                      type="button"
                      disabled={
                        sendingCode ||
                        !formData.email.trim() ||
                        cooldown > 0 ||
                        attemptsLeft <= 0
                      }
                      onClick={handleSendCode}
                      className="shrink-0 rounded-xl bg-linear-to-r from-blue-600 to-cyan-500 px-3.5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {sendingCode
                        ? 'Sending...'
                        : cooldown > 0
                          ? `Resend (${cooldown}s)`
                          : attemptsLeft <= 0
                            ? 'Limit Reached'
                            : codeSent
                              ? `Resend (${attemptsLeft} left)`
                              : 'Send Code'}
                    </button>
                  )}
                </div>

                {codeSent && !emailVerified && (
                  <div className="mt-2.5 rounded-xl border border-cyan-200 bg-cyan-50/60 p-3">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <ShieldCheck className="h-4 w-4 text-blue-600" />
                      Enter the 6-digit code sent to {formData.email}
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="000000"
                        className="w-full rounded-xl border border-cyan-200 bg-white px-3.5 py-2 text-center font-mono text-sm font-extrabold tracking-[0.25em] text-blue-700 outline-none focus:border-blue-600"
                      />
                      <button
                        type="button"
                        disabled={verifyingCode || otpCode.length !== 6}
                        onClick={handleVerifyCode}
                        className="shrink-0 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-50"
                      >
                        {verifyingCode ? 'Checking...' : 'Verify'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="address"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Home Service Address <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    id="address"
                    name="address"
                    autoComplete="street-address"
                    required
                    value={formData.address}
                    onChange={handleChange}
                    placeholder="House/Unit No., Street, Barangay, City"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pr-3.5 pl-10 text-base text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15 sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="password"
                    name="password"
                    autoComplete="new-password"
                    required
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Create a strong password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pr-9 pl-10 text-base text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15 sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Confirm Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    id="confirmPassword"
                    name="confirmPassword"
                    autoComplete="new-password"
                    required
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    placeholder="Re-enter password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pr-9 pl-10 text-base text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15 sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {(formData.password.length > 0 || formData.confirmPassword.length > 0) && (
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <p className="mb-2 text-xs font-bold text-slate-600">
                    Security Requirements
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    {[
                      { ok: pwdChecks.length, label: '8+ characters' },
                      { ok: pwdChecks.upper, label: '1 uppercase (A-Z)' },
                      { ok: pwdChecks.lower, label: '1 lowercase (a-z)' },
                      { ok: pwdChecks.number, label: '1 number (0-9)' },
                      { ok: pwdChecks.special, label: '1 symbol (!@#$)' },
                      { ok: pwdChecks.matches, label: 'Passwords match' },
                    ].map((rule) => (
                      <div
                        key={rule.label}
                        className={`flex items-center gap-1.5 font-semibold ${
                          rule.ok ? 'text-emerald-600' : 'text-slate-400'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>{rule.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-sm leading-relaxed text-slate-600">
                <input
                  type="checkbox"
                  name="agreed_terms"
                  required
                  checked={formData.agreed_terms}
                  onChange={handleChange}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>
                  I have read and agree to the{' '}
                  <Link
                    to="/legal"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-blue-600 underline hover:text-blue-700"
                  >
                    Terms & Conditions and Service Agreement
                  </Link>{' '}
                  and the{' '}
                  <Link
                    to="/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-blue-600 underline hover:text-blue-700"
                  >
                    Data Privacy Notice
                  </Link>{' '}
                  <span className="text-rose-500">*</span>
                </span>
              </label>

              <button
                type="submit"
                disabled={loading || !emailVerified || !allPwdValid}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-blue-700 to-blue-500 px-5 py-3 text-sm font-bold text-white shadow-md shadow-blue-600/20 transition hover:from-blue-800 hover:to-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Creating account...' : 'Create Account'}
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="h-4 w-4" />
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-500">
              Already have an account?{' '}
              <Link
                to="/login"
                className="font-bold text-blue-600 transition hover:text-blue-700 hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Register;