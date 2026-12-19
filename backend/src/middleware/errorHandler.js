// 404 handler and central error handler. Register both after all routes, in this order.
const { AppError } = require('../utils/AppError');

// Runs only when no route matched. Passes a 404 on to errorHandler instead of responding itself.
function notFound(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.path}`));
}

// The only place that sends error responses.
// Express recognises an error handler by its four parameters, so keep all four.
function errorHandler(err, req, res, next) {
  // The response has already started, so we can't send JSON. Let Express close the connection.
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    const body = { message: err.message };
    if (err.errors.length > 0) {
      body.errors = err.errors;
    }
    return res.status(err.statusCode).json(body);
  }

  // Unexpected error: log the real one for us, send a generic message to the client.
  console.error(err);
  return res.status(500).json({ message: 'Internal server error' });
}

module.exports = { notFound, errorHandler };
