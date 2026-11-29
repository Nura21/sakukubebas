import { beforeEach, describe, expect, it, vi } from 'vitest';

import { clearBackHandlersForTest, consumeTopBackHandler, pushBackHandler } from './backHandlerRegistry';

describe('backHandlerRegistry (LIFO modal stack for Android Back button)', () => {
  beforeEach(() => {
    clearBackHandlersForTest();
  });

  it('returns false when no modal handlers are registered', () => {
    expect(consumeTopBackHandler()).toBe(false);
  });

  it('invokes handlers in LIFO order and cleans up on unregister', () => {
    const first = vi.fn();
    const second = vi.fn();

    const unsub1 = pushBackHandler(first);
    const unsub2 = pushBackHandler(second);

    expect(consumeTopBackHandler()).toBe(true);
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();

    unsub2();
    expect(consumeTopBackHandler()).toBe(true);
    expect(first).toHaveBeenCalledTimes(1);

    unsub1();
    expect(consumeTopBackHandler()).toBe(false);
  });
});
