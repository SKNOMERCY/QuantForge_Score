/**
 * Structured logging utility using pino
 */

import pino from "pino";

let transport;

// Use pino-pretty only if it's installed; otherwise fall back to plain JSON logs.
// This prevents the app from crashing with:
// "unable to determine transport target for \"pino-pretty\""
try {
  // eslint-disable-next-line no-unused-vars
  const _ = await import("pino-pretty");
  transport = {
    target: "pino-pretty",
    options: {
      colorize: true,
      translateTime: "SYS:standard",
      ignore: "pid,hostname",
    },
  };
} catch {
  transport = undefined;
}

const pinoLogger = pino({
  level: process.env.LOG_LEVEL || "info",
  ...(transport ? { transport } : {}),
});

export function getLogger(moduleName) {
  return pinoLogger.child({ module: moduleName });
}

export function logRequest(req, res, next) {
  const start = Date.now();
  const requestId = req.id || `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  req.id = requestId;

  res.on("finish", () => {
    const duration = Date.now() - start;
    pinoLogger.info({
      request_id: requestId,
      method: req.method,
      path: req.path,
      status_code: res.statusCode,
      duration_ms: duration,
      user_id: req.user?.sub || "anonymous",
    });
  });

  next();
}

export default pinoLogger;
