import { NextResponse } from 'next/server';
import { fetchBackend } from '@/lib/backendProxy';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Vercel Cron hits this every ~10 minutes so Render free tier stays awake.
 * Optional: set CRON_SECRET in Vercel and Authorization: Bearer <secret>.
 */
export async function GET(req) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get('authorization') || '';
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
  }

  const started = Date.now();
  try {
    const res = await fetchBackend('health', { method: 'GET' }, { retries: 3 });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json({
      success: res.ok,
      status: res.status,
      ms: Date.now() - started,
      backend: data,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err.message, ms: Date.now() - started },
      { status: 504 }
    );
  }
}
