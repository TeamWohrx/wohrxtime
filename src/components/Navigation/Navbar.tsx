import React from 'react';
import { ActiveTimer, DepartmentArea, User } from '../../types';
import { formatSecondsToDigital } from '../../utils/timeUtils';
import { Clock, Moon, Sun, ChevronDown, Check, Shield, Cloud, CloudOff, LogOut } from 'lucide-react';
import { WohrxLogo } from '../WohrxBrandLogo';
import { getAreaStyle, getInitials, DEPARTMENT_AREAS } from '../../utils/areaStyles';

interface NavbarProps {
  currentTab: 'tracker' | 'timesheets' | 'reports' | 'projects';
  onSelectTab: (tab: 'tracker' | 'timesheets' | 'reports' | 'projects') => void;
  timer: ActiveTimer;
  currentUser: User;
  allUsers: User[];
  onSelectUser: (user: User) => void;
  canSwitchAccounts: boolean;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout: () => void;
  isSyncActive: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  timer,
  currentUser,
  allUsers,
  onSelectUser,
  canSwitchAccounts,
  isDarkMode,
  onToggleDarkMode,
  onLogout,
  isSyncActive,
}) => {
  const [showUserMenu, setShowUserMenu] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Group users by area for organized switching
  const areas: DepartmentArea[] = DEPARTMENT_AREAS;

  return (
    <header className="no-print border-b border-[#8F9193]/20 dark:border-[#8F9193]/22 bg-[#FFFAF8]/95 dark:bg-[#141313]/92 dark:shadow-[0_10px_30px_-18px_rgba(0,0,0,0.8)] backdrop-blur-md sticky top-0 z-30 relative">
      {/* Brand Identity Accent Bar (Wohrx V6 Gradient: Azul -> Violeta -> Magenta) */}
      <div className="h-[3px] bg-gradient-to-r from-[#003F9B] via-[#5E47DF] to-[#FF3282] w-full absolute top-0 left-0" />

      <div className="h-16 max-w-7xl mx-auto px-4 sm:px-8 flex items-center justify-between gap-6 lg:gap-8 pt-0.5">
        {/* Zone 1: Brand mark - Wohrx Official Logo */}
        <div className="flex items-center shrink-0">
          <button
            onClick={() => onSelectTab('tracker')}
            className="flex items-center text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E47DF]/40 rounded-md py-1 whitespace-nowrap shrink-0"
            title="Wohrxtime · Control de tiempo y productividad"
          >
            <WohrxLogo variant={isDarkMode ? 'white' : 'blue'} showSubtitle size="md" />
          </button>
        </div>

        {/* Zone 2: Clean typographic navigation links with Wohrx Azul active indicator */}
        <nav className="hidden md:flex items-center gap-6 lg:gap-7 h-full">
          {(
            [
              ['tracker', 'Temporizador'],
              ['timesheets', 'Planillas'],
              ['reports', 'Informes'],
              ['projects', 'Proyectos'],
            ] as const
          ).map(([tab, label]) => {
            const isActive = currentTab === tab;
            return (
              <button
                key={tab}
                onClick={() => onSelectTab(tab)}
                className={`relative h-full inline-flex items-center text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:text-[#003F9B] dark:focus-visible:text-[#FF3282] ${
                  isActive
                    ? 'text-[#003F9B] dark:text-[#FFFAF8] font-bold'
                    : 'text-[#5C5E60] dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8] font-medium'
                }`}
              >
                <span>{label}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-t-full bg-[#003F9B] dark:bg-[#FF3282]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Actions (Live timer indicator, discreet sync icon, theme toggle, user profile, logout) */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Active Timer indicator (Wohrx Magenta) */}
          {timer.isRunning && (
            <button
              onClick={() => onSelectTab('tracker')}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FF3282]/10 dark:bg-[#FF3282]/22 border border-[#FF3282]/30 dark:border-[#FF3282]/55 text-[#D91B66] dark:text-[#FFFAF8] text-xs font-mono font-bold hover:bg-[#FF3282]/18 dark:hover:bg-[#FF3282]/32 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Temporizador en marcha · Hacé clic para verlo"
            >
              <span className="w-2 h-2 rounded-full bg-[#FF3282] animate-pulse" />
              <span>{formatSecondsToDigital(timer.elapsedSeconds)}</span>
            </button>
          )}

          {/* Discreet Cloud Sync Affordance (aligned with Wohrx quiet neutrals) */}
          <span
            className="hidden sm:inline-flex items-center justify-center p-2 text-[#003F9B] dark:text-[#A8C7FA]"
            title={
              isSyncActive
                ? 'Sincronización en la nube activa'
                : 'Conectando con la nube...'
            }
            aria-label={isSyncActive ? 'Sincronizado en la nube' : 'Sin conexión a la nube'}
          >
            {isSyncActive ? (
              <Cloud className="w-4 h-4" />
            ) : (
              <CloudOff className="w-4 h-4 text-[#8F9193]" />
            )}
          </span>

          {/* Dark / Light Mode Switch */}
          <button
            onClick={onToggleDarkMode}
            className="p-2 text-[#5C5E60] hover:text-[#141313] dark:text-[#A9ABAE] dark:hover:text-[#FFFAF8] rounded-lg hover:bg-[#F5F7FB] dark:hover:bg-[#1B1A20] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E47DF]/40"
            aria-label="Alternar tema claro y oscuro"
            title={isDarkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Logout Button */}
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#5C5E60] hover:text-[#D91B66] dark:text-[#A9ABAE] dark:hover:text-[#FFFAF8] rounded-lg border border-[#8F9193]/25 dark:border-[#8F9193]/25 bg-[#FFFAF8] dark:bg-[#1B1A20] hover:border-[#FF3282]/35 dark:hover:border-[#FF3282]/50 hover:bg-[#FF3282]/[0.06] dark:hover:bg-[#FF3282]/20 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E47DF]/40"
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Salir</span>
          </button>

          {/* User Profile & Account Switcher (switcher visible only for primary admin) */}
          <div className="relative" ref={menuRef}>
            {canSwitchAccounts ? (
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2.5 p-1.5 pl-2.5 rounded-lg border border-[#8F9193]/25 dark:border-[#8F9193]/25 bg-[#FFFAF8] dark:bg-[#1B1A20] hover:bg-[#F5F7FB] dark:hover:bg-[#222128] text-left transition-colors cursor-pointer"
                aria-label="Cambiar cuenta"
              >
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-semibold text-[#141313] dark:text-[#FFFAF8] leading-tight whitespace-nowrap">
                    {currentUser.name}
                  </p>
                  <div className="flex items-center justify-end gap-1 mt-0.5">
                    <span
                      className={`text-[11px] font-medium truncate max-w-[140px] ${
                        getAreaStyle(currentUser.area).labelClass
                      }`}
                    >
                      {currentUser.area}
                    </span>
                    {currentUser.role === 'admin' && (
                      <Shield className="w-3 h-3 text-[#5E47DF] dark:text-[#FF3282] inline shrink-0" />
                    )}
                  </div>
                </div>
                <div
                  className={`w-7 h-7 rounded-full border text-[11px] font-bold flex items-center justify-center shrink-0 ${
                    getAreaStyle(currentUser.area).avatarClass
                  }`}
                >
                  {getInitials(currentUser.name)}
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[#8F9193]" />
              </button>
            ) : (
              <div className="flex items-center gap-2.5 p-1.5 pl-2.5 rounded-lg border border-[#8F9193]/25 dark:border-[#8F9193]/25 bg-[#FFFAF8] dark:bg-[#1B1A20] text-left">
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-semibold text-[#141313] dark:text-[#FFFAF8] leading-tight whitespace-nowrap">
                    {currentUser.name}
                  </p>
                  <div className="flex items-center justify-end gap-1 mt-0.5">
                    {currentUser.legajo && (
                      <span className="text-[11px] font-mono tabular-nums text-[#5C5E60] dark:text-[#A9ABAE]">
                        {currentUser.legajo}
                      </span>
                    )}
                    {currentUser.role === 'admin' && (
                      <Shield className="w-3 h-3 text-[#5E47DF] dark:text-[#FF3282] inline shrink-0" />
                    )}
                  </div>
                </div>
                <div
                  className={`w-7 h-7 rounded-full border text-[11px] font-bold flex items-center justify-center shrink-0 ${
                    getAreaStyle(currentUser.area).avatarClass
                  }`}
                >
                  {getInitials(currentUser.name)}
                </div>
              </div>
            )}

            {/* Dropdown Menu (Primary Admin only) */}
            {canSwitchAccounts && showUserMenu && (
              <div className="absolute right-0 mt-2 w-80 rounded-xl bg-[#FFFAF8] dark:bg-[#1B1A20]/95 dark:backdrop-blur-md border border-[#8F9193]/25 dark:border-[#8F9193]/28 shadow-xl dark:shadow-[0_22px_50px_-14px_rgba(0,0,0,0.85)] py-2 z-50 text-xs max-h-[80vh] overflow-y-auto">
                <div className="px-3.5 py-2.5 border-b border-[#8F9193]/20 dark:border-[#8F9193]/22">
                  <p className="font-semibold text-[#141313] dark:text-[#FFFAF8]">
                    Cambiar cuenta ({allUsers.length} integrantes)
                  </p>
                  <p className="text-[11px] text-[#5C5E60] dark:text-[#A9ABAE]">
                    Solo visible para el administrador principal
                  </p>
                </div>

                <div className="divide-y divide-[#8F9193]/15 dark:divide-[#8F9193]/15">
                  {areas.map((areaName) => {
                    const areaMembers = allUsers.filter((u) => u.area === areaName);
                    if (areaMembers.length === 0) return null;
                    const areaStyle = getAreaStyle(areaName);

                    return (
                      <div key={areaName} className="py-1.5">
                        <div className="px-3.5 py-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-500 dark:text-[#A9ABAE]">
                          <span className={`w-1.5 h-1.5 rounded-full ${areaStyle.dotClass}`} />
                          <span>{areaName}</span>
                        </div>
                        {areaMembers.map((u) => (
                          <button
                            key={u.id}
                            onClick={() => {
                              onSelectUser(u);
                              setShowUserMenu(false);
                            }}
                            className="w-full flex items-center justify-between px-3.5 py-2 hover:bg-[#F5F7FB] dark:hover:bg-[#5E47DF]/15 transition-colors cursor-pointer text-left"
                          >
                            <div className="flex items-center gap-2.5 truncate">
                              <div
                                className={`w-6 h-6 rounded-full border text-[10px] font-bold flex items-center justify-center shrink-0 ${areaStyle.avatarClass}`}
                              >
                                {getInitials(u.name)}
                              </div>
                              <div className="truncate">
                                <p className="font-medium text-[#141313] dark:text-[#FFFAF8] truncate">
                                  {u.name}
                                </p>
                                {u.legajo && (
                                  <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-[#A9ABAE] truncate">
                                    {u.legajo}
                                  </p>
                                )}
                              </div>
                            </div>
                            {u.id === currentUser.id && (
                              <Check className="w-4 h-4 text-[#003F9B] dark:text-[#FF3282] shrink-0 ml-2" />
                            )}
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile nav tabs bar (unified Spanish labels & Wohrx underline indicator) */}
      <div className="md:hidden flex items-center justify-around border-t border-[#8F9193]/20 dark:border-[#8F9193]/22 bg-[#FFFAF8] dark:bg-[#141313]/95 dark:backdrop-blur-md text-xs">
        {(
          [
            ['tracker', 'Tiempo'],
            ['timesheets', 'Planillas'],
            ['reports', 'Informes'],
            ['projects', 'Proyectos'],
          ] as const
        ).map(([tab, label]) => {
          const isActive = currentTab === tab;
          return (
            <button
              key={tab}
              onClick={() => onSelectTab(tab)}
              className={`relative py-2.5 px-3 font-medium whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#003F9B] dark:text-[#FFFAF8] font-bold'
                  : 'text-[#5C5E60] dark:text-[#A9ABAE]'
              }`}
            >
              <span>{label}</span>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 bottom-0 h-[2px] rounded-t-full bg-[#003F9B] dark:bg-[#FF3282]"
                />
              )}
            </button>
          );
        })}
      </div>
    </header>
  );
};
