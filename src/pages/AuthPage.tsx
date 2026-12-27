import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Info, Lock, ShieldCheck } from 'lucide-react';
import { DarkWatchLogo } from '../components/DarkWatchLogo';
import { useApp } from '../context/AppContext';
import { isValidEmail } from '../utils/security';

type AuthMode = 'login' | 'register' | 'forgot';

export const AuthPage: React.FC<{ initialMode?: AuthMode }> = ({
  initialMode = 'login',
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [role, setRole] = useState('SOC Analyst');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login, register, resetDemoPassword } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    setMode(initialMode);
    setError('');
    setSuccess('');
    setPassword('');
    setConfirmPassword('');
  }, [initialMode]);

  const clearFeedback = () => {
    setError('');
    setSuccess('');
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    clearFeedback();
    setPassword('');
    setConfirmPassword('');
    navigate(next === 'login' ? '/login' : next === 'register' ? '/register' : '/forgot-password', {
      replace: true,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    if (mode === 'login' && password.length === 0) {
      setError('Please enter your password.');
      return;
    }

    if (mode === 'forgot') {
      if (password.length < 6) {
        setError('New password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await login(email, password, remember);
        if (!res.ok) {
          setError(res.error || 'Unable to sign in.');
        } else {
          navigate('/');
        }
      } else if (mode === 'register') {
        const res = await register({
          fullName,
          email,
          organization,
          role,
          password,
        });
        if (!res.ok) {
          setError(res.error || 'Unable to create account.');
        } else {
          navigate('/');
        }
      } else {
        const res = await resetDemoPassword(email, password);
        if (!res.ok) {
          setError(res.error || 'Unable to reset password.');
        } else {
          setSuccess(
            'Password updated for this local demo account. You can now sign in.'
          );
          setPassword('');
          setConfirmPassword('');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#080D19] text-[#F8FAFC]">
      {/* Left Brand / Overview Column */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[48%] flex-col justify-between p-12 border-r border-white/[0.08] bg-[#0D1424]">
        <div>
          <DarkWatchLogo size={36} />
          <p className="mt-3 text-sm font-medium text-[#06B6D4]">
            See Threats Before They Strike.
          </p>
        </div>

        <div className="max-w-lg my-12">
          <h1 className="font-display text-4xl font-bold tracking-tight leading-tight text-balance text-white">
            Defensive threat intelligence built for clear investigation.
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-[#94A3B8]">
            DarkWatch AI brings credential exposure triage, vulnerability tracking,
            rule-based NLP classification, and structured security reporting into one
            focused Security Operations Center workspace.
          </p>

          <div className="mt-10 grid grid-cols-1 gap-5 border-t border-white/[0.08] pt-8">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-[#3B82F6] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Safe, Defensive Architecture
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Masks sensitive email indicators, blocks raw password display, and runs
                  strictly with simulated or authorized public intelligence sources.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="h-5 w-5 text-[#06B6D4] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Offline-Ready Local Workspace
                </h2>
                <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                  Runs directly in the browser with no mandatory API keys or database
                  setup. Accounts are stored locally and isolated per user profile.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#64748B]">
          DarkWatch AI · Third Year B.Sc. Computer Science Academic Project
        </p>
      </div>

      {/* Right Form Column */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8">
            <DarkWatchLogo size={32} />
            <p className="mt-2 text-xs text-[#06B6D4] font-medium">
              See Threats Before They Strike.
            </p>
          </div>

          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold tracking-tight text-white">
              {mode === 'login'
                ? 'Sign in to DarkWatch AI'
                : mode === 'register'
                  ? 'Create a local analyst account'
                  : 'Reset local demo password'}
            </h2>
            <p className="mt-1.5 text-sm text-[#94A3B8]">
              {mode === 'login'
                ? 'Access your isolated threat intelligence workspace.'
                : mode === 'register'
                  ? 'Start with a clean dashboard at zero and load sample data anytime.'
                  : 'Update the salted SHA-256 hash stored for your local demo email.'}
            </p>
          </div>

          {/* Local Demo Auth Notice */}
          <div className="rounded-lg border border-[#06B6D4]/25 bg-[#06B6D4]/10 px-4 py-3 mb-6 text-xs text-[#CBD5E1] flex items-start gap-2.5 leading-relaxed">
            <Info className="h-4 w-4 text-[#06B6D4] shrink-0 mt-0.5" />
            <span>
              <strong className="text-white">Demo / Local Authentication:</strong>{' '}
              Accounts and hashed passwords remain in your browser for educational
              demonstration. This is not production-grade authentication.
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-2.5 text-xs text-[#FCA5A5]"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-4 rounded-lg border border-[#22C55E]/35 bg-[#22C55E]/10 px-4 py-2.5 text-xs text-[#86EFAC]"
            >
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Priya Kulkarni"
                    autoComplete="name"
                    className="w-full rounded-lg bg-[#121D30] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                      Organization
                    </label>
                    <input
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="e.g., Cyber Lab"
                      className="w-full rounded-lg bg-[#121D30] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                      Analyst Role
                    </label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="w-full rounded-lg bg-[#121D30] border border-white/15 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#3B82F6]"
                    >
                      <option>SOC Analyst</option>
                      <option>Threat Intel Researcher</option>
                      <option>Incident Responder</option>
                      <option>Student Evaluator</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="analyst@example.com"
                autoComplete="email"
                className="w-full rounded-lg bg-[#121D30] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#CBD5E1]">
                  {mode === 'forgot' ? 'New Password' : 'Password'}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs text-[#3B82F6] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="w-full rounded-lg bg-[#121D30] border border-white/15 pl-3.5 pr-10 py-2.5 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {(mode === 'register' || mode === 'forgot') && (
              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                  Confirm Password
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className="w-full rounded-lg bg-[#121D30] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#3B82F6]"
                />
              </div>
            )}

            {mode === 'login' && (
              <label className="flex items-center gap-2 text-xs text-[#94A3B8] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="rounded border-white/20 bg-[#121D30] accent-[#3B82F6]"
                />
                Keep demo session active in this browser
              </label>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-60 text-white font-semibold text-sm py-2.5 px-4 transition-colors"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                    ? 'Create Account'
                    : 'Update Local Password'}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-[#94A3B8]">
            {mode === 'login' ? (
              <span>
                New to DarkWatch AI?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="text-[#06B6D4] font-semibold hover:underline"
                >
                  Create demo account
                </button>
              </span>
            ) : (
              <span>
                Already have a local account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-[#06B6D4] font-semibold hover:underline"
                >
                  Back to sign in
                </button>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
