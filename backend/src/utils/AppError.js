// An expected error (bad input, not found, ...) that carries the HTTP status to respond with.
// Usage: throw new AppError(400, 'Invalid report id');
class AppError extends Error {
  constructor(statusCode, message, errors = []) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    // Optional extra details, e.g. one entry per invalid field.
    this.errors = errors;
  }
}

module.exports = { AppError };
