import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { notificationAPI } from '../api';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  Bell,
  Check,
  CheckCheck,
  Clock,
  ArrowRight,
  ShieldAlert,
  Wrench,
  Receipt,
  Cpu,
  Trash2
} from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import { toast } from 'sonner';

export default function Notifications() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [clearDialog, setClearDialog] = useState({ isOpen: false, loading: false });

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const res = await notificationAPI.getAll({ limit: 50 });
      if (res.data.success) {
        setNotifications(res.data.data);
        setUnreadCount(res.data.unreadCount);
      }
    } catch (err) {
      toast.error('Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleMarkAsRead = async (id, e) => {
    e.stopPropagation();
    try {
      await notificationAPI.markAsRead(id);
      setNotifications(prev =>
        prev.map(n => n.notificationId === id ? { ...n, isRead: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
      window.dispatchEvent(new CustomEvent('panse:notifications_updated'));
      toast.success('Marked as read.');
    } catch (err) {
      toast.error('Failed to update notification.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationAPI.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
      window.dispatchEvent(new CustomEvent('panse:notifications_updated'));
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error('Failed to mark all as read.');
    }
  };

  const handleClearAll = async () => {
    try {
      setClearDialog((prev) => ({ ...prev, loading: true }));
      const res = await notificationAPI.clearAll();
      if (res.data.success) {
        setNotifications([]);
        setUnreadCount(0);
        setClearDialog({ isOpen: false, loading: false });
        window.dispatchEvent(new CustomEvent('panse:notifications_updated'));
        toast.success(res.data.message || 'All notifications cleared.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to clear notifications.');
      setClearDialog((prev) => ({ ...prev, loading: false }));
    }
  };

  const handleClickRecord = (n) => {
    if (!n.isRead) {
      notificationAPI.markAsRead(n.notificationId);
      setUnreadCount(prev => Math.max(0, prev - 1));
      window.dispatchEvent(new CustomEvent('panse:notifications_updated'));
    }

    if (n.entityType === 'SERVICE_REQUEST') {
      navigate('/service-requests');
    } else if (n.entityType === 'INSTALLATION') {
      navigate('/installations');
    } else if (n.entityType === 'BILLING') {
      navigate('/billing');
    }
  };

  const getIconForType = (type) => {
    if (type === 'WARRANTY_EXPIRY') return <ShieldAlert className="h-5 w-5 text-amber-500" />;
    if (type === 'PAYMENT') return <Receipt className="h-5 w-5 text-emerald-500" />;
    if (type === 'INSTALLATION') return <Cpu className="h-5 w-5 text-floral-steel" />;
    return <Wrench className="h-5 w-5 text-blue-500" />;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-floral-navy dark:text-white">In-App Notifications</h1>
          <p className="text-xs text-floral-steel dark:text-floral-soft mt-1">
            System alerts, technician assignments, SLA warnings, and financial updates
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="btn-secondary text-xs flex items-center gap-1.5"
            >
              <CheckCheck className="h-4 w-4 text-emerald-600" />
              <span>Mark All as Read ({unreadCount})</span>
            </button>
          )}
          <button
            onClick={() => setClearDialog({ isOpen: true, loading: false })}
            disabled={loading || notifications.length === 0}
            className="btn-secondary text-xs flex items-center gap-1.5 text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/40 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear All</span>
          </button>
        </div>
      </div>

      {/* Notification List Card */}
      <div className="portal-card overflow-hidden">
        {loading ? (
          <LoadingSpinner size="md" message="Loading notifications..." />
        ) : notifications.length === 0 ? (
          <EmptyState
            title="No notifications"
            description="You are all caught up! No active notifications."
          />
        ) : (
          <div className="divide-y divide-floral-border/50 dark:divide-floral-darkborder/50">
            {notifications.map((n) => (
              <div
                key={n.notificationId}
                onClick={() => handleClickRecord(n)}
                className={`p-4 sm:p-5 flex items-start justify-between gap-4 transition cursor-pointer hover:bg-floral-light dark:hover:bg-floral-darkbg/60 ${
                  !n.isRead ? 'bg-floral-powder/10 font-medium' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-floral-light dark:bg-floral-darkbg mt-0.5 shrink-0 border border-floral-border/50">
                    {getIconForType(n.type)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-floral-navy dark:text-white">
                        {n.title}
                      </h4>
                      {!n.isRead && (
                        <span className="h-2 w-2 rounded-full bg-floral-steel animate-ping" />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-floral-steel dark:text-floral-soft leading-relaxed max-w-2xl">
                      {n.message}
                    </p>
                    <span className="mt-2 block text-[11px] text-floral-muted">
                      {n.createdAt ? format(new Date(n.createdAt), 'dd MMMM yyyy, HH:mm') : ''} •{' '}
                      {n.createdAt ? formatDistanceToNow(new Date(n.createdAt), { addSuffix: true }) : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!n.isRead && (
                    <button
                      onClick={(e) => handleMarkAsRead(n.notificationId, e)}
                      title="Mark as read"
                      className="btn-secondary text-xs py-1 px-2.5 flex items-center gap-1"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Read</span>
                    </button>
                  )}
                  {n.entityId && (
                    <span className="text-floral-steel hover:text-floral-navy">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Clear All Notifications Confirmation */}
      <ConfirmDialog
        isOpen={clearDialog.isOpen}
        title="Clear All Notifications"
        message="Are you sure you want to clear all your in-app notifications? This will clear your notification list without affecting related service requests, billing, or other users' notifications."
        confirmText="Confirm Clear"
        cancelText="Cancel"
        loading={clearDialog.loading}
        onConfirm={handleClearAll}
        onCancel={() => setClearDialog({ isOpen: false, loading: false })}
      />
    </div>
  );
}

