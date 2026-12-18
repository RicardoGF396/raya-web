import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from 'rgf-ds';
import { t } from '@/i18n';

/** Stands in for the screens that arrive in sprints 2 to 6. */
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle role="heading" aria-level={1}>
          {title}
        </EmptyTitle>
        <EmptyDescription>
          {t('empty.comingSoon')} {t('empty.comingSoonDetail')}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
