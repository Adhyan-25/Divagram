import type { NextFunction, Request, Response, RequestHandler } from "express";
import { ZodError, type ZodTypeAny } from "zod";
import { DomainError } from "../domain/errors.js";

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message); }
}
export const asyncHandler = (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler => (req, res, next) => { fn(req, res).catch(next); };

/** Parses and returns the request body; throws a ZodError (mapped to 400) on bad input. */
export const parseBody = <T extends ZodTypeAny>(schema: T, req: Request) => schema.parse(req.body ?? {}) as ReturnType<T["parse"]>;

export function notFound(_req: Request, res: Response) { res.status(404).json({ error: { code: "not_found", message: "Route not found." } }); }

/** One consistent error shape: { error: { code, message, details? } } */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) return res.status(400).json({ error: { code: "validation_error", message: "Some inputs are invalid.", details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })) } });
  if (err instanceof HttpError) return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  if (err instanceof DomainError) return res.status(422).json({ error: { code: err.code, message: err.message } });
  if (err instanceof SyntaxError && "body" in (err as object)) return res.status(400).json({ error: { code: "invalid_json", message: "Request body is not valid JSON." } });
  console.error(err);
  return res.status(500).json({ error: { code: "internal_error", message: "Something went wrong on the server." } });
}
