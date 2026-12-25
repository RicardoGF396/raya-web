import type { WeekSummary } from './use-weeks';
import { WeekNavigator } from './week-navigator';

interface WeekPickerProps {
  weeks: WeekSummary[];
  selected: WeekSummary | null;
  onSelect: (weekId: string) => void;
}

/// The week of a list that only exists for weeks already open: expenses, agreements, reports.
export function WeekPicker({ weeks, selected, onSelect }: WeekPickerProps) {
  if (!selected) return null;
  return (
    <WeekNavigator
      monday={selected.week.startsOn}
      weeks={weeks}
      existingOnly
      onChange={(monday) => {
        const week = weeks.find((summary) => summary.week.startsOn === monday);
        if (week) onSelect(week.week.id);
      }}
    />
  );
}
