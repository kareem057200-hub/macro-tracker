import app from "./app";
import { logger } from "./lib/logger";
import { ensureRecipeCollectionsTable } from './lib/recipe-collection-schema';
import { persistentRateLimitStore } from './lib/persistent-rate-limit-store';
import { pruneExpiredRateLimits, RATE_LIMIT_PRUNE_INTERVAL_MS } from './lib/barcode-rate-limit';

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

ensureRecipeCollectionsTable().then(() => {
  const pruneRateLimits = () => {
    void pruneExpiredRateLimits(persistentRateLimitStore).catch((error) => {
      logger.warn({ errorType: error instanceof Error ? error.name : 'unknown' }, 'Expired rate-limit records could not be pruned');
    });
  };
  const rateLimitCleanup = setInterval(pruneRateLimits, RATE_LIMIT_PRUNE_INTERVAL_MS);
  rateLimitCleanup.unref();
  return app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  });
}).catch(() => {
  logger.error({ category: 'recipe-schema' }, 'Unable to initialize recipe sharing storage');
  process.exit(1);
});
