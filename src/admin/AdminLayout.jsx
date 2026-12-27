import React, { useState } from 'react';
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Ambulance,
  Map as MapIcon,
  Bell,
  ArrowLeft,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { BrandMark, Button, EmptyState } from '../shared/components/UI';
import { useAuth } from '../context/AuthContext';
import { OFFICIAL_ROLES, ROLE_LABELS } from '../shared/constants';

const NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/reports', label: 'Reports', icon: FileText },
  { to: '/admin/corridors', label: 'Corridors', icon: Ambulance, roles: ['super_admin', 'dispatcher'] },
  { to: '/admin/heatmaps', label: 'Map & Heatmaps', icon: MapIcon },
  { to: '/admin/alerts', label: 'Alerts', icon: Bell, roles: ['super_admin', 'dispatcher', 'department_officer', 'municipal_officer', 'police_officer'] },
];

function AdminSidebar({ visibleLinks, onClose, onLogout }) {
  return (
    <div className="flex flex-col h-full">
      <div className="h-16 px-4 border-b border-[#E2E8F0] flex items-center justify-between">
        <BrandMark size={30} showText subtitle="Gov Console" />
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden w-9 h-9 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Dashboard navigation" className="flex-1 p-3 space-y-1 overflow-y-auto thin-scroll">
        {visibleLinks.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2.5 min-h-[42px] rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#0B3D5C] text-white'
                  : 'text-[#334E68] hover:bg-[#EBF2F6] hover:text-[#0B3D5C]'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-[#E2E8F0] space-y-2">
        <Link
          to="/"
          className="flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium text-[#52606D] hover:bg-[#F1F5F9]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Citizen App
        </Link>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium text-[#8E2226] hover:bg-[#FCEBEC] cursor-pointer"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const { user, logout, setAuthModalOpen } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user || !OFFICIAL_ROLES.includes(user.role)) {
    return (
      <div className="min-h-[100svh] bg-[#F7F9FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <div className="flex justify-center mb-6">
            <BrandMark size={40} showText subtitle="Government Dashboard" />
          </div>
          <EmptyState
            icon={LayoutDashboard}
            title="Official access required"
            description="Sign in with a government official, dispatcher, or super admin account to open the dashboard."
            action={
              <div className="flex gap-2 justify-center">
                <Button onClick={() => setAuthModalOpen(true)}>Sign In</Button>
                <Button variant="secondary" onClick={() => navigate('/')}>Citizen App</Button>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const visibleLinks = NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(user.role));
  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-[100svh] flex bg-[#F7F9FA] text-[#17202A]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 bg-white border-r border-[#E2E8F0] shrink-0 sticky top-0 h-[100svh]">
        <AdminSidebar visibleLinks={visibleLinks} onClose={() => setSidebarOpen(false)} onLogout={handleLogout} />
      </aside>

      {/* Mobile Drawer Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/35" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 bg-white h-full shadow-xl z-10">
            <AdminSidebar visibleLinks={visibleLinks} onClose={() => setSidebarOpen(false)} onLogout={handleLogout} />
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-[#E2E8F0] px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden w-10 h-10 rounded-lg border border-[#E2E8F0] flex items-center justify-center cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="truncate">
              <div className="text-sm font-semibold text-[#0B3D5C] truncate">
                {user.department?.name || 'CityEase Administration'}
              </div>
              <div className="text-xs text-[#52606D]">{ROLE_LABELS[user.role] || user.role}</div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-md bg-[#EBF2F6] text-[#0B3D5C] text-xs font-medium">
              {user.name}
            </span>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-3 py-1.5 min-h-[38px] rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#17202A] hover:bg-[#F1F5F9] cursor-pointer"
            >
              Switch Role
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
