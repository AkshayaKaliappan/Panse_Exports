import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  Search,
  UserCheck,
  Cpu,
  Wrench,
  Clock,
  Receipt,
  Bell,
  FileBarChart,
  Shield,
  Settings,
  History,
  ShoppingBag,
  X
} from 'lucide-react';

export default function Sidebar({ isOpen, onClose }) {
  const { user, isTechnician, isOwnerOrAdmin } = useAuth();

  // Complete modules navigation
  const allNavItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ['OWNER', 'ADMIN', 'TECHNICIAN'] },
    { name: 'Customers', path: '/customers', icon: Users, roles: ['OWNER', 'ADMIN'] },
    { name: 'Global Search', path: '/search', icon: Search, roles: ['OWNER', 'ADMIN', 'TECHNICIAN'] },
    { name: 'Employees', path: '/employees', icon: UserCheck, roles: ['OWNER', 'ADMIN'] },
    { name: 'Installations', path: '/installations', icon: Cpu, roles: ['OWNER', 'ADMIN'] },
    { name: 'Purchase Details', path: '/purchases', icon: ShoppingBag, roles: ['OWNER', 'ADMIN'] },
    { name: 'Service Requests', path: '/service-requests', icon: Wrench, roles: ['OWNER', 'ADMIN', 'TECHNICIAN'] },
    { name: 'Follow-ups', path: '/follow-ups', icon: Clock, roles: ['OWNER', 'ADMIN', 'TECHNICIAN'] },
    { name: 'Billing', path: '/billing', icon: Receipt, roles: ['OWNER', 'ADMIN'] },
    { name: 'Notifications', path: '/notifications', icon: Bell, roles: ['OWNER', 'ADMIN', 'TECHNICIAN'] },
    { name: 'Reports', path: '/reports', icon: FileBarChart, roles: ['OWNER', 'ADMIN'] },
    { name: 'User Management', path: '/users', icon: Shield, roles: ['OWNER'] },
    { name: 'Activity History', path: '/activity', icon: History, roles: ['OWNER', 'ADMIN'] },
    { name: 'Settings', path: '/settings', icon: Settings, roles: ['OWNER', 'ADMIN', 'TECHNICIAN'] },
  ];

  const filteredNavItems = allNavItems.filter(item => {
    if (!user) return false;
    return item.roles.includes(user.role);
  });

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex w-64 flex-col bg-floral-navy text-white transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-18 items-center justify-between border-b border-floral-steel/30 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/95 p-1 shadow-sm shrink-0 border border-floral-soft/30">
              <img
                src="/logo.png"
                alt="Panse Exports Logo"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="text-sm font-bold tracking-wider text-white">PANSE EXPORTS</div>
              <div className="text-[10px] font-medium tracking-tight text-floral-powder/80 uppercase">
                Management Portal
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-floral-powder hover:bg-floral-steel/30 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* User Role Tag */}
        <div className="mx-4 mt-3 mb-1 px-3 py-2 rounded-lg bg-floral-steel/20 border border-floral-steel/30 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-white truncate max-w-[140px]">{user?.fullName || 'User'}</p>
            <p className="text-[10px] text-floral-powder/75 tracking-wider uppercase font-mono">{user?.role}</p>
          </div>
          <span className="h-2 w-2 rounded-full bg-emerald-400 ring-4 ring-emerald-400/20" />
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {filteredNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => onClose && onClose()}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-floral-steel text-white shadow-sm border border-floral-soft/40'
                      : 'text-floral-powder/80 hover:bg-floral-steel/25 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Footer info */}
        <div className="border-t border-floral-steel/20 p-4 text-[11px] text-floral-soft/70">
          <p>© 2026 Panse Exports</p>
          <p className="text-[10px] text-floral-powder/50">Camera & Battery Services</p>
        </div>
      </aside>
    </>
  );
}

