import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { EntityAvatar } from '@/components/entity-avatar';

describe('EntityAvatar', () => {
  it('draws the same figure for the same id, and a different one for another', () => {
    // Each SVG carries a unique mask id; the drawing is what has to match.
    const svg = (seed: string) =>
      render(<EntityAvatar seed={seed} kind="person" />)
        .container.querySelector('svg')!
        .outerHTML.replace(/(id="|url\(#)[^")]+/g, '$1');
    expect(svg('worker-1')).toBe(svg('worker-1'));
    expect(svg('worker-1')).not.toBe(svg('worker-2'));
  });

  it('is decoration: screen readers skip it', () => {
    const { container } = render(<EntityAvatar seed="site-1" kind="site" />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });
});
