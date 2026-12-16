// Sentry must be initialised before any other module is loaded, so main.ts imports
// this file first. Without SENTRY_DSN the SDK stays disabled (local dev, tests).
import * as Sentry from '@sentry/nestjs';

const environment =
  process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'development';
const isProduction = environment === 'production';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: Boolean(process.env.SENTRY_DSN),
  environment,
  release: process.env.APP_VERSION
    ? `qezhet-server@${process.env.APP_VERSION}`
    : undefined,
  tracesSampleRate: Number(
    process.env.SENTRY_TRACES_SAMPLE_RATE ?? (isProduction ? 0.1 : 1.0),
  ),
  // Need reports carry refugees' personal data: keep bodies, cookies, query
  // strings and user identity out of Sentry.
  dataCollection: {
    userInfo: false,
    cookies: false,
    urlQueryParams: false,
    httpBodies: [],
  },
});
