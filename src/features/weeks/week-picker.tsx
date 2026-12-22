import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from 'rgf-ds';
import { formatWeekRange } from '@/lib/format';
import type { WeekSummary } from './use-weeks';

interface WeekPickerProps {
  weeks: WeekSummary[];
  selected: WeekSummary | null;
  onSelect: (weekId: string) => void;
}

export function WeekPicker({ weeks, selected, onSelect }: WeekPickerProps) {
  const items = weeks.map((summary) => ({
    value: summary.week.id,
    label: formatWeekRange(summary.week.startsOn),
  }));
  return (
    <Select
      items={items}
      value={selected?.week.id ?? null}
      onValueChange={(value) => value && onSelect(String(value))}
    >
      <SelectTrigger aria-label="Semana" className="min-w-64">
        <SelectValue placeholder="Elige una semana" />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
