import { useState, useEffect, useRef } from 'react';
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Ambulance,
  Map as MapIcon,
  Bell,
  Building2,
  Users,
  KeyRound,
  ShieldCheck,
  ArrowLeft,
  LogOut,
  Menu,
  X,
  Palette,
  ArrowRight,
  Gauge,
} from 'lucide-react';
import { BrandMark, Button, EmptyState } from '../shared/components/UI';
import PaletteSwitcher from '../shared/components/PaletteSwitcher';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { OFFICIAL_ROLES, ROLE_LABELS } from '../shared/constants';
import api from '../api/client';

const OPERATIONS_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/reports', label: 'Reports', icon: FileText },
  { to: '/admin/corridors', label: 'Corridors', icon: Ambulance, roles: ['super_admin', 'dispatcher'] },
  { to: '/admin/heatmaps', label: 'Hotspot Map', icon: MapIcon },
  {
    to: '/admin/alerts',
    label: 'Alerts',
    icon: Bell,
    roles: ['super_admin', 'dispatcher', 'department_officer', 'municipal_officer', 'police_officer'],
  },
];

const ADMINISTRATION_ITEMS = [
  { to: '/admin/departments', label: 'Departments', icon: Building2 },
  { to: '/admin/users', label: 'Users & Roles', icon: Users },
  { to: '/admin/api-access', label: 'API Access', icon: KeyRound, roles: ['super_admin'] },
  { to: '/admin/audit-log', label: 'Audit Log', icon: ShieldCheck, roles: ['super_admin'] },
];

