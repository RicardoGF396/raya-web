import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WeekNavigator } from '@/features/weeks/week-navigator';
import type { WeekSummary } from '@/features/weeks/use-weeks';
import { weeksOfMonth } from '@/lib/week';

const summary = (startsOn: string, status: 'open' | 'closed'): WeekSummary => ({
  week: {
    id: `week-${startsOn}`,
    startsOn,
    endsOn: startsOn,
    cutoffAt: `${startsOn}T18:00:00.000Z`,
    status,
    pastCutoff: false,
  },
  people: 0,
  payrollCents: 0,
  envelopesCents: 0,
  closedAt: null,
});

describe('weeksOfMonth', () => {
  it('lists every week that touches the month, the ones across its edges included', () => {
    // December 2026 starts on a Tuesday and ends on a Thursday (BR-01: weeks start on Monday).
    expect(weeksOfMonth(2026, 11)).toEqual([
      '2026-11-30',
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
    ]);
  });
});

describe('WeekNavigator', () => {
  // The picker marks the week holding today ("Esta semana"). Only Date is faked, so user-event's
  // timers keep running; the expectations below were written for a Wednesday in mid-December.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-16T12:00:00-06:00'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('steps one week with the arrows', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<WeekNavigator monday="2026-12-14" onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Semana anterior' }));
    await user.click(screen.getByRole('button', { name: 'Semana siguiente' }));

    expect(onChange.mock.calls).toEqual([['2026-12-07'], ['2026-12-21']]);
  });

  it('picks a week from its month, with each week’s status', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <WeekNavigator
        monday="2026-12-14"
        weeks={[summary('2026-12-07', 'closed'), summary('2026-12-14', 'open')]}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Elegir la semana/ }));
    const list = await screen.findByRole('list', { name: 'Semanas de diciembre de 2026' });
    expect(list).toHaveTextContent('Lun 7 – Dom 13 dicCerrada');
    expect(list).toHaveTextContent('Lun 28 dic – Dom 3 eneSin abrir');

    await user.click(screen.getByRole('button', { name: /Semana del 21 al 27 de diciembre/ }));
    expect(onChange).toHaveBeenCalledWith('2026-12-21');
  });

  it('goes to another year and month before choosing the week', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<WeekNavigator monday="2026-12-14" onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: /Elegir la semana/ }));
    await user.click(await screen.findByRole('button', { name: /Elegir otro mes o año/ }));
    await user.click(screen.getByRole('button', { name: 'Año anterior' }));
    await user.click(screen.getByRole('button', { name: 'Marzo de 2025' }));

    expect(screen.getByRole('list', { name: 'Semanas de marzo de 2025' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Semana del 10 al 16 de marzo de 2025/ }));
    expect(onChange).toHaveBeenCalledWith('2025-03-10');
  });

  it('on a list of existing weeks, skips the missing ones and cannot pick them', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <WeekNavigator
        monday="2026-12-14"
        weeks={[summary('2026-11-30', 'closed'), summary('2026-12-14', 'open')]}
        existingOnly
        onChange={onChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Semana anterior' }));
    expect(onChange).toHaveBeenCalledWith('2026-11-30');
    expect(screen.getByRole('button', { name: 'Semana siguiente' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /Elegir la semana/ }));
    expect(
      await screen.findByRole('button', { name: /Semana del 7 al 13 de diciembre/ }),
    ).toBeDisabled();
  });
});
