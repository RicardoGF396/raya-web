import { useSearchParams } from 'react-router';
import { mondayOf } from '@/lib/week';
import { useWeekSummaries, type WeekSummary } from './use-weeks';

/**
 * The week a list shows, kept in the address (`?semana=`) so a link or a reload lands on the same
 * one. Without it, this week if it is open already, else the most recent.
 */
export function useSelectedWeek() {
  const [params, setParams] = useSearchParams();
  const { data: weeks, isPending } = useWeekSummaries();
  const thisMonday = mondayOf();

  const requested = params.get('semana');
  const selected: WeekSummary | null =
    weeks?.find((summary) => summary.week.id === requested) ??
    weeks?.find((summary) => summary.week.startsOn === thisMonday) ??
    weeks?.[0] ??
    null;

  const select = (weekId: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set('semana', weekId);
        return next;
      },
      { replace: true },
    );

  return { weeks: weeks ?? [], selected, select, isPending };
}
