import type { ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { LocaleProvider, ThemeProvider, Toaster, TooltipProvider } from 'rgf-ds';
import { AuthProvider } from '@/features/auth/auth-context';
import { queryClient } from './query-client';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light">
        <LocaleProvider locale="es">
          <TooltipProvider>
            <AuthProvider>
              {children}
              <Toaster />
            </AuthProvider>
          </TooltipProvider>
        </LocaleProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
