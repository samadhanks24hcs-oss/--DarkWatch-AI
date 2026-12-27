import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  ChevronLeft,
  ChevronRight,
  Database,
  FileSearch,
  FolderSearch,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Radio,
  Settings,
  ShieldAlert,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { DarkWatchLogo } from '../components/DarkWatchLogo';
import { useApp } from '../context/AppContext';

interface NavItem {
  to: string;
  label: string;
  icon: React.ElementType;
  badgeKey?: 'alerts';
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/threats', label: 'Threat Monitoring', icon: ShieldAlert },
  { to: '/organizations', label: 'Organization Monitoring', icon: Building2 },
  { to: '/credentials', label: 'Credential Exposure', icon: KeyRound },
  { to: '/files', label: 'File Analysis', icon: FileSearch },
  { to: '/analyzer', label: 'AI Threat Analyzer', icon: Sparkles },
  { to: '/feed', label: 'Intelligence Feed', icon: Radio },
  { to: '/vulnerabilities', label: 'Vulnerability Monitoring', icon: AlertTriangle },
  { to: '/alerts', label: 'Alert Management', icon: Bell, badgeKey: 'alerts' },
  { to: '/investigations', label: 'Investigation Center', icon: FolderSearch },
  { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const {
    user,
    workspace,
    unreadAlertsCount,
    loadDemoData,
    clearDemoData,
    updateSettings,
    logout,
  } = useApp();

  const currentNav =
    NAV_ITEMS.find((item) =>
      item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
    ) ?? NAV_ITEMS[0];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const toggleTheme = () => {
    updateSettings({ theme: workspace.settings.theme === 'dark' ? 'light' : 'dark' });
  };

  const renderSidebarLinks = (isMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const showBadge = item.badgeKey === 'alerts' && unreadAlertsCount > 0;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={() => isMobile && setMobileOpen(false)}
            title={collapsed && !isMobile ? item.label : undefined}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#3B82F6]/15 text-[#3B82F6]'
                  : 'dw-text-secondary hover:dw-text-primary hover:bg-slate-500/10'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {(!collapsed || isMobile) && (
              <span className="truncate flex-1">{item.label}</span>
            )}
            {showBadge && (
              <span
                className={`text-[11px] font-mono font-semibold tabular-nums text-[#EF4444] ${
                  collapsed && !isMobile ? 'sr-only' : ''
                }`}
              >
                {unreadAlertsCount}
              </span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex w-full">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 dw-sidebar-surface sticky top-0 h-screen transition-[width] duration-200 no-print ${
          collapsed ? 'w-[72px]' : 'w-[258px]'
        }`}
      >
        <div
          className={`h-16 flex items-center border-b dw-divider px-4 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <DarkWatchLogo compact={collapsed} size={30} />
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-lg dw-text-muted hover:dw-text-primary hover:bg-slate-500/10 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Expand sidebar"
            className="mx-auto mt-3 p-1.5 rounded-lg dw-text-muted hover:dw-text-primary hover:bg-slate-500/10 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}

        {renderSidebarLinks(false)}

        <div className="border-t dw-divider p-3">
          <div
            className={`flex items-center gap-2.5 px-2 py-2 ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <div className="h-8 w-8 rounded-lg bg-[#3B82F6]/20 text-[#3B82F6] flex items-center justify-center font-display font-bold text-xs shrink-0">
              {user?.fullName
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase() || 'DW'}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold dw-text-primary truncate">
                  {user?.fullName}
                </p>
                <p className="text-[11px] dw-text-muted truncate">{user?.role}</p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className={`mt-1 w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium dw-text-secondary hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/65 backdrop-blur-xs flex no-print"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-[272px] max-w-[85vw] dw-sidebar-surface h-full flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 flex items-center justify-between border-b dw-divider px-4">
              <DarkWatchLogo size={28} />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-lg dw-text-secondary hover:dw-text-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderSidebarLinks(true)}
            <div className="border-t dw-divider p-3">
              <p className="text-xs font-semibold dw-text-primary px-2 truncate">
                {user?.fullName}
              </p>
              <p className="text-[11px] dw-text-muted px-2 truncate mb-2">{user?.email}</p>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium dw-text-secondary hover:text-[#EF4444] hover:bg-[#EF4444]/10"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col overflow-x-hidden">
        {/* Top Bar */}
        <header className="h-16 sticky top-0 z-30 border-b dw-divider bg-[var(--bg-sidebar)]/92 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg dw-text-secondary hover:dw-text-primary hover:bg-slate-500/10 shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="dw-text-muted hidden sm:inline whitespace-nowrap">
                DarkWatch AI
              </span>
              <span className="dw-text-muted hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold dw-text-primary truncate whitespace-nowrap">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {workspace.demoDataLoaded ? (
              <button
                type="button"
                onClick={clearDemoData}
                className="px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-lg dw-surface-subtle dw-text-secondary hover:dw-text-primary transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                <Database className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear Demo Data</span>
                <span className="sm:hidden">Clear</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={loadDemoData}
                className="px-2.5 sm:px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#3B82F6] text-white hover:bg-[#2563EB] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                <Activity className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Load Demo Data</span>
                <span className="sm:hidden">Demo</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('/alerts')}
              aria-label={`Alerts (${unreadAlertsCount} unread)`}
              className="relative p-2 rounded-lg dw-text-secondary hover:dw-text-primary hover:bg-slate-500/10 transition-colors shrink-0"
            >
              <Bell className="h-4 w-4" />
              {unreadAlertsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums">
                  {unreadAlertsCount > 9 ? '9+' : unreadAlertsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${workspace.settings.theme === 'dark' ? 'light' : 'dark'} theme`}
              className="p-2 rounded-lg dw-text-secondary hover:dw-text-primary hover:bg-slate-500/10 transition-colors shrink-0"
            >
              {workspace.settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>

        {/* Quiet Footer */}
        <footer className="border-t dw-divider px-6 py-4 text-xs dw-text-muted flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 no-print">
          <span>DarkWatch AI · Defensive Threat Intelligence &amp; Academic Demonstration</span>
          <span>Simulated &amp; authorized data only · Local browser storage mode</span>
        </footer>
      </div>
    </div>
  );
};
