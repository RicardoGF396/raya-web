import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import {
  Buildings,
  CalendarDots,
  CaretDown,
  CaretRight,
  ClipboardText,
  FileText,
  Handshake,
  HardHat,
  LinkSimple,
  MagnifyingGlass,
  Receipt,
  SignOut,
  Users,
} from '@phosphor-icons/react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Kbd,
} from 'rgf-ds';
import { PlanUsage } from '@/features/usage/plan-usage';
import { useAuth } from '@/features/auth/auth-context';
import { AccountSummary } from '@/features/health/account-summary';
import { RayaMark } from '@/components/raya-mark';
import { SearchPalette } from '@/features/people/search-palette';
import { RecordIcon } from '@/components/record-icon';

const PRIMARY = [
  { to: '/asistencia', label: 'Asistencia', icon: ClipboardText },
  { to: '/gastos', label: 'Gastos', icon: Receipt },
  { to: '/acuerdos', label: 'Acuerdos', icon: Handshake },
  { to: '/resumen', label: 'Resumen', icon: FileText },
] as const;

const ADMIN = [
  { to: '/semanas', label: 'Semanas', icon: CalendarDots },
  { to: '/links', label: 'Links', icon: LinkSimple },
] as const;

const RECORDS = [
  { to: '/obras', label: 'Obras', icon: Buildings },
  { to: '/residentes', label: 'Residentes', icon: HardHat },
  { to: '/trabajadores', label: 'Trabajadores', icon: Users },
] as const;

const ALL = [...PRIMARY, ...RECORDS, ...ADMIN];

// Records wear the brand tile, everything else the plain glyph. The sidebar and the topbar read
// this same set, so an entry cannot end up with one treatment in one place and another elsewhere.
const RECORD_PATHS: ReadonlySet<string> = new Set(RECORDS.map((item) => item.to));

function SectionHeader({
  label,
  open,
  onToggle,
}: {
  label: string;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="group mt-5 mb-1 flex items-center gap-1 px-3 text-[0.7rem] font-medium text-muted-foreground transition-colors hover:text-foreground"
    >
      <CaretRight
        aria-hidden
        className={[
          'size-3 shrink-0 transition-transform duration-150',
          open ? 'rotate-90' : '',
        ].join(' ')}
      />
      {label}
    </button>
  );
}

function NavItem({
  to,
  label,
  icon: Icon,
  tile = false,
}: (typeof ALL)[number] & { tile?: boolean }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        [
          'group flex h-7.5 items-center gap-2 rounded-md px-2 text-[0.95rem] transition-colors',
          isActive
            ? 'bg-[#F1F1F1] font-medium text-slate-900'
            : 'text-slate-900 hover:bg-accent/60 hover:text-foreground',
        ].join(' ')
      }
    >
      {({ isActive }) =>
        tile ? (
          <>
            <RecordIcon icon={Icon} />
            <span className="truncate">{label}</span>
          </>
        ) : (
          <>
            <Icon
              aria-hidden
              className={[
                'size-4 shrink-0 transition-colors',
                isActive ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground',
              ].join(' ')}
            />
            <span className="truncate">{label}</span>
          </>
        )
      }
    </NavLink>
  );
}

export function AppShell() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);
  const [recordsOpen, setRecordsOpen] = useState(true);

  const handleSignOut = async () => {
    await signOut();
    void navigate('/entrar', { replace: true });
  };

  // The search row shows ⌘K, so ⌘K has to work. A hint that lies is worse than no hint.
  // `/` opens it too, which is what the old search page answered to.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setSearchOpen((isOpen) => !isOpen);
        return;
      }

      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;

      // Never steal the key from somebody typing a slash into a field.
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;

      event.preventDefault();
      setSearchOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  /// The longest matching path wins, so /personas/:id does not light up another entry.
  const current = ALL.filter((item) => pathname.startsWith(item.to)).sort(
    (a, b) => b.to.length - a.to.length,
  )[0];

  return (
    <div className="flex h-dvh overflow-hidden bg-white">
      <aside className="hidden w-[18rem] shrink-0 flex-col overflow-y-auto bg-[#FFFFFF] border border-r md:flex">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className="flex h-12 items-center gap-2 px-3 text-left transition-colors hover:bg-accent/60"
              />
            }
          >
            <RayaMark size={20} variant="raised" />
            <span className="truncate text-[0.85rem] font-medium">Raya</span>
            <CaretDown aria-hidden className="ml-auto size-3.5 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <AccountSummary fallbackEmail={session?.user.email} />
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void handleSignOut()}>
              <SignOut aria-hidden />
              Salir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="px-2 pb-2 mb-2">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-8 w-full items-center gap-2 rounded-lg border border-input bg-field px-2 text-[0.8rem] text-muted-foreground shadow-xs transition-colors hover:text-foreground"
          >
            <MagnifyingGlass aria-hidden className="size-4 shrink-0" />
            <span>Buscar</span>
            <Kbd className="ml-auto">⌘K</Kbd>
          </button>
        </div>

        <nav className="flex flex-col gap-0.5 px-2" aria-label="Principal">
          {PRIMARY.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
        </nav>

        <SectionHeader
          label="Registros"
          open={recordsOpen}
          onToggle={() => setRecordsOpen((isOpen) => !isOpen)}
        />
        {recordsOpen ? (
          <nav className="flex flex-col gap-0.5 px-2" aria-label="Registros">
            {RECORDS.map((item) => (
              <NavItem key={item.to} {...item} tile />
            ))}
          </nav>
        ) : null}

        <div className="mt-5 mb-1 px-3 text-[0.7rem] font-medium text-muted-foreground">
          Administración
        </div>
        <nav className="flex flex-col gap-0.5 px-2" aria-label="Administración">
          {ADMIN.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
        </nav>

        <div className="mt-auto border-t border-border">
          <PlanUsage />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
          {current ? (
            <>
              {RECORD_PATHS.has(current.to) ? (
                <RecordIcon icon={current.icon} />
              ) : (
                <current.icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              )}
              <span className="text-[0.875rem] font-medium text-slate-900 truncate">
                {current.label}
              </span>
            </>
          ) : null}
        </header>
        {/* A flex column, so a page can claim the height it was given with `flex-1` — a loading
            or empty state centres in the screen instead of clinging to the top left. */}
        <main className="flex min-h-0 flex-1 flex-col overflow-auto bg-background">
          <Outlet />
        </main>
      </div>

      <SearchPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
