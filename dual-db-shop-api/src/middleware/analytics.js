const { buildEvent, record } = require('../services/analyticsService');

// Requirement 6: every API call is logged as an analytics event in MongoDB.
// The middleware never blocks or fails the main response:
// it schedules the write on "finish" and ignores analytics errors entirely.
function analytics(req, res, next) {
  req._startTime = Date.now();

  res.on('finish', () => {
    const doc = buildEvent(req, res);
    if (!doc) return;

    // Fire-and-forget: the request is already answered, so the insert runs off the critical path.
    setImmediate(() => {
      record(doc).catch((err) => console.error('[analytics] scheduling failed:', err.message));
    });
  });

  next();
}

module.exports = analytics;
