import { Outlet, useNavigate } from 'react-router';
import { LogOut } from 'lucide-react';
import { Button } from 'rgf-ds';
import { useAuth } from '@/features/auth/auth-context';

export function AppShell() {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    void navigate('/entrar', { replace: true });
  };

  return (
    <div>
      <Outlet />
      <Button variant="ghost" size="sm" onClick={() => void handleSignOut()}>
        <LogOut aria-hidden />Salir</Button>
    </div>
  );
}
