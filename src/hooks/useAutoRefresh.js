// ============================================================
// src/hooks/useAutoRefresh.js
//
// Runs a callback on a fixed interval.
// Automatically pauses when the app goes to the background
// and resumes (with an immediate call) when foregrounded.
//
// Usage:
//   useAutoRefresh(myFetchFn, 60_000);
//   useAutoRefresh(myFetchFn, 60_000, isEnabled);
//
// IMPORTANT: Wrap the callback in useCallback in the
// consuming component so it stays referentially stable.
// The hook intentionally does NOT include `callback` in
// its effect deps — it reads it via a ref on every tick,
// which means you always get the latest version without
// tearing down and rebuilding the interval.
// ============================================================

import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/**
 * @param {function} callback   - Function to call on each tick.
 * @param {number}   intervalMs - Interval in milliseconds. Default: 60 000.
 * @param {boolean}  enabled    - Pass false to disable polling. Default: true.
 */
export const useAutoRefresh = (callback, intervalMs = 60_000, enabled = true) => {
  // Always points to the latest callback — no stale closure risk.
  const callbackRef = useRef(callback);
  const intervalRef = useRef(null);
  const appStateRef = useRef(AppState.currentState);

  // Keep ref current after every render without triggering re-subscription.
  useEffect(() => {
    callbackRef.current = callback;
  });

  useEffect(() => {
    if (!enabled) return;

    const tick = () => callbackRef.current();

    const start = () => {
      if (!intervalRef.current) {
        intervalRef.current = setInterval(tick, intervalMs);
      }
    };

    const stop = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    // Begin polling immediately on mount.
    start();

    const handleAppStateChange = (nextState) => {
      const wasBackground = appStateRef.current.match(/inactive|background/);
      const isNowActive   = nextState === 'active';
      const isNowBackground = nextState.match(/inactive|background/);

      if (wasBackground && isNowActive) {
        // App foregrounded — fetch immediately, then restart a clean interval
        // so the next tick is exactly `intervalMs` from now.
        tick();
        stop();
        start();
      } else if (isNowBackground) {
        // App backgrounded — pause polling to save battery.
        stop();
      }

      appStateRef.current = nextState;
    };

    const appStateSub = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      stop();
      appStateSub.remove();
    };
  }, [intervalMs, enabled]);
  // NOTE: `callback` is deliberately NOT in deps — accessed via ref above.
};