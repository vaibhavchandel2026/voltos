import { NextFunction, Request, Response } from "express";
import { validateBackendSession } from "./auth";

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const raw = req.headers.authorization || "";
  const token = raw.startsWith("Bearer ") ? raw.slice(7).trim() : "";
  const session = validateBackendSession(token);

  if (!session) {
    res.status(401).json({
      ok: false,
      error: "Unauthorized",
    });
    return;
  }

  (req as any).session = session;
  next();
}
