import { NavLink, Outlet, useNavigate } from 'react-router';
import { CalendarDays, ClipboardList, Link2, Receipt, Search, FileText, LogOut, Library } from 'lucide-react';
import {
  Button,
  Separator,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from 'rgf-ds';
import { useAuth } from '@/features/auth/auth-context';
import { HealthBadge } from '@/features/health/health-badge';
import { t } from '@/i18n';

const NAV_ITEMS = [
  { to: '/buscar', labelKey: 'nav.search', icon: Search },
  { to: '/asistencia', labelKey: 'nav.attendance', icon: ClipboardList },
  { to: '/gastos', labelKey: 'nav.expenses', icon: Receipt },
  { to: '/resumen', labelKey: 'nav.summary', icon: FileText },
  { to: '/semanas', labelKey: 'nav.weeks', icon: CalendarDays },
  { to: '/links', labelKey: 'nav.links', icon: Link2 },
  { to: '/catalogos', labelKey: 'nav.catalog', icon: Library },
] as const;

export function AppShell() {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    void navigate('/entrar', { replace: true });
  };

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader className="px-4 py-3">
          <span className="text-lg font-semibold">{t('app.name')}</span>
          <span className="text-xs text-muted-foreground">{t('app.tagline')}</span>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {NAV_ITEMS.map(({ to, labelKey, icon: Icon }) => (
                  <SidebarMenuItem key={to}>
                    <NavLink to={to}>
                      {({ isActive }) => (
                        <SidebarMenuButton isActive={isActive} render={<span />}>
                          <Icon aria-hidden />
                          <span>{t(labelKey)}</span>
                        </SidebarMenuButton>
                      )}
                    </NavLink>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="p-3">
          <Button variant="ghost" size="sm" onClick={() => void handleSignOut()}>
            <LogOut aria-hidden />
            {t('auth.signOut')}
          </Button>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <header className="flex h-14 items-center gap-3 border-b px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-6" />
          <div className="ml-auto">
            <HealthBadge />
          </div>
        </header>
        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
