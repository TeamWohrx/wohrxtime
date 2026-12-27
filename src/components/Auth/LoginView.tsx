import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  UserCheck,
  AlertCircle,
  Moon,
  Sun,
  Loader2,
} from 'lucide-react';
import { WohrxLogo } from '../WohrxBrandLogo';
import loginVisual from '../../assets/images/wohrxtime_login_visual_1798332976490.jpg';

const REMEMBERED_LEGAJO_KEY = 'wohrxtime_remembered_legajo';

interface LoginViewProps {
  onLogin: (legajo: string, password: string) => Promise<void>;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  isBootstrapping: boolean;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onLogin,
  isDarkMode,
  onToggleDarkMode,
  isBootstrapping,
}) => {
  const [legajo, setLegajo] = useState(() => {
    try {
      return localStorage.getItem(REMEMBERED_LEGAJO_KEY) || '';
    } catch {
      return '';
    }
  });
  const [rememberLegajo, setRememberLegajo] = useState(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBERED_LEGAJO_KEY));
    } catch {
      return false;
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const legajoInputRef = useRef<HTMLInputElement>(null);

  // Only focus automatically on desktop so mobile users don't get the keyboard covering the screen
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches) {
      legajoInputRef.current?.focus();
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedLegajo = legajo.trim();
    if (!trimmedLegajo || !password) {
      setError('Ingresá tu legajo o usuario y tu contraseña.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onLogin(trimmedLegajo, password);
      try {
        if (rememberLegajo) {
          localStorage.setItem(REMEMBERED_LEGAJO_KEY, trimmedLegajo);
        } else {
          localStorage.removeItem(REMEMBERED_LEGAJO_KEY);
        }
      } catch {
        // Ignore storage restrictions
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudo iniciar sesión. Verificá tus datos.';
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] lg:min-h-screen lg:h-screen lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 bg-[#141313] lg:bg-[#FFFAF8] lg:dark:bg-[#141313] text-[#141313] dark:text-[#FFFAF8] transition-colors relative overflow-hidden">
      {/* Wohrx brand triad accent bar */}
      <div className="h-1 bg-gradient-to-r from-[#003F9B] via-[#5E47DF] to-[#FF3282] w-full absolute top-0 left-0 z-20" />

      {/* Mobile & Tablet ONLY: Blurred full-bleed image background anchored strictly in Wohrx palette */}
      <div
        className="lg:hidden absolute inset-0 bg-gradient-to-br from-[#003F9B] via-[#5E47DF] to-[#141313] overflow-hidden"
        aria-hidden="true"
      >
        {!imageFailed && (
          <img
            src={loginVisual}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover object-center blur-md scale-110"
          />
        )}
        <div className="absolute inset-0 bg-[#003F9B]/22 mix-blend-multiply" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#141313]/68 via-[#141313]/30 to-[#141313]/82" />
      </div>

      {/* LEFT: Desktop ONLY editorial visual column grounded strictly in Wohrx color tokens */}
      <div className="hidden lg:flex relative lg:col-span-7 lg:h-full bg-gradient-to-br from-[#003F9B] via-[#5E47DF] to-[#141313] flex-col justify-between p-10 xl:p-12 text-[#FFFAF8] overflow-hidden">
        {!imageFailed && (
          <>
            <img
              src={loginVisual}
              alt="Espacio de trabajo colaborativo de Wohrxtime"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div
              className="absolute inset-0 bg-[#003F9B]/22 mix-blend-multiply"
              aria-hidden="true"
            />
          </>
        )}

        {/* Top scrim (Wohrx Black) for crisp logo legibility over bright window */}
        <div
          className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#141313]/80 via-[#141313]/40 to-transparent"
          aria-hidden="true"
        />

        {/* Bottom scrim (Wohrx Black + subtle Blue/Purple gradient) */}
        <div
          className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-[#141313]/95 via-[#141313]/60 to-transparent"
          aria-hidden="true"
        />
        <div
          className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-tr from-[#003F9B]/35 via-[#5E47DF]/18 to-transparent pointer-events-none"
          aria-hidden="true"
        />

        {/* Brand Lockup — scaled for editorial presence on desktop */}
        <div className="relative z-10 pt-1">
          <WohrxLogo variant="white" showSubtitle size="lg" />
        </div>

        {/* Bottom concise editorial description */}
        <div className="relative z-10 max-w-lg space-y-3">
          <div className="flex items-center gap-2.5 text-xs font-medium tracking-wide text-[#FFFAF8]/90">
            <span className="h-px w-6 bg-[#FF3282] shrink-0" aria-hidden="true" />
            <span>Portal interno de control horario</span>
          </div>
          <h2 className="text-3xl xl:text-[2.5rem] font-bold tracking-[-0.02em] leading-[1.12] text-balance text-[#FFFAF8]">
            Tu jornada, proyectos y equipo en un solo lugar
          </h2>
          <p className="text-[15px] leading-relaxed text-[#FFFAF8]/88 max-w-[46ch]">
            Registrá horas diarias y semanales por área, seguí el cumplimiento de metas y gestioná
            planillas e informes del equipo.
          </p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-3 border-t border-[#FFFAF8]/20 text-xs text-[#FFFAF8]/85">
            <span>Control diario</span>
            <span aria-hidden="true" className="text-[#FF3282] font-bold">·</span>
            <span>Metas semanales</span>
            <span aria-hidden="true" className="text-[#5E47DF] font-bold">·</span>
            <span>Planillas e informes</span>
          </div>
        </div>
      </div>

      {/* RIGHT: Full-height enterprise login column (floating card over blurred bg on mobile/tablet) */}
      <div className="relative z-10 min-h-[100dvh] lg:min-h-0 lg:col-span-5 lg:h-full lg:overflow-y-auto flex flex-col justify-between bg-transparent lg:bg-[#FFFAF8] lg:dark:bg-[#141313] lg:border-l border-[#8F9193]/25 dark:border-[#8F9193]/22 p-5 sm:p-8 lg:px-12 lg:py-8">
        {/* Top utility header */}
        <div className="flex items-center justify-between gap-4 pt-1">
          <div className="hidden lg:flex items-center gap-2 text-xs text-[#5C5E60] dark:text-[#A9ABAE]">
            <span className="font-semibold text-[#003F9B] dark:text-[#FFFAF8]">Wohrxtime</span>
            <span aria-hidden="true" className="text-[#8F9193] dark:text-[#FF3282]">·</span>
            <span>Acceso corporativo</span>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="ml-auto p-2 text-[#FFFAF8]/95 hover:text-[#FFFAF8] lg:text-[#5C5E60] lg:hover:text-[#141313] lg:dark:text-[#A9ABAE] lg:dark:hover:text-[#FFFAF8] rounded-lg hover:bg-[#FFFAF8]/15 lg:hover:bg-[#F5F7FB] lg:dark:hover:bg-[#1B1A20] border border-transparent hover:border-[#FFFAF8]/25 lg:hover:border-[#8F9193]/25 lg:dark:border-[#8F9193]/22 lg:dark:hover:border-[#5E47DF]/50 transition-colors cursor-pointer"
            aria-label="Alternar tema claro y oscuro"
            title={isDarkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          >
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        {/* Centered form container — translucent warm white / dark card on mobile & tablet */}
        <div className="w-full max-w-sm mx-auto my-4 lg:my-0 space-y-5 bg-[#FFFAF8]/92 dark:bg-[#1B1A20]/84 backdrop-blur-md border border-[#FFFAF8]/45 dark:border-[#8F9193]/28 rounded-2xl shadow-2xl dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] p-6 sm:p-8 lg:bg-transparent lg:dark:bg-transparent lg:backdrop-blur-none lg:border-0 lg:rounded-none lg:shadow-none lg:dark:shadow-none lg:p-0">
          {/* Mobile & Tablet ONLY: Wohrx identity logo left-aligned to match form axis */}
          <div className="flex lg:hidden items-center justify-start pb-1">
            <WohrxLogo variant={isDarkMode ? 'white' : 'blue'} showSubtitle size="md" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#141313] dark:text-[#FFFAF8]">
              Ingreso al sistema
            </h1>
            <p className="text-sm leading-relaxed text-[#5C5E60] dark:text-[#A9ABAE]">
              Ingresá con tus credenciales internas para continuar.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-legajo"
                className="block text-xs font-semibold text-[#141313] dark:text-[#FFFAF8]/90 mb-1.5"
              >
                Legajo o usuario
              </label>
              <div className="relative group">
                <UserCheck className="w-4 h-4 text-[#8F9193] dark:text-[#A9ABAE] group-focus-within:dark:text-[#B8A9FF] transition-colors absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={legajoInputRef}
                  id="login-legajo"
                  type="text"
                  autoComplete="username"
                  placeholder="Ej. WHX4817 o tu usuario"
                  value={legajo}
                  onChange={(e) => {
                    setLegajo(e.target.value);
                    if (error) setError(null);
                  }}
                  disabled={isSubmitting}
                  className="w-full pl-9 pr-3 py-2.5 text-sm font-sans tabular-nums tracking-[0.02em] bg-[#F5F7FB] dark:bg-[#1B1A20]/90 border border-[#8F9193]/35 dark:border-[#8F9193]/28 dark:hover:border-[#5E47DF]/55 rounded-lg text-[#141313] dark:text-[#FFFAF8] dark:shadow-[inset_0_1px_0_rgba(255,250,248,0.04)] placeholder:text-[#8F9193] focus:outline-none focus:ring-2 focus:ring-[#5E47DF]/25 dark:focus:ring-[#5E47DF]/35 focus:border-[#003F9B] dark:focus:border-[#5E47DF] transition-colors disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-[#141313] dark:text-[#FFFAF8]/90 mb-1.5"
              >
                Contraseña
              </label>
              <div className="relative group">
                <Lock className="w-4 h-4 text-[#8F9193] dark:text-[#A9ABAE] group-focus-within:dark:text-[#B8A9FF] transition-colors absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Tu contraseña"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  disabled={isSubmitting}
                  className="w-full pl-9 pr-10 py-2.5 text-sm bg-[#F5F7FB] dark:bg-[#1B1A20]/90 border border-[#8F9193]/35 dark:border-[#8F9193]/28 dark:hover:border-[#5E47DF]/55 rounded-lg text-[#141313] dark:text-[#FFFAF8] dark:shadow-[inset_0_1px_0_rgba(255,250,248,0.04)] placeholder:text-[#8F9193] focus:outline-none focus:ring-2 focus:ring-[#5E47DF]/25 dark:focus:ring-[#5E47DF]/35 focus:border-[#003F9B] dark:focus:border-[#5E47DF] transition-colors disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#8F9193] dark:text-[#A9ABAE] hover:text-[#141313] dark:hover:text-[#FFFAF8] transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Custom cross-browser checkbox anchored in Wohrx Blue & Gray */}
            <label className="inline-flex items-center gap-2.5 text-xs text-[#5C5E60] dark:text-[#A9ABAE] select-none cursor-pointer group">
              <input
                type="checkbox"
                checked={rememberLegajo}
                onChange={(e) => setRememberLegajo(e.target.checked)}
                className="sr-only peer"
              />
              <span
                aria-hidden="true"
                className="w-4 h-4 rounded border border-[#8F9193]/60 dark:border-[#8F9193]/45 dark:group-hover:border-[#5E47DF]/70 bg-[#F5F7FB] dark:bg-[#1B1A20] flex items-center justify-center transition-colors peer-checked:bg-[#003F9B] peer-checked:border-[#003F9B] dark:peer-checked:bg-[#5E47DF] dark:peer-checked:border-[#5E47DF] peer-focus-visible:ring-2 peer-focus-visible:ring-[#5E47DF]/40 peer-focus-visible:ring-offset-1 peer-focus-visible:ring-offset-[#FFFAF8] dark:peer-focus-visible:ring-offset-[#141313]"
              >
                {rememberLegajo && <Check className="w-3 h-3 text-[#FFFAF8] stroke-[3]" />}
              </span>
              <span className="group-hover:text-[#141313] dark:group-hover:text-[#FFFAF8] transition-colors">
                Recordar mi legajo o usuario
              </span>
            </label>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 rounded-lg bg-red-50 dark:bg-[#FF3282]/15 border border-red-200 dark:border-[#FF3282]/45 text-xs text-red-700 dark:text-[#FFFAF8]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 dark:text-[#FF3282]" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || isBootstrapping}
              className="group w-full py-2.5 px-4 text-sm font-bold text-[#FFFAF8] bg-gradient-to-r from-[#003F9B] via-[#5E47DF] to-[#FF3282] hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E47DF]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFAF8] dark:focus-visible:ring-offset-[#141313] disabled:opacity-60 disabled:cursor-not-allowed rounded-lg shadow-sm dark:shadow-[0_10px_28px_-10px_rgba(94,71,223,0.55)] transition-all cursor-pointer active:scale-[0.99] flex items-center justify-center gap-2"
            >
              {isSubmitting || isBootstrapping ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isBootstrapping ? 'Preparando acceso...' : 'Verificando...'}</span>
                </>
              ) : (
                <>
                  <span>Ingresar</span>
                  <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </>
              )}
            </button>
          </form>

          <p className="text-xs text-[#5C5E60] dark:text-[#A9ABAE] pt-4 border-t border-[#8F9193]/25 dark:border-[#8F9193]/22 leading-relaxed">
            Si olvidaste tu contraseña, solicitá un restablecimiento al administrador o al área de
            RRHH y Operaciones.
          </p>
        </div>

        {/* Institutional Footer */}
        <footer className="flex items-center justify-between gap-2 text-xs text-[#FFFAF8]/90 lg:text-[#5C5E60] lg:dark:text-[#A9ABAE]">
          <span>© {new Date().getFullYear()} Wohrx</span>
          <span>Uso interno</span>
        </footer>
      </div>
    </div>
  );
};
