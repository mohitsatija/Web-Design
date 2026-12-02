const metrics = {
  startedAt: new Date().toISOString(),
  totalRequests: 0,
  totalErrors: 0,
  totalResponseTimeMs: 0,
  recentLatencyMs: [],
};

function sanitizeString(value) {
  if (typeof value !== 'string') return value;
  return value.replace(/[<>]/g, '').trim();
}

function sanitizeObject(obj, parentKey = '') {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map((item) => sanitizeObject(item, parentKey));
  const clean = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k.startsWith('$') || k.includes('.')) continue; // Prevent NoSQL operator injection
    if (k === 'password' && typeof v === 'string') {
      clean[k] = v;
    } else {
      clean[k] = typeof v === 'string' ? sanitizeString(v) : sanitizeObject(v, k);
    }
  }
  return clean;
}

function inputSanitizer(req, _res, next) {
  if (req.body && typeof req.body === 'object' && !req.path.includes('/ai/image/caption')) {
    req.body = sanitizeObject(req.body);
  }
  next();
}

function performanceTracker(req, res, next) {
  const start = process.hrtime.bigint();
  const originalEnd = res.end;

  res.end = function patchedEnd(...args) {
    const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
    if (!res.headersSent) {
      res.setHeader('X-Response-Time', `${elapsedMs.toFixed(2)}ms`);
    }
    metrics.totalRequests += 1;
    metrics.totalResponseTimeMs += elapsedMs;
    if (res.statusCode >= 500) metrics.totalErrors += 1;
    metrics.recentLatencyMs.push(Number(elapsedMs.toFixed(2)));
    if (metrics.recentLatencyMs.length > 50) metrics.recentLatencyMs.shift();
    return originalEnd.apply(this, args);
  };

  next();
}

function getDiagnosticsSnapshot() {
  const avgLatencyMs = metrics.totalRequests
    ? Number((metrics.totalResponseTimeMs / metrics.totalRequests).toFixed(2))
    : 0;
  return {
    startedAt: metrics.startedAt,
    uptimeSeconds: Math.round(process.uptime()),
    totalRequests: metrics.totalRequests,
    totalErrors: metrics.totalErrors,
    avgLatencyMs,
    recentLatencyMs: metrics.recentLatencyMs,
    memoryRssMb: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(2)),
    nodeVersion: process.version,
  };
}

module.exports = { inputSanitizer, performanceTracker, getDiagnosticsSnapshot };
