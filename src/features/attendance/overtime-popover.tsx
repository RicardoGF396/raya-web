import { useState } from 'react';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from 'rgf-ds';
import { Input } from '@/components/input';
import { formatCents } from '@/lib/format';
import { WEEKDAY_LABELS } from '@/lib/week';
import {
  cellKey,
  isEditable,
  parsePesos,
  shownOvertime,
  shownValue,
  type PendingDay,
} from './matrix-model';
import type { MatrixCell, MatrixRow } from './use-attendance';

interface OvertimePopoverProps {
  row: MatrixRow;
  pending: ReadonlyMap<string, PendingDay>;
  readOnly: boolean;
  addedByHand: boolean;
  onSetOvertime: (row: MatrixRow, cell: MatrixCell, cents: number) => void;
}

/**
 * Overtime is entered by hand as an amount per day (spec: "se captura el monto a mano"). The column
 * shows the week's sum; the popover lists the days worked here, each with its own amount, because
 * that is how it is stored and how it gets charged to a site.
 */
export function OvertimePopover({
  row,
  pending,
  readOnly,
  addedByHand,
  onSetOvertime,
}: OvertimePopoverProps) {
  const total = row.cells.reduce(
    (sum, cell) => sum + shownOvertime(cell, pending.get(cellKey(row.payLineId, cell.date))),
    0,
  );
  const worked = row.cells
    .map((cell, index) => ({ cell, index, edit: pending.get(cellKey(row.payLineId, cell.date)) }))
    .filter(({ cell, edit }) => (shownValue(cell, edit) ?? 0) > 0);

  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={`Horas extra de ${row.workerName}: ${total > 0 ? formatCents(total) : 'ninguna'}`}
            className="flex h-9 w-full items-center justify-end px-3 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          />
        }
      >
        {total > 0 ? formatCents(total) : null}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <PopoverHeader>
          <PopoverTitle>Horas extra</PopoverTitle>
          <PopoverDescription>{row.workerName}. El monto de cada día, en pesos.</PopoverDescription>
        </PopoverHeader>
        {worked.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Marca algún día trabajado para capturar sus extras.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {worked.map(({ cell, index, edit }) => (
              <OvertimeDay
                key={cell.date}
                label={`${WEEKDAY_LABELS[index]} ${Number(cell.date.slice(8, 10))}`}
                cents={shownOvertime(cell, edit)}
                disabled={!isEditable(cell, { weekClosed: readOnly, addedByHand })}
                onCommit={(cents) => onSetOvertime(row, cell, cents)}
              />
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

function OvertimeDay({
  label,
  cents,
  disabled,
  onCommit,
}: {
  label: string;
  cents: number;
  disabled: boolean;
  onCommit: (cents: number) => void;
}) {
  const [text, setText] = useState(cents > 0 ? (cents / 100).toFixed(2) : '');
  const parsed = parsePesos(text);

  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      <span className="w-16 text-muted-foreground">{label}</span>
      <Input
        size="sm"
        inputMode="decimal"
        placeholder="0.00"
        value={text}
        disabled={disabled}
        aria-invalid={parsed === null || undefined}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          if (parsed !== null && parsed !== cents) onCommit(parsed);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && parsed !== null && parsed !== cents) onCommit(parsed);
        }}
        className="text-right tabular-nums"
      />
    </label>
  );
}
