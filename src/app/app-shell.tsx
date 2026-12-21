import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import {
  CalendarDays,
  ChevronDown,
  ClipboardList,
  FileText,
  Library,
  Link2,
  LogOut,
  Receipt,
  Search,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Kbd,
} from 'rgf-ds';
import { useAuth } from '@/features/auth/auth-context';
import { HealthBadge } from '@/features/health/health-badge';
import { RayaMark } from '@/components/raya-mark';

/**
 * Raya's own shell, not the design system's `Sidebar`.
 *
 * The design system's layout is a general-purpose one: it reads as a template, and Raya is a tool
 * somebody opens every Monday to pay people. The chrome here is deliberately quiet and dense —
 * small type, one accent, no card borders around the navigation — so the week's numbers are the
 * only thing on the screen with any weight.
 */

const PRIMARY = [
  { to: '/buscar', label: 'Buscar', icon: Search },
  { to: '/asistencia', label: 'Asistencia', icon: ClipboardList },
  { to: '/gastos', label: 'Gastos', icon: Receipt },
  { to: '/resumen', label: 'Resumen', icon: FileText },
] as const;

const ADMIN = [
  { to: '/semanas', label: 'Semanas', icon: CalendarDays },
  { to: '/catalogos', label: 'Catálogos', icon: Library },
  { to: '/links', label: 'Links', icon: Link2 },
] as const;

const ALL = [...PRIMARY, ...ADMIN];

function NavItem({ to, label, icon: Icon }: (typeof ALL)[number]) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        [
          'flex h-7 items-center gap-2 rounded-md px-2 text-[0.8rem] transition-colors',
          isActive
            ? 'bg-accent font-medium text-accent-foreground'
            : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
        ].join(' ')
      }
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="truncate">{label}</span>
    </NavLink>
  );
}

export function AppShell() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleSignOut = async () => {
    await signOut();
    void navigate('/entrar', { replace: true });
  };

  // The search row shows ⌘K, so ⌘K has to work. A hint that lies is worse than no hint.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        void navigate('/buscar');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  /// The longest matching path wins, so /personas/:id does not light up /buscar by accident.
  const current = ALL.filter((item) => pathname.startsWith(item.to)).sort(
    (a, b) => b.to.length - a.to.length,
  )[0];

  return (
    <div className="flex h-dvh overflow-hidden bg-white">
      <aside className="hidden w-[18rem] shrink-0 flex-col bg-[#FBFBFB] border border-r border-[#EEEFF1] md:flex">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className="flex h-12 items-center gap-2 px-3 text-left transition-colors hover:bg-accent/60"
              />
            }
          >
            <RayaMark size={20} className="shrink-0 rounded-[0.25rem]" />
            <span className="truncate text-[0.85rem] font-medium">Raya</span>
            <ChevronDown aria-hidden className="ml-auto size-3.5 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            {session?.user.email ? (
              <div className="truncate px-2 py-1.5 text-xs text-muted-foreground">
                {session.user.email}
              </div>
            ) : null}
            <DropdownMenuItem onClick={() => void handleSignOut()}>
              <LogOut aria-hidden />
              Salir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="px-2 pb-2">
          <button
            type="button"
            onClick={() => void navigate('/buscar')}
            className="flex h-8 w-full items-center gap-2 rounded-lg border border-input bg-field px-2 text-[0.8rem] text-muted-foreground shadow-xs transition-colors hover:text-foreground"
          >
            <Search aria-hidden className="size-4 shrink-0" />
            <span>Buscar</span>
            <Kbd className="ml-auto">⌘K</Kbd>
          </button>
        </div>

        <nav className="flex flex-col gap-0.5 px-2" aria-label="Principal">
          {PRIMARY.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
        </nav>

        <div className="px-3 pt-5 pb-1 text-[0.7rem] font-medium text-muted-foreground">
          Administración
        </div>
        <nav className="flex flex-col gap-0.5 px-2" aria-label="Administración">
          {ADMIN.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
        </nav>

        <div className="mt-auto border-t border-border p-3">
          <HealthBadge />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
          {current ? (
            <span className="text-[0.8rem] font-medium text-muted-foreground">{current.label}</span>
          ) : null}
        </header>
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
