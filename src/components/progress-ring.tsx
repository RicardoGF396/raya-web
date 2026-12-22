import { cn } from '@/lib/cn';

interface ProgressRingProps {
  /// How many are done.
  value: number;
  /// How many there are in all. Zero is treated as one, so an empty list draws an empty ring
  /// instead of dividing by nothing.
  max: number;
  /// What is being counted, for anyone who cannot see the ring.
  label: string;
  /// Outer diameter in pixels. The stroke scales with it, so the ring keeps its weight.
  size?: number;
  className?: string;
}

/**
 * How much of something is finished, drawn as a ring.
 *
 * TODO(rgf-ds): the design system's `Progress` only draws a bar. A ring is the same measurement in
 * another shape — same value, same label, same tokens — so it belongs there as a variant rather
 * than being redrawn in each app that wants one next to a heading (DS-20).
 */
export function ProgressRing({ value, max, label, size = 44, className }: ProgressRingProps) {
  const total = Math.max(max, 1);
  const done = Math.min(Math.max(value, 0), total);

  const stroke = Math.max(3, Math.round(size / 11));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = (done / total) * circumference;

  return (
    <div
      role="progressbar"
      aria-valuenow={done}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-label={label}
      className={cn('shrink-0', className)}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        {/* Track and arc are the same circle drawn twice: only the dash pattern differs, so the
            two can never drift apart. The group is turned a quarter back, because an SVG arc
            starts at three o'clock and a progress ring is read from twelve. */}
        <g
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
        >
          <circle cx={size / 2} cy={size / 2} r={radius} className="stroke-muted" />
          {done > 0 ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              className="stroke-success"
              strokeDasharray={`${filled} ${circumference - filled}`}
            />
          ) : null}
        </g>
      </svg>
    </div>
  );
}
