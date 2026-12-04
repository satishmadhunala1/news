import { useEffect } from 'react';

/** Refetch when the tab becomes visible and on a fixed interval (e.g. after a background cron fetch). */
export function useRefreshWhenVisible(onRefresh, intervalMs = 10 * 60 * 1000) {
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') onRefresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    const timer = intervalMs > 0 ? setInterval(onRefresh, intervalMs) : null;
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      if (timer) clearInterval(timer);
    };
  }, [onRefresh, intervalMs]);
}