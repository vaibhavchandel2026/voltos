/**
 * Structured Logger — Winston-based production logging for Voltos backend.
 *
 * - Production: JSON format → file (logs/voltos.log + logs/voltos-error.log) + console
 * - Development: colorized console with timestamps
 * - All log files rotate implicitly via max file size (winston default transport)
 */

import winston from "winston";
import path from "node:path";
import { mkdirSync } from "node:fs";

const LOG_DIR = path.join(process.cwd(), "logs");
mkdirSync(LOG_DIR, { recursive: true });

const isProduction = process.env.NODE_ENV === "production";

const jsonFormat = winston.format.combine(
  winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss.SSS" }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: "HH:mm:ss.SSS" }),
  winston.format.errors({ stack: true }),
  winston.format.colorize(),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const metaStr = Object.keys(meta).length ? " " + JSON.stringify(meta) : "";
    return `${timestamp} ${level}: ${message}${metaStr}`;
  })
);

const transports: winston.transport[] = [
  // Always log to console
  new winston.transports.Console({
    format: isProduction ? jsonFormat : consoleFormat,
  }),
];

if (isProduction) {
  // Combined log (all levels)
  transports.push(
    new winston.transports.File({
      filename: path.join(LOG_DIR, "voltos.log"),
      format: jsonFormat,
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
    })
  );

  // Error-only log
  transports.push(
    new winston.transports.File({
      filename: path.join(LOG_DIR, "voltos-error.log"),
      level: "error",
      format: jsonFormat,
      maxsize: 10 * 1024 * 1024,
      maxFiles: 5,
    })
  );
}

export const logger = winston.createLogger({
  level: isProduction ? "info" : "debug",
  defaultMeta: { service: "voltos-backend" },
  transports,
  // Don't crash on logging errors
  exitOnError: false,
});

/**
 * Express request logger middleware.
 * Logs method, path, status, and response time for every request.
 */
export function requestLogger(req: any, res: any, next: () => void) {
  const start = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - start;
    const level = res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";
    logger.log(level, `${req.method} ${req.originalUrl} ${res.statusCode}`, {
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      duration,
      ip: (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.socket?.remoteAddress,
    });
  });

  next();
}
