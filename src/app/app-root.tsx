import { RouterProvider } from 'react-router';
import { StageBanner } from '@/features/health/stage-banner';
import { Providers } from './providers';
import { router } from './router';

export function AppRoot() {
  return (
    <Providers>
      <RouterProvider router={router} />
      <StageBanner />
    </Providers>
  );
}
