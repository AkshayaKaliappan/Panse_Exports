import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { settingsAPI, authAPI } from '../api';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  Settings as SettingsIcon,
  Building,
  User,
  Lock,
  Sun,
  Moon,
  CheckCircle2,
  Shield,
  Save
} from 'lucide-react';
import { toast } from 'sonner';

export default function Settings() {
  const { user, isOwnerOrAdmin } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [activeTab, setActiveTab] = useState('profile'); // 'profile', 'business', 'password'
  const [loading, setLoading] = useState(true);

  // Business settings
  const [businessSettings, setBusinessSettings] = useState({
    companyName: 'PANSE EXPORTS',
    email: 'info@panseexports.com',
    phone: '9876543210',
    address: 'Plot 45, MIDC Industrial Area, Bhosari',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411026',
    currency: 'INR',
    dateFormat: 'DD/MM/YYYY'
  });
  const [savingBusiness, setSavingBusiness] = useState(false);

  // Password change state
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    async function fetchSettings() {
      try {
        setLoading(true);
        const res = await settingsAPI.get();
        if (res.data.success) {
          setBusinessSettings(res.data.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetchSettings();
  }, []);

  const handleSaveBusiness = async (e) => {
    e.preventDefault();
    try {
      setSavingBusiness(true);
      const res = await settingsAPI.update(businessSettings);
      if (res.data.success) {
        toast.success('Business settings updated successfully.');
      }
    } catch (err) {
      toast.error('Failed to update business settings.');
    } finally {
      setSavingBusiness(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordData.newPassword.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }

    try {
      setSavingPassword(true);
      const res = await authAPI.changePassword({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword
      });
      if (res.data.success) {
        toast.success('Password changed successfully.');
        setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return <LoadingSpinner size="md" message="Loading settings..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">Portal Settings</h1>
        <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
          Configure business details, personal profile, theme preferences, and credentials
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-floral-border dark:border-floral-darkborder gap-6 text-sm font-semibold">
        <button
          onClick={() => setActiveTab('profile')}
          className={`pb-3 flex items-center gap-2 transition border-b-2 ${
            activeTab === 'profile'
              ? 'border-floral-steel text-floral-steel dark:border-floral-soft dark:text-floral-soft'
              : 'border-transparent text-floral-muted hover:text-floral-navy dark:hover:text-white'
          }`}
        >
          <User className="h-4 w-4" />
          <span>My Profile</span>
        </button>

        {isOwnerOrAdmin && (
          <button
            onClick={() => setActiveTab('business')}
            className={`pb-3 flex items-center gap-2 transition border-b-2 ${
              activeTab === 'business'
                ? 'border-floral-steel text-floral-steel dark:border-floral-soft dark:text-floral-soft'
                : 'border-transparent text-floral-muted hover:text-floral-navy dark:hover:text-white'
            }`}
          >
            <Building className="h-4 w-4" />
            <span>Business Information</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('password')}
          className={`pb-3 flex items-center gap-2 transition border-b-2 ${
            activeTab === 'password'
              ? 'border-floral-steel text-floral-steel dark:border-floral-soft dark:text-floral-soft'
              : 'border-transparent text-floral-muted hover:text-floral-navy dark:hover:text-white'
          }`}
        >
          <Lock className="h-4 w-4" />
          <span>Security & Password</span>
        </button>
      </div>

      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <div className="portal-card p-6 max-w-xl space-y-5">
          <div>
            <h3 className="text-base font-bold text-floral-navy dark:text-white">Personal Profile</h3>
            <p className="text-xs text-floral-steel dark:text-floral-soft">Your account details in the portal</p>
          </div>

          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-lg bg-floral-light dark:bg-floral-darkbg flex justify-between items-center">
              <span className="text-floral-steel">User ID:</span>
              <span className="font-mono font-semibold text-floral-navy dark:text-white">{user?.userId}</span>
            </div>
            <div className="p-3 rounded-lg bg-floral-light dark:bg-floral-darkbg flex justify-between items-center">
              <span className="text-floral-steel">Full Name:</span>
              <span className="font-semibold text-floral-navy dark:text-white">{user?.fullName}</span>
            </div>
            <div className="p-3 rounded-lg bg-floral-light dark:bg-floral-darkbg flex justify-between items-center">
              <span className="text-floral-steel">Username:</span>
              <span className="font-mono text-floral-navy dark:text-white">@{user?.username}</span>
            </div>
            <div className="p-3 rounded-lg bg-floral-light dark:bg-floral-darkbg flex justify-between items-center">
              <span className="text-floral-steel">Email:</span>
              <span className="text-floral-navy dark:text-white">{user?.email}</span>
            </div>
            <div className="p-3 rounded-lg bg-floral-light dark:bg-floral-darkbg flex justify-between items-center">
              <span className="text-floral-steel">Assigned Role:</span>
              <span className="font-bold text-floral-navy dark:text-white uppercase">{user?.role}</span>
            </div>
          </div>

          {/* Theme preference */}
          <div className="pt-4 border-t border-floral-border dark:border-floral-darkborder flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-floral-navy dark:text-white block">Theme Mode</span>
              <span className="text-[11px] text-floral-steel">Toggle between Light and Dark interface</span>
            </div>
            <button
              onClick={toggleTheme}
              className="btn-secondary text-xs flex items-center gap-2 py-1.5 px-3"
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              <span>{isDark ? 'Dark Mode' : 'Light Mode'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Business Information Tab (Owner/Admin) */}
      {activeTab === 'business' && isOwnerOrAdmin && (
        <div className="portal-card p-6 max-w-2xl">
          <div className="mb-4">
            <h3 className="text-base font-bold text-floral-navy dark:text-white">Company Configuration</h3>
            <p className="text-xs text-floral-steel dark:text-floral-soft">
              Appears on invoice receipts, reports, and portal branding
            </p>
          </div>

          <form onSubmit={handleSaveBusiness} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                Company Name *
              </label>
              <input
                type="text"
                required
                value={businessSettings.companyName}
                onChange={(e) => setBusinessSettings({ ...businessSettings, companyName: e.target.value })}
                className="portal-input text-xs font-semibold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Official Email *
                </label>
                <input
                  type="email"
                  required
                  value={businessSettings.email}
                  onChange={(e) => setBusinessSettings({ ...businessSettings, email: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Official Phone *
                </label>
                <input
                  type="tel"
                  required
                  value={businessSettings.phone}
                  onChange={(e) => setBusinessSettings({ ...businessSettings, phone: e.target.value })}
                  className="portal-input text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                Registered Address *
              </label>
              <textarea
                rows={2}
                required
                value={businessSettings.address}
                onChange={(e) => setBusinessSettings({ ...businessSettings, address: e.target.value })}
                className="portal-input text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  City
                </label>
                <input
                  type="text"
                  value={businessSettings.city}
                  onChange={(e) => setBusinessSettings({ ...businessSettings, city: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  State
                </label>
                <input
                  type="text"
                  value={businessSettings.state}
                  onChange={(e) => setBusinessSettings({ ...businessSettings, state: e.target.value })}
                  className="portal-input text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Pincode
                </label>
                <input
                  type="text"
                  value={businessSettings.pincode}
                  onChange={(e) => setBusinessSettings({ ...businessSettings, pincode: e.target.value })}
                  className="portal-input text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Currency Standard
                </label>
                <input
                  type="text"
                  disabled
                  value="Indian Rupee (INR ₹)"
                  className="portal-input text-xs bg-gray-50 opacity-80"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                  Date Format
                </label>
                <input
                  type="text"
                  disabled
                  value="DD/MM/YYYY"
                  className="portal-input text-xs bg-gray-50 opacity-80"
                />
              </div>
            </div>

            <div className="pt-3 flex justify-end">
              <button
                type="submit"
                disabled={savingBusiness}
                className="btn-primary text-xs flex items-center gap-1.5"
              >
                <Save className="h-4 w-4" />
                <span>{savingBusiness ? 'Saving...' : 'Save Settings'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Password Change Tab */}
      {activeTab === 'password' && (
        <div className="portal-card p-6 max-w-md">
          <div className="mb-4">
            <h3 className="text-base font-bold text-floral-navy dark:text-white">Change Password</h3>
            <p className="text-xs text-floral-steel dark:text-floral-soft">
              Update your account password. Ensure at least 6 characters.
            </p>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                Current Password *
              </label>
              <input
                type="password"
                required
                placeholder="Enter current password"
                value={passwordData.currentPassword}
                onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                className="portal-input text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                New Password *
              </label>
              <input
                type="password"
                required
                placeholder="At least 6 characters"
                value={passwordData.newPassword}
                onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                className="portal-input text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-floral-navy dark:text-floral-powder mb-1">
                Confirm New Password *
              </label>
              <input
                type="password"
                required
                placeholder="Confirm new password"
                value={passwordData.confirmPassword}
                onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                className="portal-input text-xs"
              />
            </div>

            <div className="pt-3 flex justify-end">
              <button
                type="submit"
                disabled={savingPassword}
                className="btn-primary text-xs disabled:opacity-50"
              >
                {savingPassword ? 'Updating...' : 'Change Password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

