import '@testing-library/jest-dom/vitest';

// Unit tests never reach Supabase or the API: every network call is mocked.

// jsdom has no PointerEvent, and Base UI's Checkbox builds one when it is clicked. A MouseEvent
// with the pointer fields is enough for what the tests do: click.
if (typeof window !== 'undefined' && !('PointerEvent' in window)) {
  class PointerEventPolyfill extends MouseEvent {
    readonly pointerId: number;
    readonly pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? 'mouse';
    }
  }
  Object.assign(window, { PointerEvent: PointerEventPolyfill });
}
