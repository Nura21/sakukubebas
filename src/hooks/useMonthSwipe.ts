import type React from 'react';
import { useMemo, useRef } from 'react';

import type { BudgetPeriod } from '../types/budget';

interface UseMonthSwipeOptions {
  periods: BudgetPeriod[];
  activePeriodId: string;
  onSwitchPeriod: (periodId: string, dir?: 'left' | 'right') => void;
}

interface SwipeGestureState {
  x: number;
  y: number;
  time: number;
  active: boolean;
}

const SWIPE_THRESHOLD_PX = 52;
const MAX_SWIPE_DURATION_MS = 850;
const HORIZONTAL_DOMINANCE_RATIO = 1.3;

function isFormInputTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
}

function isMouseInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('input, textarea, select, button, a, [contenteditable="true"]'));
}

export type MonthSwipeHandlers = Pick<
  React.HTMLAttributes<HTMLElement>,
  'onTouchStart' | 'onTouchEnd' | 'onTouchCancel' | 'onMouseDown' | 'onMouseUp'
>;

export interface UseMonthSwipeResult {
  swipeHandlers: MonthSwipeHandlers;
  prevPeriod: BudgetPeriod | null;
  nextPeriod: BudgetPeriod | null;
}

export function useMonthSwipe({ periods, activePeriodId, onSwitchPeriod }: UseMonthSwipeOptions): UseMonthSwipeResult {
  const touchRef = useRef<SwipeGestureState>({ x: 0, y: 0, time: 0, active: false });
  const mouseRef = useRef<SwipeGestureState>({ x: 0, y: 0, time: 0, active: false });

  const { prevPeriod, nextPeriod } = useMemo(() => {
    const sorted = [...periods].sort((a, b) => a.period_key.localeCompare(b.period_key));
    const idx = sorted.findIndex((p) => p.id === activePeriodId);
    return {
      prevPeriod: idx > 0 ? sorted[idx - 1] : null,
      nextPeriod: idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : null,
    };
  }, [periods, activePeriodId]);

  const finishSwipe = (start: SwipeGestureState, endX: number, endY: number) => {
    if (!start.active) return;
    start.active = false;

    const dx = endX - start.x;
    const dy = endY - start.y;
    const elapsed = Date.now() - start.time;

    if (elapsed > MAX_SWIPE_DURATION_MS) return;
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX) return;
    if (Math.abs(dx) < Math.abs(dy) * HORIZONTAL_DOMINANCE_RATIO) return;

    if (dx > 0 && prevPeriod) {
      // Swipe right -> previous (older) month
      onSwitchPeriod(prevPeriod.id, 'right');
    } else if (dx < 0 && nextPeriod) {
      // Swipe left -> next (newer) month
      onSwitchPeriod(nextPeriod.id, 'left');
    }
  };

  const swipeHandlers: Pick<
    React.HTMLAttributes<HTMLElement>,
    'onTouchStart' | 'onTouchEnd' | 'onTouchCancel' | 'onMouseDown' | 'onMouseUp'
  > = {
    onTouchStart: (e) => {
      if (e.touches.length !== 1 || isFormInputTarget(e.target)) return;
      const t = e.touches[0];
      touchRef.current = { x: t.clientX, y: t.clientY, time: Date.now(), active: true };
    },
    onTouchEnd: (e) => {
      if (!touchRef.current.active || e.changedTouches.length === 0) return;
      const t = e.changedTouches[0];
      finishSwipe(touchRef.current, t.clientX, t.clientY);
    },
    onTouchCancel: () => {
      touchRef.current.active = false;
    },
    onMouseDown: (e) => {
      if (e.button !== 0 || isMouseInteractiveTarget(e.target)) return;
      mouseRef.current = { x: e.clientX, y: e.clientY, time: Date.now(), active: true };
    },
    onMouseUp: (e) => {
      if (!mouseRef.current.active) return;
      finishSwipe(mouseRef.current, e.clientX, e.clientY);
    },
  };

  return { swipeHandlers, prevPeriod, nextPeriod };
}
