require('dotenv').config();
const { connectDB } = require('./src/config/db');
const { seedDatabaseIfEmpty } = require('./src/services/dataStore');
const { createApp } = require('./src/app');

const PORT = Number(process.env.PORT) || 5000;

let initialized = false;
async function init() {
  if (initialized) return;
  await connectDB();
  await seedDatabaseIfEmpty();
  initialized = true;
}

const app = createApp();

// Start HTTP server when run directly (e.g., `node server.js` or Render/local dev)
if (require.main === module) {
  init()
    .then(() => {
      const server = app.listen(PORT, () => {
        console.log(`\n🚀 MohitSatijaWeb running at http://localhost:${PORT}`);
      });

      server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
          console.error(
            `\n⚠️  Port ${PORT} is already in use. Stop the existing server (e.g. \`lsof -ti :${PORT} | xargs kill\`) or set a different PORT in .env.`
          );
          process.exit(1);
        }
        console.error('Server error:', err);
        process.exit(1);
      });

      const shutdown = () => {
        server.close(() => process.exit(0));
      };
      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
} else {
  // Serverless export (Vercel) ensures DB initialization per cold start
  module.exports = async (req, res) => {
    await init();
    return app(req, res);
  };
  module.exports.app = app;
  module.exports.init = init;
}
