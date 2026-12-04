/**
 * Prevent browsers and intermediaries from caching live news JSON.
 * Without this, GET /api/news/* can look "stuck" until a hard refresh.
 */
function noCacheApi(_req, res, next) {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
    'Surrogate-Control': 'no-store',
  });
  next();
}

module.exports = { noCacheApi };