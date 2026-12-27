import { useEffect } from 'react';
import { StatusPill } from '@/components/status-pill';
import { useHealth } from './use-health';

const LABEL = { staging: 'Ambiente de pruebas', development: 'Ambiente local' } as const;
const PREFIX = { staging: '[Pruebas] ', development: '[Local] ' } as const;

/**
 * Says, on every screen, that the data is not the real payroll: the API reports which database it
 * serves (RAYA_ENV), so the banner follows the data, not how the web was built. Production shows
 * nothing. The tab's title says it too, so two tabs side by side cannot be told apart by mistake.
 */
export function StageBanner() {
  const { data } = useHealth();
  const stage = data?.stage;
  const flagged = stage === 'staging' || stage === 'development' ? stage : null;

  useEffect(() => {
    if (!flagged) return;
    const prefix = PREFIX[flagged];
    const mark = () => {
      if (!document.title.startsWith(prefix)) document.title = prefix + document.title;
    };
    mark();
    // Screens set their own titles; the prefix goes back on each time.
    const observer = new MutationObserver(mark);
    const title = document.querySelector('title');
    if (title) observer.observe(title, { childList: true });
    return () => observer.disconnect();
  }, [flagged]);

  if (!flagged) return null;
  return (
    <div
      role="status"
      className="pointer-events-none fixed top-2 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-card shadow-sm ring-1 ring-warning/60"
    >
      <StatusPill tone="warning" className="px-3 text-[0.8rem]">
        {LABEL[flagged]} · los datos no son reales
      </StatusPill>
    </div>
  );
}
