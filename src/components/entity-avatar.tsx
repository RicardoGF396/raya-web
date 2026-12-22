import BoringAvatar from 'boring-avatars';
import { Avatar, AvatarFallback } from 'rgf-ds';

/**
 * A drawn avatar for an obra or a person: a figure, never a photo. It is derived from the record's
 * id, so it stays the same when a name is corrected, and it is drawn here, in the browser — no
 * name leaves the app to fetch it.
 *
 * TODO(rgf-ds): the design system's Avatar only falls back to initials. A generated fallback
 * (seed + variant) belongs there, so every app gets the same figures; see DS-13.
 */

const TOKENS = ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5'];

let palette: string[] | null = null;

/// The theme's chart tokens as hex. boring-avatars picks its face colour by parsing hex, and the
/// tokens are oklch, so each one is painted on a 1×1 canvas and read back.
/// Undefined until the theme has loaded, so the library falls back to its own colours.
function themePalette(): string[] | undefined {
  if (palette) return palette;
  const style = getComputedStyle(document.documentElement);
  const colors = TOKENS.map((token) => style.getPropertyValue(token).trim()).filter(Boolean);
  if (colors.length === 0) return undefined;
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!context) return colors;

  palette = colors.map((color) => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data;
    return `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
  });
  return palette;
}

const SIZE = { sm: 24, default: 32, lg: 40 } as const;

interface EntityAvatarProps {
  /// The record's id: what keeps the figure stable.
  seed: string;
  /// Obras get geometric shapes; people get a small face.
  kind: 'site' | 'person';
  size?: keyof typeof SIZE;
  className?: string;
}

export function EntityAvatar({ seed, kind, size = 'default', className }: EntityAvatarProps) {
  return (
    <Avatar
      size={size}
      className={kind === 'site' ? `rounded-md after:rounded-md ${className ?? ''}` : className}
      aria-hidden
    >
      <AvatarFallback className="bg-transparent">
        <BoringAvatar
          name={seed}
          variant={kind === 'site' ? 'bauhaus' : 'beam'}
          colors={themePalette()}
          size={SIZE[size]}
          square={kind === 'site'}
        />
      </AvatarFallback>
    </Avatar>
  );
}
