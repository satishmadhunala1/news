import { NextResponse } from 'next/server';
import { fetchBackend } from '@/lib/backendProxy';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function handle(req, context) {
  const params = await context.params;
  const parts = params?.path || [];
  const path = parts.join('/');
  if (!path) {
    return NextResponse.json({ success: false, error: 'Missing path' }, { status: 400 });
  }

  const incoming = new URL(req.url);
  const qs = incoming.searchParams.toString();
  const pathAndQuery = qs ? `${path}?${qs}` : path;

  const method = req.method.toUpperCase();
  const headers = {};
  const contentType = req.headers.get('content-type');
  if (contentType) headers['Content-Type'] = contentType;
  const secret = req.headers.get('x-api-secret') || process.env.INTERNAL_API_SECRET;
  if (
    secret &&
    (path.startsWith('news/fetch') ||
      path.startsWith('news/enrich') ||
      path.startsWith('notifications/'))
  ) {
    headers['x-api-secret'] = secret;
  }

  let body;
  if (method !== 'GET' && method !== 'HEAD') {
    body = await req.text();
  }

  try {
    // Retries cover Render free-tier cold start (no separate wake — stays under Vercel 60s)
    const res = await fetchBackend(
      pathAndQuery,
      {
        method,
        headers,
        ...(body !== undefined ? { body } : {}),
      },
      { retries: 3 }
    );

    const text = await res.text();
    const outHeaders = {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    };
    const ct = res.headers.get('content-type');
    if (ct) outHeaders['Content-Type'] = ct;

    return new NextResponse(text, { status: res.status, headers: outHeaders });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error:
          err?.name === 'AbortError'
            ? 'Backend took too long to wake. Retry in a moment.'
            : err?.message || 'Backend unreachable',
      },
      { status: 504 }
    );
  }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
