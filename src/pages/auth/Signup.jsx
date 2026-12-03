import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Eye, EyeOff, UserPlus, AlertCircle, MailCheck } from 'lucide-react';
import AuthLayout from '../../components/auth/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function Signup() {
  const { user, signUp, authConfigured } = useAuth();
  const { addToast } = useToast();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    college: '',
    degree: 'B.Tech',
    department: '',
    graduationYear: '2027',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [verificationEmail, setVerificationEmail] = useState('');

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errorMsg) setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const els = e.currentTarget?.elements;
    const resolvedPayload = {
      ...form,
      fullName: form.fullName || els?.fullName?.value || '',
      email: form.email || els?.email?.value || '',
      password: form.password || els?.password?.value || '',
      confirmPassword: form.confirmPassword || els?.confirmPassword?.value || '',
    };

    if (!resolvedPayload.fullName.trim()) {
      setErrorMsg('Full name is required.');
      return;
    }
    if (
      !resolvedPayload.email.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resolvedPayload.email.trim())
    ) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (resolvedPayload.password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (resolvedPayload.password !== resolvedPayload.confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUp(resolvedPayload);
      if (result.needsEmailVerification) {
        setVerificationEmail(resolvedPayload.email.trim());
        addToast('Verification email sent! Please check your inbox.', 'info');
      } else {
        addToast('Account created and signed in!', 'success');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all';

  if (verificationEmail) {
    return (
      <AuthLayout
        title="Verify your email"
        subtitle="One quick step before accessing PlaceTrack"
      >
        <div className="text-center space-y-4 py-2">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <MailCheck className="w-6 h-6" />
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            We sent a confirmation link to{' '}
            <strong className="text-slate-900 dark:text-white">{verificationEmail}</strong>. Click
            the link in your email to verify your account, then sign in.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center justify-center w-full py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
          >
            Go to Sign In
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start organizing your placement journey with PlaceTrack"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 p-3 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label htmlFor="signup-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Full Name *
          </label>
          <input
            id="signup-name"
            type="text"
            value={form.fullName}
            onChange={(e) => handleChange('fullName', e.target.value)}
            placeholder="Aarav Sharma"
            className={inputCls}
          />
        </div>

        <div>
          <label htmlFor="signup-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Email Address *
          </label>
          <input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => handleChange('email', e.target.value)}
            placeholder="student@university.edu"
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="signup-college" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              College / University
            </label>
            <input
              id="signup-college"
              type="text"
              value={form.college}
              onChange={(e) => handleChange('college', e.target.value)}
              placeholder="NIT / IIT / University"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="signup-grad" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Graduation Year
            </label>
            <input
              id="signup-grad"
              type="text"
              value={form.graduationYear}
              onChange={(e) => handleChange('graduationYear', e.target.value)}
              placeholder="2027"
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label htmlFor="signup-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Password * (min 6 characters)
          </label>
          <div className="relative">
            <input
              id="signup-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => handleChange('password', e.target.value)}
              placeholder="Create a password"
              className={`${inputCls} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="signup-confirm" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Confirm Password *
          </label>
          <input
            id="signup-confirm"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={(e) => handleChange('confirmPassword', e.target.value)}
            placeholder="Repeat your password"
            className={inputCls}
          />
        </div>

        <button
          type="submit"
          disabled={submitting || !authConfigured}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white shadow-xs transition-colors disabled:opacity-50"
        >
          <UserPlus className="w-4 h-4" />
          {submitting ? 'Creating account...' : 'Create Account'}
        </button>

        <p className="text-center text-xs text-slate-500 dark:text-slate-400 pt-1">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
