/**
 * Shared helpers for Next.js → Render backend proxying.
 * Render free tier sleeps; first hit often needs retries while the box wakes.
 */

export function getBackendBase() {
  return (
    process.env.BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:5000/api'
  ).replace(/\/$/, '');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fetch with long timeout + retries for cold starts (502/503/504/network).
 */
export async function fetchBackend(pathAndQuery, init = {}, { retries = 3 } = {}) {
  const base = getBackendBase();
  const path = String(pathAndQuery || '').replace(/^\//, '');
  const url = `${base}/${path}`;
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    // Keep each attempt under Vercel hobby maxDuration (~60s total with retries)
    const timer = setTimeout(() => controller.abort(), 18_000);
    try {
      const res = await fetch(url, {
        ...init,
        signal: controller.signal,
        cache: 'no-store',
      });
      clearTimeout(timer);

      // Cold start / gateway blips — retry
      if ([502, 503, 504].includes(res.status) && attempt < retries) {
        await sleep(2000 * (attempt + 1));
        continue;
      }
      return res;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (attempt < retries) {
        await sleep(2000 * (attempt + 1));
        continue;
      }
    }
  }

  throw lastError || new Error('Backend unreachable');
}

/** Cheap ping so the next real request is more likely warm. */
export async function wakeBackend() {
  try {
    await fetchBackend('health', { method: 'GET' }, { retries: 2 });
  } catch {
    // ignore — caller will still try the real request
  }
}
