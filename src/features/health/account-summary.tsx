import { At, ShieldCheck, ShieldWarning } from '@phosphor-icons/react';
import { Spinner } from 'rgf-ds';
import { useHealth } from './use-health';

interface AccountSummaryProps {
  /** From the session, so the address shows even while the API is still answering. */
  fallbackEmail?: string;
}

/**
 * Who is signed in and whether the API is answering, as two rows of the account menu.
 *
 * Both facts come from the same request: the health endpoint answers with the user it recognised,
 * so an address here is not just what the browser remembers — it is proof the token still works at
 * the other end. That is why they sit together rather than in two corners of the screen.
 */
export function AccountSummary({ fallbackEmail }: AccountSummaryProps) {
  const { data, isPending, isError } = useHealth();
  const reachable = !isError && data?.status === 'ok';
  const email = data?.user?.email ?? fallbackEmail;

  return (
    <div className="flex flex-col gap-0.5 px-1.5 py-1">
      <div className="flex items-center gap-2 rounded-md px-1.5 py-1">
        <At aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate text-[0.8rem]" title={email}>
          {email ?? 'Sin identificar'}
        </span>
      </div>

      <div className="flex items-center gap-2 rounded-md px-1.5 py-1">
        {isPending ? (
          <>
            <Spinner aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="text-[0.8rem] text-muted-foreground">Comprobando la API…</span>
          </>
        ) : reachable ? (
          <>
            <ShieldCheck aria-hidden className="size-3.5 shrink-0 text-success" />
            <span className="text-[0.8rem] text-muted-foreground">La API responde</span>
            <span aria-hidden className="ml-auto size-1.5 rounded-full bg-success" />
          </>
        ) : (
          <>
            <ShieldWarning aria-hidden className="size-3.5 shrink-0 text-destructive" />
            <span className="text-[0.8rem] text-destructive">La API no responde</span>
            <span aria-hidden className="ml-auto size-1.5 rounded-full bg-destructive" />
          </>
        )}
      </div>
    </div>
  );
}
