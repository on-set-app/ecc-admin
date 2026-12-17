import '@testing-library/jest-dom/vitest';
import { afterAll, vi } from 'vitest';

// jsdom has no matchMedia; antd's responsive components (Grid, List, Table)
// subscribe to it on mount.
if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

// jsdom has no ResizeObserver; antd's TextArea (autosize/showCount) and
// Modal observe their own size.
if (typeof window !== 'undefined' && !('ResizeObserver' in window)) {
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  Object.defineProperty(window, 'ResizeObserver', { writable: true, value: ResizeObserverStub });
  Object.defineProperty(globalThis, 'ResizeObserver', { writable: true, value: ResizeObserverStub });
}

// antd schedules short state updates on timers it does not cancel on unmount: the Form
// error list's debounce (0-10 ms, @rc-component/util useDelayState) and the Modal's
// click-position reset (100 ms). When a spec file's last test leaves one pending and Vitest
// tears jsdom down before it fires, the callback runs with no `window` and React throws
// "ReferenceError: window is not defined". Vitest counts that as an unhandled error and
// fails the run although every test passed; it happens on fast runners (admin deploy run
// 50027648142). Let those timers run while the window still exists.
const PENDING_TIMER_GRACE_MS = 150;

afterAll(async () => {
  await new Promise((resolve) => setTimeout(resolve, PENDING_TIMER_GRACE_MS));
});
