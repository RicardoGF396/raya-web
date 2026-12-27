import { useSearchParams } from 'react-router';
import { mondayOf } from '@/lib/week';
import { useWeekSummaries, type WeekSummary } from './use-weeks';

/**
 * The week a list shows: the one asked for, else this week if it is open already, else the most
 * recent. Pure, so a screen fetched ahead of time picks the same week the screen will.
 */
export function pickWeek(
  weeks: readonly WeekSummary[] | undefined,
  requested: string | null,
  thisMonday: string = mondayOf(),
): WeekSummary | null {
  return (
    weeks?.find((summary) => summary.week.id === requested) ??
    weeks?.find((summary) => summary.week.startsOn === thisMonday) ??
    weeks?.[0] ??
    null
  );
}

/// The selected week, kept in the address (`?semana=`) so a link or a reload lands on the same one.
export function useSelectedWeek() {
  const [params, setParams] = useSearchParams();
  const { data: weeks, isPending } = useWeekSummaries();
  const selected = pickWeek(weeks, params.get('semana'));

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
