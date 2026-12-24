/**
 * Server Entry Point
 * Compatible with Local Node, GoDaddy cPanel Setup Node.js App (Phusion Passenger), and Cloud Hosts.
 */
const os = require('os');
const config = require('./config/env');
const logger = require('./utils/logger');
const { checkConnection } = require('./config/db');
const app = require('./app');

function getLanUrls(port) {
  const urls = [];
  for (const iface of Object.values(os.networkInterfaces())) {
    for (const cfg of iface || []) {
      if (cfg.family === 'IPv4' && !cfg.internal) {
        urls.push(`http://${cfg.address}:${port}`);
      }
    }
  }
  return urls;
}

let server = null;

if (require.main === module) {
  const port = config.port;
  const host = typeof PhusionPassenger !== 'undefined' ? undefined : '0.0.0.0';

  server = app.listen(port, host, async () => {
    logger.info(`InstiSolve API v2.0 listening on port ${port} (${config.env})`);
    if (!config.isProduction) {
      logger.info(`Local URL: http://localhost:${port}/api/v1`);
      getLanUrls(port).forEach((u) => logger.info(`Expo Go LAN URL: ${u}`));
    }
    try {
      await checkConnection();
      logger.info('DB connected', {
        host: config.db.host,
        port: config.db.port,
        database: config.db.database,
      });
    } catch (err) {
      logger.error('DB connection failed on startup', {
        host: config.db.host,
        port: config.db.port,
        database: config.db.database,
        code: err.code,
        error: err.message,
      });
    }
  });

  const shutdown = (signal) => {
    logger.info(`${signal} received; shutting down gracefully...`);
    if (server) {
      server.close(() => process.exit(0));
    } else {
      process.exit(0);
    }
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

module.exports = app;