function SidebarGroup({ label, items, onClose }) {
  if (!items.length) return null;
  return (
    <div className="space-y-0.5">
      <div className="px-3 pb-1 text-[10.5px] font-mono font-semibold uppercase tracking-wider text-muted">
        {label}
      </div>
      {items.map(({ to, label: itemLabel, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onClose}
          className={({ isActive }) =>
            `relative flex items-center gap-2.5 px-3 py-2 min-h-[38px] rounded-xl text-[13.5px] font-medium no-underline transition-colors ${
              isActive
                ? 'bg-primary-soft text-primary font-semibold'
                : 'text-muted hover:bg-surface-muted/70 hover:text-text'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span
                aria-hidden="true"
                className={`absolute left-0 inset-y-2 w-[3px] rounded-r-full transition-opacity ${
                  isActive ? 'bg-primary opacity-100' : 'opacity-0'
                }`}
              />
              <Icon
                className={`w-4 h-4 shrink-0 ${isActive ? 'text-primary stroke-[2.2]' : ''}`}
                aria-hidden="true"
              />
              <span className="truncate">{itemLabel}</span>
            </>
          )}
        </NavLink>
      ))}
    </div>
  );
}

/**
 * Dub-style sidebar usage / SLA capacity meter backed by live overview metrics.
 */
function SlaUsageMeter({ stats, onNavigate }) {
  const open = stats?.open ?? 0;
  const resolved = stats?.resolved ?? 0;
  const rejected = stats?.rejected ?? 0;
  const overdue = stats?.overdue ?? 0;
  const total = open + resolved + rejected;
  const pct = total > 0 ? Math.round((resolved / total) * 100) : 0;

  return (
    <div className="mx-3 mb-3 p-3.5 rounded-xl border border-border bg-surface-subtle space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-text">
          <Gauge className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
          SLA Usage
        </span>
        <span className="text-[11px] font-mono font-bold tabular-nums text-text">
          {pct}%
        </span>
      </div>

      <progress
        className="meter-bar"
        value={pct}
        max={100}
        aria-label="Resolution SLA progress"
        style={{ '--meter-fill': overdue > 0 ? 'var(--warning)' : 'var(--primary)' }}
      />

      <div className="space-y-1 text-[11px] text-muted tabular-nums">
        <div className="flex items-center justify-between">
          <span>Resolved</span>
          <span className="font-mono font-semibold text-text">
            {resolved} of {total || 0}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>Open queue</span>
          <span className="font-mono font-semibold text-text">
            {open}
            {overdue > 0 ? (
              <span className="ml-1 text-warning-text">({overdue} late)</span>
            ) : null}
          </span>
        </div>
      </div>

      <Link
        to="/admin/reports"
        onClick={onNavigate}
        className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 min-h-[32px] rounded-lg bg-primary text-white text-[11.5px] font-semibold hover:bg-primary-hover no-underline transition-colors"
      >
        Open Queue
        <ArrowRight className="w-3 h-3" aria-hidden="true" />
      </Link>
    </div>
  );
}

function AdminSidebar({ opsLinks, adminLinks, stats, onClose, onLogout }) {
  return (
    <div className="flex flex-col h-full bg-surface">
      <div className="h-16 px-4 border-b border-border flex items-center justify-between shrink-0">
        <Link to="/admin" className="no-underline" onClick={onClose}>
          <BrandMark size={30} showText subtitle="Gov Console" />
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden w-9 h-9 rounded-xl hover:bg-surface-muted flex items-center justify-center cursor-pointer text-muted"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav
        aria-label="Dashboard navigation"
        className="flex-1 p-3 space-y-5 overflow-y-auto thin-scroll"
      >
        <SidebarGroup label="Operations" items={opsLinks} onClose={onClose} />
        <SidebarGroup label="Administration" items={adminLinks} onClose={onClose} />
      </nav>

      {/* Dub-style Usage / SLA Meter */}
      <SlaUsageMeter stats={stats} onNavigate={onClose} />

      <div className="p-3 border-t border-border space-y-1 bg-surface-subtle">
        <Link
          to="/"
          className="flex items-center gap-2 px-3 py-2 min-h-[36px] rounded-xl text-xs font-semibold text-muted hover:bg-surface-muted hover:text-text no-underline transition-colors"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          Back to Citizen App
        </Link>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2 px-3 py-2 min-h-[36px] rounded-xl text-xs font-semibold text-emergency-text hover:bg-emergency-soft cursor-pointer transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const { user, logout, setAuthModalOpen } = useAuth();
  const { paletteMeta } = useTheme();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [slaStats, setSlaStats] = useState(null);
  const paletteRef = useRef(null);

  useEffect(() => {
    if (!user || !OFFICIAL_ROLES.includes(user.role)) return;
    let active = true;
    api
      .get('/api/admin/overview')
      .then(({ data }) => {
        if (active && data?.kpis) setSlaStats(data.kpis);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!paletteOpen) return undefined;
    const onOutside = (e) => {
      if (paletteRef.current && !paletteRef.current.contains(e.target)) setPaletteOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setPaletteOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [paletteOpen]);

  if (!user || !OFFICIAL_ROLES.includes(user.role)) {
    return (
      <div className="min-h-[100svh] bg-bg flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <div className="flex justify-center mb-6">
            <BrandMark size={40} showText subtitle="Government Dashboard" />
          </div>
          <EmptyState
            icon={LayoutDashboard}
            title="Official access required"
            description="Sign in with a government official, dispatcher, or super admin account to open the console."
            action={
              <div className="flex gap-2.5 justify-center">
                <Button onClick={() => setAuthModalOpen(true)}>Sign In</Button>
                <Button variant="secondary" onClick={() => navigate('/')}>Citizen App</Button>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const opsLinks = OPERATIONS_ITEMS.filter((item) => !item.roles || item.roles.includes(user.role));
  const adminLinks = ADMINISTRATION_ITEMS.filter((item) => !item.roles || item.roles.includes(user.role));

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-[100svh] flex bg-bg text-text">
      <a href="#admin-main-content" className="skip-link visually-hidden">
        Skip to dashboard content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] bg-surface border-r border-border shrink-0 sticky top-0 h-[100svh]">
        <AdminSidebar
          opsLinks={opsLinks}
          adminLinks={adminLinks}
          stats={slaStats}
          onClose={() => setSidebarOpen(false)}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile Drawer Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-64 bg-surface h-full shadow-[0_24px_48px_-12px_rgba(0,0,0,0.25)] z-10">
            <AdminSidebar
              opsLinks={opsLinks}
              adminLinks={adminLinks}
              stats={slaStats}
              onClose={() => setSidebarOpen(false)}
              onLogout={handleLogout}
            />
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-bg/90 backdrop-blur-md border-b border-border px-4 lg:px-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden w-10 h-10 rounded-xl border border-border bg-surface flex items-center justify-center cursor-pointer text-primary"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="truncate">
              <div className="font-display text-sm font-bold text-text truncate leading-tight">
                {user.department?.name || 'CityEase Administration'}
              </div>
              <div className="text-[11.5px] font-mono text-muted truncate">
                {ROLE_LABELS[user.role] || user.role}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Corbel live palette popover */}
            <div ref={paletteRef} className="relative">
              <button
                type="button"
                aria-expanded={paletteOpen}
                onClick={() => setPaletteOpen((o) => !o)}
                className="inline-flex items-center gap-2 px-3 min-h-[38px] rounded-xl border border-border bg-surface hover:border-border-strong text-xs font-semibold text-text cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: paletteMeta.chartPrimary }}
                  aria-hidden="true"
                />
                <Palette className="w-3.5 h-3.5 text-muted hidden sm:inline" aria-hidden="true" />
                <span className="hidden sm:inline">{paletteMeta.label}</span>
              </button>

              {paletteOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] w-60 p-3 rounded-xl border border-border bg-surface shadow-[0_14px_32px_-8px_rgba(0,0,0,0.16)] z-40">
                  <PaletteSwitcher compact />
                </div>
              )}
            </div>

            <div className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-surface border border-border shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <span className="w-6 h-6 rounded-full bg-primary text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                {user.name?.[0]?.toUpperCase() || 'A'}
              </span>
              <span className="text-xs font-semibold text-text pr-1 max-w-[130px] truncate">
                {user.name}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-3.5 py-1.5 min-h-[38px] rounded-xl border border-border-strong/60 bg-surface hover:bg-surface-subtle hover:border-border-strong text-xs font-semibold text-text cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors"
            >
              Switch Role
            </button>
          </div>
        </header>

        <main
          id="admin-main-content"
          tabIndex={-1}
          className="flex-1 p-4 lg:p-7 max-w-[1400px] w-full mx-auto outline-none"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
