import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Shield } from 'lucide-react';
import { useAuth, getDashboardPathForRole } from '../contexts/AuthContext';
import { UserRole } from '../types/domain';
import {
  VALIDATION_LIMITS,
  validatePasswordStrength,
} from '../lib/validationConstants';

const AuthLayout: React.FC<{
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <div className="min-h-screen bg-[#08111F] text-slate-100 flex flex-col">
    <header className="bg-[#0B1628] border-b border-[#192944] px-6 py-4">
      <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-8">
        <Link
          to="/"
          className="text-xl font-extrabold font-display tracking-tight text-white whitespace-nowrap"
        >
          ReliefGrid
        </Link>
        <div className="flex items-center gap-6 text-sm font-medium text-slate-300">
          <Link to="/login" className="hover:text-white whitespace-nowrap transition-colors">
            Sign In
          </Link>
          <Link to="/register" className="hover:text-white whitespace-nowrap transition-colors">
            Register
          </Link>
        </div>
      </div>
    </header>

    <main className="flex-1 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-[#0F1D32] border border-[#1E3150] rounded-xl p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold font-display text-white">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-400">{subtitle}</p>
        </div>
        {children}
      </div>
    </main>
  </div>
);

export const LoginPage: React.FC = () => {
  const { loginWithEmail, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!VALIDATION_LIMITS.EMAIL_PATTERN.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const profile = await loginWithEmail(email, password);
      if (profile) {
        navigate(getDashboardPathForRole(profile.role), { replace: true });
      } else {
        navigate('/complete-profile', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await loginWithGoogle();
      if (res.needsCompletion) {
        navigate('/complete-profile', { replace: true });
      } else if (res.profile) {
        navigate(getDashboardPathForRole(res.profile.role), { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Sign in to ReliefGrid"
      subtitle="Access your role-based disaster coordination workspace."
    >
      {error && (
        <div className="mb-5 p-3.5 rounded-lg bg-red-950/60 border border-red-800/70 text-xs text-red-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Email Address
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@organization.org"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold text-slate-300">Password</label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-blue-400 hover:text-blue-300 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              type={showPass ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
            />
            <button
              type="button"
              onClick={() => setShowPass(!showPass)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              aria-label={showPass ? 'Hide password' : 'Show password'}
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-slate-200 disabled:opacity-60 text-[#08111F] text-sm font-semibold transition-colors flex items-center justify-center gap-2"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Sign In
        </button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="flex-1 h-px bg-[#1E3150]" />
        <span className="text-xs text-slate-400">or</span>
        <div className="flex-1 h-px bg-[#1E3150]" />
      </div>

      <button
        type="button"
        disabled={submitting}
        onClick={handleGoogleSignIn}
        className="w-full py-2.5 px-4 rounded-lg border border-[#263C5E] bg-[#0B1628] hover:bg-[#162844] text-slate-100 text-sm font-semibold transition-colors flex items-center justify-center gap-2"
      >
        <Shield className="w-4 h-4 text-blue-400" />
        Continue with Google
      </button>

      <p className="mt-6 text-center text-xs text-slate-400">
        Need an account?{' '}
        <Link to="/register" className="font-semibold text-white hover:underline">
          Register here
        </Link>
      </p>
    </AuthLayout>
  );
};

export const RegisterPage: React.FC = () => {
  const { signupWithEmail, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole.PUBLIC | UserRole.VOLUNTEER | UserRole.NGO>(
    UserRole.PUBLIC
  );
  const [organizationName, setOrganizationName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < VALIDATION_LIMITS.FULL_NAME_MIN) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!VALIDATION_LIMITS.EMAIL_PATTERN.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!VALIDATION_LIMITS.PHONE_PATTERN.test(phone.trim())) {
      setError('Please enter a valid phone number (7–24 digits).');
      return;
    }
    if (role === UserRole.NGO && organizationName.trim().length < 2) {
      setError('Organization name is required for NGO / Donor accounts.');
      return;
    }

    const pwError = validatePasswordStrength(password);
    if (pwError) {
      setError(pwError);
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and confirmation password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const profile = await signupWithEmail({
        fullName,
        email,
        phone,
        password,
        role,
        organizationName: role === UserRole.NGO ? organizationName : undefined,
      });
      navigate(getDashboardPathForRole(profile.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignup = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await loginWithGoogle();
      if (res.needsCompletion) {
        navigate('/complete-profile', { replace: true });
      } else if (res.profile) {
        navigate(getDashboardPathForRole(res.profile.role), { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create an account"
      subtitle="Register as a citizen reporter, field volunteer, or NGO supply partner."
    >
      {error && (
        <div className="mb-5 p-3.5 rounded-lg bg-red-950/60 border border-red-800/70 text-xs text-red-200 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
          {error.includes('Email/Password sign-in is not yet enabled') && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleSignup}
              className="w-full py-2 px-3 rounded-md bg-white hover:bg-slate-200 text-[#08111F] text-xs font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <Shield className="w-3.5 h-3.5 text-blue-600" />
              Create Account Using Google Sign-In Now
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Full Name</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Enter your full name"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.org"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Phone Number
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Account Role</label>
          <select
            value={role}
            onChange={(e) =>
              setRole(e.target.value as UserRole.PUBLIC | UserRole.VOLUNTEER | UserRole.NGO)
            }
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
          >
            <option value={UserRole.PUBLIC}>Public User (Citizen Reporter)</option>
            <option value={UserRole.VOLUNTEER}>Volunteer (Field Responder)</option>
            <option value={UserRole.NGO}>NGO / Donor Organization</option>
          </select>
          <p className="mt-1 text-[11px] text-slate-400">
            Administrator privileges are granted only by an existing authorized administrator.
          </p>
        </div>

        {role === UserRole.NGO && (
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Organization Name
            </label>
            <input
              type="text"
              required
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              placeholder="Official NGO or Relief Agency Name"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Password</label>
          <div className="relative">
            <input
              type={showPass ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 chars, upper, lower, number, symbol"
              className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
            />
            <button
              type="button"
              onClick={() => setShowPass(!showPass)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              aria-label={showPass ? 'Hide password' : 'Show password'}
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Confirm Password
          </label>
          <div className="relative">
            <input
              type={showConfirmPass ? 'text' : 'password'}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPass(!showConfirmPass)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              aria-label={showConfirmPass ? 'Hide confirm password' : 'Show confirm password'}
            >
              {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-slate-200 disabled:opacity-60 text-[#08111F] text-sm font-semibold transition-colors flex items-center justify-center gap-2"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Create Account
        </button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="flex-1 h-px bg-[#1E3150]" />
        <span className="text-xs text-slate-400">or</span>
        <div className="flex-1 h-px bg-[#1E3150]" />
      </div>

      <button
        type="button"
        disabled={submitting}
        onClick={handleGoogleSignup}
        className="w-full py-2.5 px-4 rounded-lg border border-[#263C5E] bg-[#0B1628] hover:bg-[#162844] text-slate-100 text-sm font-semibold transition-colors flex items-center justify-center gap-2"
      >
        <Shield className="w-4 h-4 text-blue-400" />
        Register with Google
      </button>

      <p className="mt-6 text-center text-xs text-slate-400">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-white hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!VALIDATION_LIMITS.EMAIL_PATTERN.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your registered email address to receive a Firebase verification reset link."
    >
      {error && (
        <div className="mb-5 p-3.5 rounded-lg bg-red-950/60 border border-red-800/70 text-xs text-red-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {sent ? (
        <div className="p-4 rounded-lg bg-emerald-950/60 border border-emerald-800/70 text-sm text-emerald-200 space-y-3">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Reset link sent
          </div>
          <p className="text-xs text-emerald-300">
            Check the inbox for <strong>{email}</strong> and follow the link to choose a new
            password.
          </p>
          <Link
            to="/login"
            className="inline-block text-xs font-semibold text-white hover:underline"
          >
            Return to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Registered Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@organization.org"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-slate-200 disabled:opacity-60 text-[#08111F] text-sm font-semibold transition-colors flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Send Password Reset Email
          </button>

          <p className="text-center text-xs text-slate-400 pt-2">
            <Link to="/login" className="font-semibold text-white hover:underline">
              Back to Sign In
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
};

export const CompleteProfilePage: React.FC = () => {
  const { authReady, firebaseUser, profile, completeOAuthProfile, logout } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(firebaseUser?.displayName || '');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole.PUBLIC | UserRole.VOLUNTEER | UserRole.NGO>(
    UserRole.PUBLIC
  );
  const [organizationName, setOrganizationName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser) {
      navigate('/login', { replace: true });
      return;
    }
    if (profile) {
      navigate(getDashboardPathForRole(profile.role), { replace: true });
      return;
    }
    if (firebaseUser.displayName && !fullName) {
      setFullName(firebaseUser.displayName);
    }
  }, [authReady, firebaseUser, profile, fullName, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < VALIDATION_LIMITS.FULL_NAME_MIN) {
      setError('Full name is required.');
      return;
    }
    if (!VALIDATION_LIMITS.PHONE_PATTERN.test(phone.trim())) {
      setError('Please enter a valid contact phone number.');
      return;
    }
    if (role === UserRole.NGO && organizationName.trim().length < 2) {
      setError('Organization name is required for NGO / Donor accounts.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await completeOAuthProfile({
        fullName,
        phone,
        role,
        organizationName: role === UserRole.NGO ? organizationName : undefined,
      });
      navigate(getDashboardPathForRole(created.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Complete your profile"
      subtitle={`Signed in as ${firebaseUser?.email || 'Google account'}. Provide your role and contact phone to continue.`}
    >
      {error && (
        <div className="mb-5 p-3.5 rounded-lg bg-red-950/60 border border-red-800/70 text-xs text-red-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Full Name</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Enter your full name"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Phone Number</label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">Account Role</label>
          <select
            value={role}
            onChange={(e) =>
              setRole(e.target.value as UserRole.PUBLIC | UserRole.VOLUNTEER | UserRole.NGO)
            }
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 focus:outline-none focus:border-slate-300"
          >
            <option value={UserRole.PUBLIC}>Public User (Citizen Reporter)</option>
            <option value={UserRole.VOLUNTEER}>Volunteer (Field Responder)</option>
            <option value={UserRole.NGO}>NGO / Donor Organization</option>
          </select>
        </div>

        {role === UserRole.NGO && (
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Organization Name
            </label>
            <input
              type="text"
              required
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              placeholder="Official NGO or Relief Agency Name"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#091322] border border-[#263C5E] text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-slate-300"
            />
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 py-2.5 px-4 rounded-lg bg-white hover:bg-slate-200 disabled:opacity-60 text-[#08111F] text-sm font-semibold transition-colors flex items-center justify-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Profile
          </button>
          <button
            type="button"
            onClick={() => logout().then(() => navigate('/login'))}
            className="py-2.5 px-4 rounded-lg border border-[#263C5E] bg-[#0B1628] text-slate-200 text-sm font-semibold hover:bg-[#162844]"
          >
            Cancel
          </button>
        </div>
      </form>
    </AuthLayout>
  );
};
