import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import {
  CalendarDays,
  ChevronDown,
  ClipboardList,
  FileText,
  Building2,
  ChevronRight,
  HardHat,
  Users,
  Link2,
  LogOut,
  Receipt,
  Search,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Kbd,
} from 'rgf-ds';
import { useAuth } from '@/features/auth/auth-context';
import { AccountSummary } from '@/features/health/account-summary';
import { RayaMark } from '@/components/raya-mark';
import { SearchPalette } from '@/features/people/search-palette';
import { RecordIcon } from '@/components/record-icon';

const PRIMARY = [
  { to: '/asistencia', label: 'Asistencia', icon: ClipboardList },
  { to: '/gastos', label: 'Gastos', icon: Receipt },
  { to: '/resumen', label: 'Resumen', icon: FileText },
] as const;

const ADMIN = [
  { to: '/semanas', label: 'Semanas', icon: CalendarDays },
  { to: '/links', label: 'Links', icon: Link2 },
] as const;

const RECORDS = [
  { to: '/obras', label: 'Obras', icon: Building2 },
  { to: '/residentes', label: 'Residentes', icon: HardHat },
  { to: '/trabajadores', label: 'Trabajadores', icon: Users },
] as const;

const ALL = [...PRIMARY, ...RECORDS, ...ADMIN];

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
      <ChevronRight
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

function RecordItem({ to, label, icon }: (typeof RECORDS)[number]) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        [
          'flex h-7.5 items-center gap-2 rounded-md px-2 text-[0.95rem] transition-colors',
          isActive
            ? 'bg-[#F1F1F1] font-medium text-slate-900'
            : 'text-slate-900 hover:bg-accent/60',
        ].join(' ')
      }
    >
      <RecordIcon icon={icon} />
      <span className="truncate">{label}</span>
    </NavLink>
  );
}

function NavItem({ to, label, icon: Icon }: (typeof ALL)[number]) {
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
      {({ isActive }) => (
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
      )}
    </NavLink>
  );
}

export function AppShell() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [searchOpen, setSearchOpen] = useState(false);
  const [recordsOpen, setRecordsOpen] = useState(true);
  const [adminOpen, setAdminOpen] = useState(true);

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
            <RayaMark size={20} variant="raised" />
            <span className="truncate text-[0.85rem] font-medium">Raya</span>
            <ChevronDown aria-hidden className="ml-auto size-3.5 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <AccountSummary fallbackEmail={session?.user.email} />
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void handleSignOut()}>
              <LogOut aria-hidden />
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

        <SectionHeader
          label="Registros"
          open={recordsOpen}
          onToggle={() => setRecordsOpen((isOpen) => !isOpen)}
        />
        {recordsOpen ? (
          <nav className="flex flex-col gap-0.5 px-2" aria-label="Registros">
            {RECORDS.map((item) => (
              <RecordItem key={item.to} {...item} />
            ))}
          </nav>
        ) : null}

        <SectionHeader
          label="Administración"
          open={adminOpen}
          onToggle={() => setAdminOpen((isOpen) => !isOpen)}
        />
        {adminOpen ? (
        <nav className="flex flex-col gap-0.5 px-2" aria-label="Administración">
          {ADMIN.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
        </nav>
        ) : null}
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

      <SearchPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
