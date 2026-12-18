import { Link } from 'react-router';
import { Button, Empty, EmptyDescription, EmptyHeader, EmptyTitle } from 'rgf-ds';
import { t } from '@/i18n';

export function NotFoundPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <Empty>
        <EmptyHeader>
          <EmptyTitle role="heading" aria-level={1}>
            {t('errors.notFound')}
          </EmptyTitle>
          <EmptyDescription>
            <Button render={<Link to="/" />} variant="outline">
              {t('errors.backHome')}
            </Button>
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </main>
  );
}
