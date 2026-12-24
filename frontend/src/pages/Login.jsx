import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  Shield,
  UserCheck,
  Wrench,
  AlertCircle
} from 'lucide-react';
import { toast } from 'sonner';

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  // Selected role: OWNER, ADMIN, TECHNICIAN
  const [selectedRole, setSelectedRole] = useState('ADMIN');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
    const saved = localStorage.getItem('panse_remember_username');
    if (saved) {
      setUsername(saved);
      setRememberMe(true);
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!selectedRole) {
      setErrorMessage('Please select your portal role (Owner, Admin, or Technician).');
      return;
    }

    if (!username.trim()) {
      setErrorMessage('Please enter your username or email address.');
      return;
    }

    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    try {
      setLoading(true);
      const user = await login(username.trim(), password, selectedRole, rememberMe);
      toast.success(`Welcome back, ${user.fullName}!`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Unable to log in. Please verify your credentials and selected role.';
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  const roleOptions = [
    { id: 'OWNER', label: 'Owner', icon: Shield, desc: 'Full business & executive control' },
    { id: 'ADMIN', label: 'Admin', icon: UserCheck, desc: 'Operational & service dispatch' },
    { id: 'TECHNICIAN', label: 'Technician', icon: Wrench, desc: 'Field tasks & follow-up updates' },
  ];

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#F4F7F9] px-4 py-8 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <img
              src="/logo.png"
              alt="Panse Exports Private Limited - Excellence Beyond Borders"
              className="h-24 sm:h-28 w-auto max-w-[240px] object-contain drop-shadow-sm"
            />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#153A50]">
            PANSE EXPORTS
          </h1>
          <h2 className="text-xs sm:text-sm font-semibold tracking-widest text-[#568094] uppercase mt-0.5">
            MANAGEMENT PORTAL
          </h2>
          <p className="text-xs text-[#719BAF] mt-1.5 font-normal">
            Camera &amp; Battery Installation and Service Management
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-xl shadow-lg border border-[#D8E3E9] p-6 sm:p-8">
          <div className="mb-5">
            <h3 className="text-lg font-bold text-[#153A50]">Sign In to Portal</h3>
            <p className="text-xs text-[#568094] mt-0.5">
              Select your role and provide your authorized credentials
            </p>
          </div>

          {/* User-friendly Error Alert */}
          {errorMessage && (
            <div className="mb-5 flex items-start gap-2.5 rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 animate-in fade-in">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <div className="flex-1 leading-relaxed">{errorMessage}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Role Selection Segmented Control */}
            <div>
              <label className="block text-xs font-semibold text-[#153A50] mb-1.5">
                Select Your Role <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-3 gap-2 p-1 bg-[#F4F7F9] rounded-lg border border-[#D8E3E9]">
                {roleOptions.map((role) => {
                  const Icon = role.icon;
                  const isSelected = selectedRole === role.id;
                  return (
                    <button
                      key={role.id}
                      type="button"
                      onClick={() => {
                        setSelectedRole(role.id);
                        setErrorMessage('');
                      }}
                      className={`flex flex-col items-center justify-center py-2 px-1 rounded-md text-xs font-medium transition-all ${
                        isSelected
                          ? 'bg-[#568094] text-white shadow-sm'
                          : 'text-[#153A50] hover:bg-white/80 hover:text-[#153A50]'
                      }`}
                    >
                      <Icon className={`h-4 w-4 mb-1 ${isSelected ? 'text-white' : 'text-[#568094]'}`} />
                      <span className="font-semibold text-[11px] leading-tight">{role.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Username / Email field with strictly non-overlapping icon */}
            <div>
              <label htmlFor="username-input" className="block text-xs font-semibold text-[#153A50] mb-1.5">
                Username or Email Address <span className="text-rose-500">*</span>
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#568094] flex items-center justify-center">
                  <Mail className="h-4 w-4" />
                </span>
                <input
                  id="username-input"
                  type="text"
                  required
                  autoComplete="username"
                  placeholder="Enter your registered username or email"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  className="w-full h-11 pl-11 pr-4 rounded-lg border border-[#D8E3E9] bg-white text-sm text-[#153A50] placeholder-[#719BAF]/70 outline-none transition-all focus:border-[#568094] focus:ring-2 focus:ring-[#87B1C8]/30"
                />
              </div>
            </div>

            {/* Password field with strictly non-overlapping icons on left & right */}
            <div>
              <label htmlFor="password-input" className="block text-xs font-semibold text-[#153A50] mb-1.5">
                Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#568094] flex items-center justify-center">
                  <Lock className="h-4 w-4" />
                </span>
                <input
                  id="password-input"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your account password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  className="w-full h-11 pl-11 pr-11 rounded-lg border border-[#D8E3E9] bg-white text-sm text-[#153A50] placeholder-[#719BAF]/70 outline-none transition-all focus:border-[#568094] focus:ring-2 focus:ring-[#87B1C8]/30"
                />
                <button
                  type="button"
                  tabIndex={0}
                  onClick={() => setShowPassword(prev => !prev)}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#568094] hover:text-[#153A50] p-1 rounded focus:outline-none focus:ring-1 focus:ring-[#87B1C8]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-[#D8E3E9] text-[#568094] focus:ring-[#87B1C8]"
                />
                <span className="text-xs text-[#568094]">Remember username</span>
              </label>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-lg bg-[#568094] hover:bg-[#456A7C] active:scale-[0.99] text-white font-medium text-sm flex items-center justify-center gap-2 transition-all shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Verifying Credentials...</span>
                  </span>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Security badge at bottom */}
        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-[#568094]">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>Role-Verified Access Control &amp; Secure JWT Session</span>
        </div>
      </div>
    </div>
  );
}
