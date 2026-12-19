// Entry point: load environment variables, connect to MongoDB, then start listening.
// quiet: true stops dotenv printing its "injected env" banner on every start.
require('dotenv').config({ quiet: true });

const { app } = require('./app');
const { connectDB } = require('./config/db');

async function start() {
  const { PORT, MONGO_URI } = process.env;
  if (!PORT) {
    throw new Error('PORT is not set. Copy .env.example to .env and fill it in.');
  }

  // Connect first: no point accepting requests if the database is unreachable.
  await connectDB(MONGO_URI);

  app.listen(PORT, () => {
    console.log(`DataLens API listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
