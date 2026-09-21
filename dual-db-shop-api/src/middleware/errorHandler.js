// Central error handler: keeps controllers free of repeated try/catch response logic.
function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  const message = err.expose ? err.message : 'Internal server error';

  if (status >= 500) {
    console.error('[error]', err);
  }

  res.status(status).json({ error: message });
}

// Small helper to throw errors with an HTTP status from anywhere in the code.
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

module.exports = { errorHandler, httpError };
