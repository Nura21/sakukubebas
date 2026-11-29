type BackHandler = () => void;

const backStack: BackHandler[] = [];

/**
 * Registers a LIFO back-button handler (e.g. open BottomSheet) so Android's
 * hardware Back button closes the topmost modal before navigating or exiting.
 */
export function pushBackHandler(handler: BackHandler): () => void {
  backStack.push(handler);
  return () => {
    const idx = backStack.lastIndexOf(handler);
    if (idx !== -1) {
      backStack.splice(idx, 1);
    }
  };
}

export function consumeTopBackHandler(): boolean {
  const top = backStack[backStack.length - 1];
  if (!top) return false;
  top();
  return true;
}

export function clearBackHandlersForTest(): void {
  backStack.length = 0;
}
