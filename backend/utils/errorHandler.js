const AppError = require('./AppError');

function notFound(req, res) {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.originalUrl} not found.` },
  });
}

// Express error middleware: always answer with { success: false, error: { code, message } }.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let error = err;

  if (err.type === 'entity.parse.failed') {
    error = new AppError('Invalid JSON in request body.', 400, 'INVALID_JSON');
  } else if (err.type === 'entity.too.large') {
    error = new AppError('Request body is too large.', 413, 'PAYLOAD_TOO_LARGE');
  } else if (/^Mongo|^Mongoose/.test(err.name || '')) {
    error = new AppError('Database error. Make sure MongoDB is running.', 503, 'DB_UNAVAILABLE');
  } else if (!(err instanceof AppError)) {
    error = new AppError('Unexpected server error.', 500, 'INTERNAL_ERROR');
  }

  if (error.statusCode >= 500) {
    // Expected errors (AppError) log one line; unexpected ones log the full stack.
    const detail = err instanceof AppError ? `${error.code}: ${error.message}` : err.stack || err.message;
    console.error(`[error] ${req.method} ${req.originalUrl}: ${detail}`);
  }

  const body = { success: false, error: { code: error.code, message: error.message } };
  if (err.requestId) {
    body.error.requestId = err.requestId;
    body.error.logged = Boolean(err.logged);
  }
  res.status(error.statusCode).json(body);
}

module.exports = { notFound, errorHandler };
