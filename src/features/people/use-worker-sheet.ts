import { useSearchParams } from 'react-router';

/**
 * The person drawer, wherever you are: `?ficha=<id>` on the current page opens it over that page.
 * In the URL, so a link opens it, the back button closes it, and the page behind keeps its place.
 */
export function useWorkerSheet() {
  const [params, setParams] = useSearchParams();
  const workerId = params.get('ficha');
  const open = (id: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('ficha', id);
      return next;
    });
  const close = () =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('ficha');
      return next;
    });
  return { workerId, open, close };
}
