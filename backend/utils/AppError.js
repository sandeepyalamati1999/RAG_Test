/**
 * An error with an HTTP status and a stable machine-readable code,
 * so the frontend can show a clear message.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    if (details !== undefined) this.details = details;
  }
}

module.exports = AppError;
