// Express app: middleware and routes only.
// No app.listen() here, so tests can import the app without opening a port.
const express = require('express');
const cors = require('cors');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { reportsRouter } = require('./routes/reports');

const app = express();

// Allow the React dev server (different port) to call this API.
app.use(cors());
// Parse JSON request bodies into req.body.
app.use(express.json());

// Health check: lets us (and tests) confirm the API is running.
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/reports', reportsRouter);

// Must stay last: Express runs middleware in order, so these only see
// requests no route handled (notFound) and errors passed on (errorHandler).
app.use(notFound);
app.use(errorHandler);

module.exports = { app };
