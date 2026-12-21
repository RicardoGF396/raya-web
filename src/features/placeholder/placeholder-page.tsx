import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from 'rgf-ds';

/** Stands in for the screens that arrive in sprints 2 to 6. */
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle role="heading" aria-level={1}>
          {title}
        </EmptyTitle>
        <EmptyDescription>
          {'Esta pantalla llega en un sprint posterior.'} {'Por ahora el menú y la sesión ya funcionan.'}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
