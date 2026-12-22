import { Link } from 'react-router';
import { Button, Empty, EmptyDescription, EmptyHeader, EmptyTitle } from 'rgf-ds';

export function NotFoundPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <Empty>
        <EmptyHeader>
          <EmptyTitle role="heading" aria-level={1}>
            No encontramos esta página.
          </EmptyTitle>
          <EmptyDescription>
            <Button render={<Link to="/" />} variant="outline">
              Volver al inicio
            </Button>
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </main>
  );
}
