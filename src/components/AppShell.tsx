import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  BarChart3,
  Bell,
  Boxes,
  ClipboardList,
  LogOut,
  MapPin,
  Menu,
  PackageCheck,
  Settings,
  ShieldCheck,
  Truck,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useReliefData } from '../contexts/ReliefDataContext';
import { useOfflineSync } from '../contexts/OfflineSyncContext';
import { UserRole } from '../types/domain';
import { PWAInstallButton } from './PWAInstallButton';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  badge?: number;
}

export const AppShell: React.FC<{
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => {
  const { profile, logout } = useAuth();
  const { unreadNotificationsCount } = useReliefData();
  const { isOnline, offlineReports } = useOfflineSync();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const pendingOfflineCount = offlineReports.filter(
    (r) => r.syncStatus !== 'Successfully Synced'
  ).length;

  const role = profile?.role || UserRole.PUBLIC;

  const navItems: NavItem[] = [
    {
      to: '/admin',
      label: 'Command Center',
      icon: ShieldCheck,
      roles: [UserRole.ADMIN],
    },
    {
      to: '/volunteer',
      label: 'Volunteer Hub',
      icon: Activity,
      roles: [UserRole.VOLUNTEER],
    },
    {
      to: '/ngo',
      label: 'NGO Hub',
      icon: Boxes,
      roles: [UserRole.NGO],
    },
    {
      to: '/public',
      label: 'Citizen Portal',
      icon: User,
      roles: [UserRole.PUBLIC],
    },
    {
      to: '/report',
      label: 'Report Emergency',
      icon: AlertOctagon,
      roles: [UserRole.PUBLIC, UserRole.VOLUNTEER, UserRole.NGO, UserRole.ADMIN],
    },
    {
      to: '/map',
      label: 'Disaster Map',
      icon: MapPin,
      roles: [UserRole.PUBLIC, UserRole.VOLUNTEER, UserRole.NGO, UserRole.ADMIN],
    },
    {
      to: '/inventory',
      label: 'Resource Inventory',
      icon: Boxes,
      roles: [UserRole.NGO, UserRole.ADMIN, UserRole.VOLUNTEER],
    },
    {
      to: '/allocations',
      label: 'Resource Allocation',
      icon: PackageCheck,
      roles: [UserRole.ADMIN, UserRole.NGO],
    },
    {
      to: '/tasks',
      label: 'Volunteer Tasks',
      icon: ClipboardList,
      roles: [UserRole.ADMIN, UserRole.VOLUNTEER],
    },
    {
      to: '/deliveries',
      label: 'Delivery Tracking',
      icon: Truck,
      roles: [UserRole.ADMIN, UserRole.VOLUNTEER, UserRole.NGO],
    },
    {
      to: '/analytics',
      label: 'Analytics',
      icon: BarChart3,
      roles: [UserRole.ADMIN],
    },
    {
      to: '/notifications',
      label: 'Notifications',
      icon: Bell,
      roles: [UserRole.PUBLIC, UserRole.VOLUNTEER, UserRole.NGO, UserRole.ADMIN],
      badge: unreadNotificationsCount,
    },
    {
      to: '/profile',
      label: 'Profile',
      icon: User,
      roles: [UserRole.PUBLIC, UserRole.VOLUNTEER, UserRole.NGO, UserRole.ADMIN],
    },
    {
      to: '/settings',
      label: 'Settings',
      icon: Settings,
      roles: [UserRole.PUBLIC, UserRole.VOLUNTEER, UserRole.NGO, UserRole.ADMIN],
    },
  ];

  const visibleNav = navItems.filter((item) => item.roles.includes(role));

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const roleLabel =
    role === UserRole.ADMIN
      ? 'Administrator'
      : role === UserRole.NGO
      ? 'NGO / Donor'
      : role === UserRole.VOLUNTEER
      ? 'Volunteer'
      : 'Public User';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#060D19] text-slate-100">
      <div className="px-6 py-5 border-b border-[#192944] flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="text-left focus:outline-none"
        >
          <span className="text-lg font-extrabold font-display tracking-tight text-white">
            ReliefGrid
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-300 hover:text-white"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-6 py-4 border-b border-[#192944]">
        <p className="text-sm font-semibold text-white truncate">{profile?.fullName || 'Account'}</p>
        <p className="text-xs text-slate-400 mt-0.5 truncate">
          {roleLabel}
          {profile?.organizationName ? ` · ${profile.organizationName}` : ''}
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#152540] text-white'
                    : 'text-slate-300 hover:bg-[#0F1D32] hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="font-mono text-xs font-semibold text-red-400 tabular-nums ml-2">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#192944] space-y-3">
        <PWAInstallButton variant="dark" />
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-red-700 hover:bg-red-600 text-white text-sm font-semibold transition-colors whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#08111F] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-[#192944]">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/75"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#0B1628] border-b border-[#192944] px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-300 hover:bg-[#152540]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold font-display text-white truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-slate-400 truncate mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {!isOnline && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 whitespace-nowrap">
                <WifiOff className="w-3.5 h-3.5" />
                Offline Mode
              </span>
            )}
            {pendingOfflineCount > 0 && (
              <button
                type="button"
                onClick={() => navigate('/report')}
                className="text-xs font-semibold text-amber-300 hover:underline whitespace-nowrap tabular-nums"
              >
                {pendingOfflineCount} Queued Offline
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="relative p-2 rounded-lg border border-[#263C5E] bg-[#0F1D32] text-slate-200 hover:bg-[#162844] transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate('/report')}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-600 transition-colors whitespace-nowrap shrink-0"
            >
              <AlertOctagon className="w-3.5 h-3.5" />
              Submit Report
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
