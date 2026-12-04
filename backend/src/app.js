const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const config = require('./config');
const routes = require('./routes');
const { apiLimiter } = require('./middleware/rateLimiter');
const { noCacheApi } = require('./middleware/noCache');
const { notFound, errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  app.use(helmet());
  // FRONTEND_URL + CORS_ORIGINS (comma-separated) + known deploy / local origins
  const corsOrigins = [
    ...String(config.frontendUrl || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    ...(config.corsOrigins || []),
    'https://news-phi-nine.vercel.app',
    'http://localhost:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
  ].filter((v, i, arr) => v && arr.indexOf(v) === i);

  app.use(
    cors({
      origin: corsOrigins,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'x-api-secret', 'Cache-Control', 'Pragma'],
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));
  app.use('/api', noCacheApi, apiLimiter, routes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
