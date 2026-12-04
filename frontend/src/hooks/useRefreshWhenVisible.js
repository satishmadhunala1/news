import { useEffect, useRef } from 'react';

/** Match sidebar “Fresh every 30 minutes” and backend cron (Asia/Kolkata :00 / :30). */
export const NEWS_REFRESH_MS = 30 * 60 * 1000;

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
/** Wait after :00 / :30 so the backend fetch usually has finished writing. */
const AFTER_CRON_GRACE_MS = 2 * 60 * 1000;

/**
 * Next UI refresh: 3:02, 3:32, 4:02, 4:32 … IST
 * (right after each half-hour backend fetch at 3:00 / 3:30 / 4:00 / 4:30)
 */
export function msUntilNextAlignedRefresh(now = Date.now()) {
  const d = new Date(now + IST_OFFSET_MS);
  const minuteOfDay = d.getUTCHours() * 60 + d.getUTCMinutes();
  const msIntoMinute = d.getUTCSeconds() * 1000 + d.getUTCMilliseconds();
  const minuteFloat = minuteOfDay + msIntoMinute / 60_000;
  const lagMin = AFTER_CRON_GRACE_MS / 60_000;

  for (let slot = 0; slot < 48; slot += 1) {
    const target = slot * 30 + lagMin;
    const deltaMin = target - minuteFloat;
    if (deltaMin > 0.05) {
      return Math.max(15_000, Math.round(deltaMin * 60_000));
    }
  }
  return Math.max(15_000, Math.round((48 * 30 + lagMin - minuteFloat) * 60_000));
}

/** Human label for the next half-hour slot, e.g. "4:30 pm" */
export function nextHalfHourLabel(now = Date.now()) {
  const d = new Date(now + IST_OFFSET_MS);
  const h = d.getUTCHours();
  const m = d.getUTCMinutes();
  const nextTotal = m < 30 ? h * 60 + 30 : (h + 1) * 60;
  const nh = Math.floor(nextTotal / 60) % 24;
  const nm = nextTotal % 60;
  const ampm = nh >= 12 ? 'pm' : 'am';
  const h12 = nh % 12 || 12;
  return `${h12}:${String(nm).padStart(2, '0')} ${ampm}`;
}

/**
 * Refetch when the tab becomes visible, then on each half-hour tick
 * (3:02 → 3:32 → 4:02 → 4:32 …) without a full page reload.
 */
export function useRefreshWhenVisible(onRefresh) {
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  useEffect(() => {
    const run = () => onRefreshRef.current();

    const onVisible = () => {
      if (document.visibilityState === 'visible') run();
    };
    document.addEventListener('visibilitychange', onVisible);

    let timeoutId = null;
    const scheduleNext = () => {
      timeoutId = setTimeout(() => {
        run();
        scheduleNext();
      }, msUntilNextAlignedRefresh());
    };
    scheduleNext();

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);
}
