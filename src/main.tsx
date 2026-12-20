import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { envIssues } from './lib/env';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

const root = createRoot(container);

// Supabase and the API client read the configuration as they load, so an incomplete
// deployment must never get as far as importing them.
if (envIssues.length > 0) {
  void import('./app/config-error-screen').then(({ ConfigErrorScreen }) => {
    root.render(
      <StrictMode>
        <ConfigErrorScreen issues={envIssues} />
      </StrictMode>,
    );
  });
} else {
  void import('./app/app-root').then(({ AppRoot }) => {
    root.render(
      <StrictMode>
        <AppRoot />
      </StrictMode>,
    );
  });
}
