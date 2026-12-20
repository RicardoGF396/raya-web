import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ConfigErrorScreen } from '@/app/config-error-screen';

describe('ConfigErrorScreen', () => {
  it('names every missing variable instead of showing a blank page', () => {
    render(
      <ConfigErrorScreen
        issues={['VITE_SUPABASE_URL: Invalid url', 'VITE_SUPABASE_PUBLISHABLE_KEY: Too small']}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Falta configurar Raya' })).toBeInTheDocument();
    expect(screen.getByText('VITE_SUPABASE_URL: Invalid url')).toBeInTheDocument();
    expect(screen.getByText('VITE_SUPABASE_PUBLISHABLE_KEY: Too small')).toBeInTheDocument();
  });
});
