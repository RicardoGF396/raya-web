import { describe, expect, it } from 'vitest';
import { formatClock } from '@/lib/format';
import { captureUrl, whatsAppShareUrl } from '@/features/links/use-links';

describe('the time of a signature', () => {
  it('reads on the site clock in central Mexico, whatever the device', () => {
    // The suite runs in America/Mexico_City; formatClock does not depend on that.
    expect(formatClock('2026-12-21T14:05:00.000Z')).toBe('8:05');
    expect(formatClock('2026-12-22T01:30:00.000Z')).toBe('19:30');
  });
});

describe('sharing a link', () => {
  const token = 'A'.repeat(43);

  it('opens the capture page under /c/', () => {
    expect(captureUrl(token, 'https://raya.example')).toBe(`https://raya.example/c/${token}`);
  });

  it('prefills a WhatsApp message without choosing the chat', () => {
    const share = new URL(whatsAppShareUrl('Encargado Ficticio', captureUrl(token, 'https://raya.example')));
    expect(share.origin).toBe('https://wa.me');
    expect(share.searchParams.get('phone')).toBeNull();
    expect(share.searchParams.get('text')).toContain(`https://raya.example/c/${token}`);
  });
});
