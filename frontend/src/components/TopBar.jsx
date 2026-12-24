import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { notificationAPI } from '../api';
import {
  Menu,
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  User as UserIcon,
  Check,
  ExternalLink
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export default function TopBar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifRef = useRef(null);

  // Poll / fetch notifications on mount
  const fetchNotifications = async () => {
    try {
      const res = await notificationAPI.getAll({ limit: 6 });
      if (res.data.success) {
        setNotifications(res.data.data);
        setUnreadCount(res.data.unreadCount);
      }
    } catch (e) {
      // Ignore network errors on background poll
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 25000);
    const handleNotifUpdate = () => fetchNotifications();
    window.addEventListener('panse:notifications_updated', handleNotifUpdate);
    return () => {
      clearInterval(interval);
      window.removeEventListener('panse:notifications_updated', handleNotifUpdate);
    };
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setIsNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleMarkAsRead = async (id, e) => {
    e.stopPropagation();
    try {
      await notificationAPI.markAsRead(id);
      setNotifications(prev =>
        prev.map(n => n.notificationId === id ? { ...n, isRead: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error(error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationAPI.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error(error);
    }
  };

  const handleNotificationClick = (notif) => {
    setIsNotifOpen(false);
    if (!notif.isRead) {
      notificationAPI.markAsRead(notif.notificationId);
      setUnreadCount(prev => Math.max(0, prev - 1));
    }

    if (notif.entityType === 'SERVICE_REQUEST') {
      navigate('/service-requests');
    } else if (notif.entityType === 'INSTALLATION') {
      navigate('/installations');
    } else if (notif.entityType === 'BILLING') {
      navigate('/billing');
    } else {
      navigate('/notifications');
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-floral-border bg-white/95 px-4 backdrop-blur-md dark:border-floral-darkborder dark:bg-floral-darkcard/95 sm:px-6">
      {/* Left: Mobile hamburger & Global Search input */}
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="rounded-lg p-2 text-floral-steel hover:bg-floral-light dark:text-floral-soft dark:hover:bg-floral-darkbg lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <form onSubmit={handleSearchSubmit} className="relative hidden sm:flex items-center w-64 md:w-80">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 flex items-center justify-center text-floral-steel dark:text-floral-soft z-10">
            <Search className="h-4 w-4" />
          </span>
          <input
            type="text"
            placeholder="Search across portal... (Enter)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="portal-input !pl-10 pr-4 py-1.5 text-xs h-9"
            style={{ paddingLeft: '2.5rem' }}
          />
        </form>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-2 sm:gap-4">
        {/* Dark/Light mode toggle */}
        <button
          onClick={toggleTheme}
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="rounded-lg p-2 text-floral-steel hover:bg-floral-light dark:text-floral-soft dark:hover:bg-floral-darkbg transition"
        >
          {isDark ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5" />}
        </button>

        {/* Notifications Bell & Popover */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setIsNotifOpen(prev => !prev)}
            className="relative rounded-lg p-2 text-floral-steel hover:bg-floral-light dark:text-floral-soft dark:hover:bg-floral-darkbg transition"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white ring-2 ring-white dark:ring-floral-darkcard">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown */}
          {isNotifOpen && (
            <div className="portal-card absolute right-0 mt-2 w-80 sm:w-96 p-0 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-100">
              <div className="flex items-center justify-between border-b border-floral-border p-3.5 dark:border-floral-darkborder">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold text-floral-navy dark:text-white">In-App Notifications</h4>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-floral-powder/30 px-2 py-0.5 text-[10px] font-medium text-floral-navy dark:text-floral-powder">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="text-xs text-floral-steel hover:text-floral-navy dark:text-floral-soft dark:hover:text-white"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-floral-border/50 dark:divide-floral-darkborder/50">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-floral-steel dark:text-floral-soft">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.notificationId}
                      onClick={() => handleNotificationClick(n)}
                      className={`p-3 text-left transition cursor-pointer hover:bg-floral-light dark:hover:bg-floral-darkbg/70 ${
                        !n.isRead ? 'bg-floral-powder/10 font-medium' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-floral-navy dark:text-white">
                          {n.title}
                        </span>
                        {!n.isRead && (
                          <button
                            onClick={(e) => handleMarkAsRead(n.notificationId, e)}
                            title="Mark as read"
                            className="rounded p-1 text-floral-steel hover:bg-floral-powder/20"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-floral-steel dark:text-floral-soft line-clamp-2">
                        {n.message}
                      </p>
                      <span className="mt-1.5 block text-[10px] text-floral-soft/80">
                        {n.createdAt ? formatDistanceToNow(new Date(n.createdAt), { addSuffix: true }) : ''}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="border-t border-floral-border p-2.5 text-center dark:border-floral-darkborder">
                <button
                  onClick={() => {
                    setIsNotifOpen(false);
                    navigate('/notifications');
                  }}
                  className="text-xs font-medium text-floral-steel hover:text-floral-navy dark:text-floral-powder dark:hover:text-white"
                >
                  View All Notifications →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User profile & Logout */}
        <div className="flex items-center gap-3 pl-2 sm:border-l sm:border-floral-border dark:sm:border-floral-darkborder">
          <div className="hidden text-right md:block">
            <p className="text-xs font-semibold text-floral-navy dark:text-white">{user?.fullName}</p>
            <p className="text-[10px] text-floral-steel dark:text-floral-soft font-mono uppercase">{user?.role}</p>
          </div>
          <button
            onClick={logout}
            title="Log Out"
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 transition"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}

