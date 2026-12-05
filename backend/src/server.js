require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { connectDB, getDBStatus } = require('./config/db');
const Shipment = require('./models/Shipment');
const { seedDatabase } = require('./seed/seedData');

const shipmentsRouter = require('./routes/shipments');
const analyticsRouter = require('./routes/analytics');
const powerbiRouter = require('./routes/powerbi');

function createApp({ frontendDistPath } = {}) {
  const app = express();

  const allowedOrigin = process.env.ALLOWED_ORIGIN;
  app.use(
    cors(
      allowedOrigin
        ? { origin: allowedOrigin.split(',').map((s) => s.trim()) }
        : undefined
    )
  );
  app.use(express.json({ limit: '10mb' }));
  app.use(express.text({ type: 'text/csv', limit: '10mb' }));
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

  // Optional Admin API Key guard for write/seed routes when ADMIN_API_KEY is configured
  app.use('/api', (req, res, next) => {
    const adminKey = process.env.ADMIN_API_KEY;
    if (!adminKey) return next();
    const isWrite = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
    if (!isWrite) return next();
    if (req.header('x-admin-key') === adminKey) return next();
    return res.status(401).json({ error: 'Unauthorized: valid x-admin-key header required.' });
  });

  app.get('/api/health', async (_req, res) => {
    const db = getDBStatus();
    let shipmentCount = 0;
    if (db.connected) {
      shipmentCount = await Shipment.countDocuments().catch(() => 0);
    }
    res.json({
      status: db.connected ? 'ok' : 'degraded',
      service: 'LogiPulse BI API',
      timestamp: new Date().toISOString(),
      database: db,
      shipmentCount
    });
  });

  app.use('/api/shipments', shipmentsRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/powerbi', powerbiRouter);

  // Serve built React frontend in production or desktop mode
  const distDir = frontendDistPath || path.resolve(__dirname, '../../frontend/dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      return res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Error handler
  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal server error'
    });
  });

  return app;
}

async function startServer({ port, mongoUri, frontendDistPath } = {}) {
  const listenPort = port !== undefined ? port : process.env.PORT || 5000;
  await connectDB(mongoUri);
  const count = await Shipment.countDocuments();
  if (count === 0) {
    console.log('[Startup] Empty database detected — seeding 600 business logistics records...');
    await seedDatabase({ clearExisting: false, count: 600 });
    console.log('[Startup] Seed complete.');
  }

  const app = createApp({ frontendDistPath });
  return new Promise((resolve, reject) => {
    const server = app.listen(listenPort, () => {
      const addr = server.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : listenPort;
      console.log(`[Server] LogiPulse BI listening on http://localhost:${actualPort}`);
      resolve({ app, server, port: actualPort });
    });
    server.on('error', reject);
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('[Startup] Could not connect to MongoDB:', err.message);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };
