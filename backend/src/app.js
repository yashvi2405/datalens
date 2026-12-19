// Express app: middleware and routes only.
// No app.listen() here, so tests can import the app without opening a port.
const express = require('express');
const cors = require('cors');

const app = express();

// Allow the React dev server (different port) to call this API.
app.use(cors());
// Parse JSON request bodies into req.body.
app.use(express.json());

// Health check: lets us (and tests) confirm the API is running.
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

module.exports = { app };
