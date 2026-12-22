/**
 * 404 Not Found Handler Middleware
 */
export const notFound = (req, res, next) => {
  const error = new Error(`Resource Not Found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

/**
 * Global Centralized Error Handler Middleware
 * Prevents internal stack traces and raw DB error messages from leaking in production
 */
export const errorHandler = (err, req, res, next) => {
  const isProd = process.env.NODE_ENV === 'production';
  let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  let message = err.message || 'Internal Server Error';

  if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid resource identifier format.';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    const firstMsg = Object.values(err.errors || {})[0]?.message;
    message = firstMsg || 'Validation failed.';
  } else if (err.code === 11000) {
    statusCode = 409;
    message = 'A record with this unique identifier already exists.';
  } else if (typeof err.message === 'string' && err.message.startsWith('CORS policy violation:')) {
    statusCode = 403;
  }

  if (isProd && statusCode >= 500) {
    message = 'Internal Server Error';
  }

  const payload = {
    success: false,
    message,
    timestamp: new Date().toISOString()
  };

  if (!isProd && err.stack) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
};
