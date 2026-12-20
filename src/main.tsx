import { Capacitor } from '@capacitor/core';
import React from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';

// Register offline PWA Service Worker on web (e.g., GitHub Pages / iPhone Add to Home Screen)
if (
  import.meta.env.PROD &&
  !Capacitor.isNativePlatform() &&
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}

// Auto-reveal thin scrollbar only while actively scrolling any container
if (typeof document !== 'undefined') {
  const scrollTimers = new WeakMap<Element, number>();
  document.addEventListener(
    'scroll',
    (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      target.classList.add('sb-scrolling');
      const prevTimer = scrollTimers.get(target);
      if (prevTimer !== undefined) window.clearTimeout(prevTimer);
      const nextTimer = window.setTimeout(() => {
        target.classList.remove('sb-scrolling');
        scrollTimers.delete(target);
      }, 750);
      scrollTimers.set(target, nextTimer);
    },
    { capture: true, passive: true },
  );
}

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
